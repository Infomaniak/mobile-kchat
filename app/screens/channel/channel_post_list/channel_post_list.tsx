// Copyright (c) 2015-present Mattermost, Inc. All Rights Reserved.
// See LICENSE.txt for license information.

import {Q} from '@nozbe/watermelondb';
import React, {useCallback, useEffect, useRef, useState} from 'react';
import {type StyleProp, StyleSheet, type ViewStyle, DeviceEventEmitter} from 'react-native';
import {type Edge, SafeAreaView} from 'react-native-safe-area-context';

import {markChannelAsRead, unsetActiveChannelOnServer} from '@actions/remote/channel';
import {fetchPosts, fetchPostsBefore} from '@actions/remote/post';
import {PER_PAGE_DEFAULT} from '@client/rest/constants';
import PostList from '@components/post_list';
import {Events, Screens} from '@constants';
import {useServerUrl} from '@context/server';
import DatabaseManager from '@database/manager';
import {useAppState, useIsTablet} from '@hooks/device';
import useDidMount from '@hooks/did_mount';
import useDidUpdate from '@hooks/did_update';
import {getMyChannel} from '@queries/servers/channel';
import {queryPostsBetween, queryPostsById} from '@queries/servers/post';
import EphemeralStore from '@store/ephemeral_store';
import {getFullErrorMessage} from '@utils/errors';
import {logDebug} from '@utils/log';

import Intro from './intro';

import type PostModel from '@typings/database/models/servers/post';
import type {AnimatedStyle} from 'react-native-reanimated';

type Props = {
    channelId: string;
    contentContainerStyle?: StyleProp<AnimatedStyle<ViewStyle>>;
    isCRTEnabled: boolean;
    lastViewedAt: number;
    posts: PostModel[];
    shouldShowJoinLeaveMessages: boolean;
    forceShowScrollToEndBtn?: boolean;
    highlightedPostId?: string;
    highlightedPostSelectedAt?: number;
    requestMorePosts?: () => void;
    resetJumpTarget?: () => boolean;
}

const edges: Edge[] = [];
const HIGHLIGHT_CLEAR_TIMEOUT = 5000;
const GAP_LOG_COOLDOWN_MS = 5 * 60 * 1000;
const styles = StyleSheet.create({
    flex: {flex: 1},
    containerStyle: {paddingTop: 12},
});

// Gap-probe state, shared across channel instances (per post, not per mount).
const gapLogCooldowns = new Map<string, number>();
const dumpedChannels = new Set<string>();

/**
 * One-shot diagnostic dump of the channel's newest posts, written to the logs (and Sentry
 * breadcrumbs) the first time a hole is detected in this channel. Used to cross-check the
 * rendered window against the actual DB rows in bug reports.
 */
const dumpChannelPostsForDebug = async (serverUrl: string, channelId: string) => {
    if (dumpedChannels.has(channelId)) {
        return;
    }
    dumpedChannels.add(channelId);
    try {
        const {database} = DatabaseManager.getServerDatabaseAndOperator(serverUrl);
        const [rows, myChannel] = await Promise.all([
            queryPostsBetween(database, 0, Number.MAX_SAFE_INTEGER, Q.desc, '', channelId, undefined, 300).fetch(),
            getMyChannel(database, channelId),
        ]);
        logDebug('[gap-probe] channel dump for bug report', {
            channelId,
            watermark: myChannel?.lastFetchedAt ?? 0,
            rowCount: rows.length,
            posts: rows.map((row) => `${row.id}@${row.createAt}`),
        });
    } catch (error) {
        logDebug('[gap-probe] channel dump failed', {channelId, error: getFullErrorMessage(error)});
    }
};

/**
 * Probe: detect holes between posts of the rendered window — posts the app never fetched
 * or lost (capped since-fetch, background notification watermark jump, ...). Detects breaks
 * in the previousPostId chain between adjacent posts where the linked post is missing from
 * the database entirely, logs them and dumps the channel state. Detection only: no fetch,
 * no write, the rendered data is untouched.
 *
 * Limitation: a post deleted on the server before this client ever fetched it leaves a
 * dangling previousPostId with no local row (getPostsSince does not return deleted posts),
 * which logs like a hole without being a fetch bug. The dump lets the analysis tell them
 * apart: a missing post that still exists server-side is a real hole.
 */
const detectGapsInWindow = async (serverUrl: string, channelId: string, posts: PostModel[]) => {
    try {
        const candidates = posts.slice(0, -1).
            map((newer, index) => ({newer, older: posts[index + 1]})).
            filter(({newer, older}) => Boolean(newer.previousPostId) && newer.previousPostId !== older.id);
        if (!candidates.length) {
            return;
        }

        // With CRT the previousPostId chain goes through thread replies that are hidden from
        // the channel timeline, so a mismatch alone is not a hole: the linked post must be
        // missing from the database entirely.
        const {database} = DatabaseManager.getServerDatabaseAndOperator(serverUrl);
        const prevIds = candidates.map(({newer}) => newer.previousPostId);
        const existing = await queryPostsById(database, prevIds).fetch();
        const existingIds = new Set(existing.map((post) => post.id));
        const now = Date.now();

        for (const {newer, older} of candidates) {
            if (existingIds.has(newer.previousPostId)) {
                continue;
            }

            const cooldownKey = `${channelId}:${newer.id}`;
            if ((gapLogCooldowns.get(cooldownKey) ?? 0) > now - GAP_LOG_COOLDOWN_MS) {
                continue;
            }

            logDebug('[gap-probe] hole detected between rendered posts', {
                channelId,
                newerPostId: newer.id,
                newerCreateAt: newer.createAt,
                missingPreviousPostId: newer.previousPostId,
                olderPostId: older.id,
                olderCreateAt: older.createAt,
            });
            gapLogCooldowns.set(cooldownKey, now);
            dumpChannelPostsForDebug(serverUrl, channelId);
            return; // one report per pass; the next posts emission re-evaluates the window
        }
    } catch (error) {
        // The server database can be gone while the channel screen is still mounted
        // (logout / server removal race): never let the probe throw unhandled.
        logDebug('[gap-probe] detection failed', {channelId, error: getFullErrorMessage(error)});
    }
};

const ChannelPostList = ({
    channelId, contentContainerStyle, isCRTEnabled,
    lastViewedAt, posts, shouldShowJoinLeaveMessages,
    forceShowScrollToEndBtn,
    highlightedPostId, highlightedPostSelectedAt,
    requestMorePosts,
    resetJumpTarget,
}: Props) => {
    const appState = useAppState();
    const isTablet = useIsTablet();
    const serverUrl = useServerUrl();
    const canLoadPostsBefore = useRef(true);
    const canLoadPost = useRef(true);
    const [fetchingPosts, setFetchingPosts] = useState(EphemeralStore.isLoadingMessagesForChannel(serverUrl, channelId));
    const [activeHighlightedPostId, setActiveHighlightedPostId] = useState(highlightedPostId);
    const oldPostsCount = useRef<number>(posts.length);

    // Posts are sorted newest-first. The newest createAt is the reliable growth signal: when the
    // visible window is full (posts.length === postsLimit), a new post evicts the oldest one and
    // posts.length stays the same, so it cannot be used alone to detect a new post.
    const newestPostAt = posts[0]?.createAt ?? 0;
    const oldNewestPostAt = useRef<number>(newestPostAt);

    const postsRef = useRef(posts);
    postsRef.current = posts;

    const onEndReached = useCallback(async () => {
        if (highlightedPostId) {
            logDebug('[ChannelPostList] skipping onEndReached while jump target is active', {
                channelId,
                highlightedPostId,
            });
            return;
        }

        if (!fetchingPosts && canLoadPostsBefore.current && postsRef.current.length) {
            const lastPost = postsRef.current[postsRef.current.length - 1];
            requestMorePosts?.();
            const result = await fetchPostsBefore(serverUrl, channelId, lastPost?.id || '');
            canLoadPostsBefore.current = false;
            if (!('error' in result)) {
                canLoadPostsBefore.current = (result.posts?.length ?? 0) > 0;
            }
        }
    }, [channelId, fetchingPosts, highlightedPostId, requestMorePosts, serverUrl]);

    useDidUpdate(() => {
        setFetchingPosts(EphemeralStore.isLoadingMessagesForChannel(serverUrl, channelId));
    }, [serverUrl, channelId]);

    useEffect(() => {
        const listener = DeviceEventEmitter.addListener(Events.LOADING_CHANNEL_POSTS, ({serverUrl: eventServerUrl, channelId: eventChannelId, value}) => {
            if (eventServerUrl === serverUrl && eventChannelId === channelId) {
                setFetchingPosts(value);
            }
        });

        return () => listener.remove();
    }, [serverUrl, channelId]);

    useEffect(() => {
        // If we have too few posts so the onEndReached may have been called while fetching
        // we call fetchPosts to make sure we have at least the latest page of posts
        if (!fetchingPosts && canLoadPost.current && posts.length < PER_PAGE_DEFAULT) {
            // We do this just once
            canLoadPost.current = false;
            fetchPosts(serverUrl, channelId);
        }

        // We only want to run this when the number of posts changes or we stop fetching posts
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [fetchingPosts, posts]);

    useDidUpdate(() => {
        const isNewPost = oldPostsCount.current < posts.length || newestPostAt > oldNewestPostAt.current;

        // Always keep the refs in sync with reality so a shrinking change (e.g. a deletion) cannot
        // make a subsequent post with an older createAt be missed.
        oldPostsCount.current = posts.length;
        oldNewestPostAt.current = newestPostAt;
        if (appState === 'active' && isNewPost) {
            markChannelAsRead(serverUrl, channelId, true);
        }
    }, [posts.length, newestPostAt]);

    useEffect(() => {
        if (highlightedPostId) {
            logDebug('[ChannelPostList] received highlight target', {
                channelId,
                highlightedPostId,
                highlightedPostSelectedAt,
                postsCount: posts.length,
                containsPost: posts.some((post) => post.id === highlightedPostId),
            });
        }
        setActiveHighlightedPostId(highlightedPostId);
    }, [channelId, highlightedPostId, highlightedPostSelectedAt, posts]);

    useEffect(() => {
        if (!activeHighlightedPostId || !posts.some((post) => post.id === activeHighlightedPostId)) {
            if (activeHighlightedPostId) {
                logDebug('[ChannelPostList] active highlight not in current posts', {
                    channelId,
                    activeHighlightedPostId,
                    postsCount: posts.length,
                });
            }
            return undefined;
        }

        logDebug('[ChannelPostList] active highlight visible in posts', {
            channelId,
            activeHighlightedPostId,
            postsCount: posts.length,
        });
        const timeout = setTimeout(() => {
            logDebug('[ChannelPostList] clearing visual highlight', {channelId, activeHighlightedPostId});
            setActiveHighlightedPostId(undefined);
        }, HIGHLIGHT_CLEAR_TIMEOUT);

        return () => clearTimeout(timeout);
    }, [activeHighlightedPostId, channelId, posts]);

    // Gap probe: skipped while a jump target is active, that flow fetches around its own target.
    useEffect(() => {
        if (highlightedPostId || posts.length < 2) {
            return;
        }
        detectGapsInWindow(serverUrl, channelId, posts);
    }, [channelId, highlightedPostId, posts, serverUrl]);

    useDidUpdate(() => {
        if (appState === 'active') {
            markChannelAsRead(serverUrl, channelId, true);
        }
        if (appState !== 'active') {
            unsetActiveChannelOnServer(serverUrl);
        }
    }, [appState === 'active']);

    useDidMount(() => {
        return () => {
            unsetActiveChannelOnServer(serverUrl);
        };
    });

    const intro = (<Intro channelId={channelId}/>);

    const postList = (
        <PostList
            channelId={channelId}
            contentContainerStyle={[contentContainerStyle, !isCRTEnabled && styles.containerStyle]}
            isCRTEnabled={isCRTEnabled}
            forceShowScrollToEndBtn={forceShowScrollToEndBtn}
            footer={intro}
            highlightedId={activeHighlightedPostId}
            lastViewedAt={lastViewedAt}
            location={Screens.CHANNEL}
            onEndReached={onEndReached}
            onScrollToEnd={resetJumpTarget}
            posts={posts}
            scrollTargetId={highlightedPostId}
            shouldShowJoinLeaveMessages={shouldShowJoinLeaveMessages}
            showMoreMessages={true}
            testID='channel.post_list'
        />
    );

    if (isTablet) {
        return postList;
    }

    return (
        <SafeAreaView
            edges={edges}
            style={styles.flex}
        >
            {postList}
        </SafeAreaView>
    );
};

export default ChannelPostList;
