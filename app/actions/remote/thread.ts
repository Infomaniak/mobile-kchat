// Copyright (c) 2015-present Mattermost, Inc. All Rights Reserved.
// See LICENSE.txt for license information.

import {markTeamThreadsAsRead, markThreadAsViewed, processReceivedThreads, switchToThread, updateTeamThreadsSync, updateThread} from '@actions/local/thread';
import {fetchPostThread} from '@actions/remote/post';
import {General} from '@constants';
import DatabaseManager from '@database/manager';
import {removeDuplicatesModels} from '@helpers/database';
import PushNotifications from '@init/push_notifications';
import AppsManager from '@managers/apps_manager';
import NetworkManager from '@managers/network_manager';
import {getPostById} from '@queries/servers/post';
import {getConfigValue, getCurrentChannelId, getCurrentTeamId} from '@queries/servers/system';
import {getIsCRTEnabled, getThreadById, getTeamThreadsSyncData} from '@queries/servers/thread';
import {getCurrentUser} from '@queries/servers/user';
import {getFullErrorMessage} from '@utils/errors';
import {logDebug, logError} from '@utils/log';
import {showThreadFollowingSnackbar} from '@utils/snack_bar';
import {getThreadsListEdges} from '@utils/thread';

import {forceLogoutIfNecessary} from './session';

import type {Client} from '@client/rest';
import type Model from '@nozbe/watermelondb/Model';

type FetchThreadsOptions = {
    before?: string;
    after?: string;
    perPage?: number;
    deleted?: boolean;
    unread?: boolean;
    since?: number;
    totalsOnly?: boolean;
    excludeDirect?: boolean;
};

enum Direction {
    Up,
    Down,
}

export const fetchAndSwitchToThread = async (serverUrl: string, rootId: string, isFromNotification = false, groupLabel?: RequestGroupLabel) => {
    const database = DatabaseManager.serverDatabases[serverUrl]?.database;
    if (!database) {
        return {error: `${serverUrl} database not found`};
    }

    // Load thread before we open to the thread modal
    fetchPostThread(serverUrl, rootId, undefined, false, groupLabel);

    // Mark thread as read
    const isCRTEnabled = await getIsCRTEnabled(database);
    if (isCRTEnabled) {
        const post = await getPostById(database, rootId);
        if (post) {
            const thread = await getThreadById(database, rootId);
            if (thread?.isFollowing) {
                markThreadAsViewed(serverUrl, thread.id);
            }
        }
    }

    await switchToThread(serverUrl, rootId, isFromNotification);

    if (await AppsManager.isAppsEnabled(serverUrl)) {
        // Getting the post again in case we didn't had it at the beginning
        const post = await getPostById(database, rootId);
        const currentChannelId = await getCurrentChannelId(database);

        if (post) {
            if (currentChannelId === post?.channelId) {
                AppsManager.copyMainBindingsToThread(serverUrl, currentChannelId);
            } else {
                AppsManager.fetchBindings(serverUrl, post.channelId, true, groupLabel);
            }
        }
    }

    return {};
};

export const fetchThread = async (serverUrl: string, teamId: string, threadId: string, extended?: boolean) => {
    try {
        const client = NetworkManager.getClient(serverUrl);
        const thread = await client.getThread('me', teamId, threadId, extended);

        await processReceivedThreads(serverUrl, [thread], teamId);

        return {data: thread};
    } catch (error) {
        logDebug('error on fetchThread', getFullErrorMessage(error));
        forceLogoutIfNecessary(serverUrl, error);
        return {error};
    }
};

export const updateTeamThreadsAsRead = async (serverUrl: string, teamId: string) => {
    try {
        const client = NetworkManager.getClient(serverUrl);
        const data = await client.updateTeamThreadsAsRead('me', teamId);

        // Update locally
        await markTeamThreadsAsRead(serverUrl, teamId);

        return {data};
    } catch (error) {
        logDebug('error on updateTeamThreadsAsRead', getFullErrorMessage(error));
        forceLogoutIfNecessary(serverUrl, error);
        return {error};
    }
};

export const markThreadAsRead = async (serverUrl: string, teamId: string | undefined, threadId: string, updateLastViewed = true) => {
    try {
        const client = NetworkManager.getClient(serverUrl);
        const {database} = DatabaseManager.getServerDatabaseAndOperator(serverUrl);

        const timestamp = Date.now();

        // DM/GM doesn't have a teamId, so we pass the current team id
        let threadTeamId = teamId;
        if (!threadTeamId) {
            threadTeamId = await getCurrentTeamId(database);
        }
        const data = await client.markThreadAsRead('me', threadTeamId, threadId, timestamp);

        // Update locally
        await updateThread(serverUrl, threadId, {
            last_viewed_at: updateLastViewed ? timestamp : undefined,
            unread_replies: 0,
            unread_mentions: 0,
        });

        const isCRTEnabled = await getIsCRTEnabled(database);
        const post = await getPostById(database, threadId);
        if (post) {
            if (isCRTEnabled) {
                PushNotifications.removeThreadNotifications(serverUrl, threadId);
            } else {
                PushNotifications.removeChannelNotifications(serverUrl, post.channelId);
            }
        }

        return {data};
    } catch (error) {
        logDebug('error on markThreadAsRead', getFullErrorMessage(error));
        forceLogoutIfNecessary(serverUrl, error);
        return {error};
    }
};

export const markThreadAsUnread = async (serverUrl: string, teamId: string, threadId: string, postId: string) => {
    try {
        const client = NetworkManager.getClient(serverUrl);
        const {database} = DatabaseManager.getServerDatabaseAndOperator(serverUrl);

        // DM/GM doesn't have a teamId, so we pass the current team id
        let threadTeamId = teamId;
        if (!threadTeamId) {
            threadTeamId = await getCurrentTeamId(database);
        }

        const data = await client.markThreadAsUnread('me', threadTeamId, threadId, postId);

        // Update locally
        const post = await getPostById(database, postId);
        if (post) {
            await updateThread(serverUrl, threadId, {
                last_viewed_at: post.createAt - 1,
                viewed_at: post.createAt - 1,
            });
        }

        return {data};
    } catch (error) {
        logDebug('error on markThreadAsUnread', getFullErrorMessage(error));
        forceLogoutIfNecessary(serverUrl, error);
        return {error};
    }
};

export const updateThreadFollowing = async (serverUrl: string, teamId: string, threadId: string, state: boolean, showSnackBar: boolean) => {
    try {
        const client = NetworkManager.getClient(serverUrl);
        const {database} = DatabaseManager.getServerDatabaseAndOperator(serverUrl);

        // DM/GM doesn't have a teamId, so we pass the current team id
        let threadTeamId = teamId;
        if (!threadTeamId) {
            threadTeamId = await getCurrentTeamId(database);
        }

        const data = await client.updateThreadFollow('me', threadTeamId, threadId, state);

        // Update locally
        await updateThread(serverUrl, threadId, {is_following: state});

        if (showSnackBar) {
            const onUndo = () => updateThreadFollowing(serverUrl, teamId, threadId, !state, false);
            showThreadFollowingSnackbar(state, onUndo);
        }

        return {data};
    } catch (error) {
        logDebug('error on updateThreadFollowing', getFullErrorMessage(error));
        forceLogoutIfNecessary(serverUrl, error);
        return {error};
    }
};

export const fetchThreads = async (
    serverUrl: string,
    teamId: string,
    options: FetchThreadsOptions,
    direction?: Direction,
    pages?: number,
    groupLabel?: RequestGroupLabel,
) => {
    const operator = DatabaseManager.serverDatabases[serverUrl]?.operator;
    if (!operator) {
        return {error: `${serverUrl} database not found`};
    }
    const {database} = operator;

    let client: Client;
    try {
        client = NetworkManager.getClient(serverUrl);
    } catch (error) {
        return {error};
    }

    const fetchDirection = direction ?? Direction.Up;

    const currentUser = await getCurrentUser(database);
    if (!currentUser) {
        return {error: 'currentUser not found'};
    }

    const version = await getConfigValue(database, 'Version');
    const threadsData: Thread[] = [];

    let currentPage = 0;
    const fetchThreadsFunc = async (opts: FetchThreadsOptions) => {
        const {before, after, perPage = General.CRT_CHUNK_SIZE, deleted, unread, since, excludeDirect = false} = opts;

        currentPage++;
        const {threads} = await client.getThreads(
            currentUser.id, teamId,
            before, after, perPage,
            deleted, unread, since, false, version,
            excludeDirect, groupLabel,
        );
        if (threads.length) {
            // Mark all fetched threads as following
            for (const thread of threads) {
                thread.is_following = thread.is_following ?? true;
            }

            threadsData.push(...threads);

            if (threads.length === perPage && (pages == null || currentPage < pages!)) {
                const newOptions: FetchThreadsOptions = {perPage, deleted, unread, since};
                if (fetchDirection === Direction.Down) {
                    const last = threads[threads.length - 1];
                    newOptions.before = last.id;
                } else {
                    const first = threads[0];
                    newOptions.after = first.id;
                }
                await fetchThreadsFunc(newOptions);
            }
        }
    };

    try {
        await fetchThreadsFunc(options);
    } catch (error) {
        logDebug('error on fetchThreads', getFullErrorMessage(error));
        if (__DEV__) {
            throw error;
        }
        return {error};
    }

    return {error: false, threads: threadsData};
};

export const syncThreadsIfNeeded = async (
    serverUrl: string, isCRTEnabled: boolean, teams?: Team[],
    fetchOnly = false, groupLabel?: RequestGroupLabel,
) => {
    try {
        if (!isCRTEnabled) {
            return {models: []};
        }

        const {operator} = DatabaseManager.getServerDatabaseAndOperator(serverUrl);
        const promises = [];
        const models: Model[][] = [];

        if (teams?.length) {
            for (const team of teams) {
                promises.push(syncTeamThreads(serverUrl, team.id, {excludeDirect: true, fetchOnly: true, groupLabel}));
            }
        }

        if (promises.length) {
            const results = await Promise.all(promises);
            for (const r of results) {
                if (r.models?.length) {
                    models.push(r.models);
                }
            }
        }

        const flat = removeDuplicatesModels(models.flat());
        if (!fetchOnly && flat.length) {
            await operator.batchRecords(flat, 'syncThreadsIfNeeded');
        }

        return {models: flat};
    } catch (error) {
        logError('syncThreadsIfNeeded: Error', error);
        return {error, models: undefined};
    }
};

type SyncThreadOptions = {
    excludeDirect?: boolean;
    fetchOnly?: boolean;
    groupLabel?: RequestGroupLabel;
}

// RM-625222: a sync watermark further in the future than this can only come from a
// clock-skewed last_viewed_at absorbed by an older version; it triggers the repair path.
const WATERMARK_FUTURE_TOLERANCE = 60 * 60 * 1000;

export const syncTeamThreads = async (
    serverUrl: string,
    teamId: string,
    {
        excludeDirect = false,
        fetchOnly = false,
        groupLabel,
    }: SyncThreadOptions = {},
) => {
    try {
        const {database, operator} = DatabaseManager.getServerDatabaseAndOperator(serverUrl);
        const syncData = await getTeamThreadsSyncData(database, teamId);
        const syncDataUpdate = {
            id: teamId,
        } as TeamThreadsSync;

        const threads: Thread[] = [];

        // RM-625222: a watermark in the future means an older version absorbed a clock-skewed
        // last_viewed_at (markThreadAsRead sends Date.now()); the incremental window would miss
        // everything until real time catches up. Tolerance keeps devices with a slightly behind
        // clock out of the repair path. Repair: full first-sync re-sync, then a background rescan
        // covers threads outside the latest page.
        const poisonedWatermark = Boolean(syncData?.latest) && (syncData?.latest ?? 0) > Date.now() + WATERMARK_FUTURE_TOLERANCE;

        /**
         * If Syncing for the first time,
         *     - Get all unread threads to show the right badges
         *     - Get latest threads to show by default in the global threads screen
         * Else
         *     - Get all threads since last sync
         */
        if (!syncData || !syncData?.latest || poisonedWatermark) {
            const [allUnreadThreads, latestThreads] = await Promise.all([
                fetchThreads(
                    serverUrl,
                    teamId,
                    {unread: true, excludeDirect},
                    Direction.Down,
                    undefined,
                    groupLabel,
                ),
                fetchThreads(
                    serverUrl,
                    teamId,
                    {excludeDirect},
                    undefined,
                    1,
                    groupLabel,
                ),
            ]);
            if (allUnreadThreads.error || latestThreads.error) {
                return {error: allUnreadThreads.error || latestThreads.error};
            }

            if (latestThreads.threads?.length) {
                // We are fetching the threads for the first time. We get "latest" and "earliest" values.
                // At this point we may receive threads without replies, so we also check the post.create_at timestamp.
                const {earliestThread} = getThreadsListEdges(latestThreads.threads);

                // RM-625222: the watermark only absorbs server-issued timestamps — last_viewed_at is
                // client-supplied (markThreadAsRead sends Date.now()) and can sit in the future on
                // clock-skewed devices. Max over every thread so one skewed edge cannot freeze it,
                // clamped to device now: a server clock ahead of the device would otherwise keep the
                // row poisoned forever. Undershooting only re-processes an overlap window.
                syncDataUpdate.latest = Math.min(
                    latestThreads.threads.reduce(
                        (acc, t) => Math.max(acc, t.last_reply_at || 0, t.post.create_at || 0),
                        0,
                    ),
                    Date.now(),
                );
                syncDataUpdate.earliest = earliestThread.last_reply_at || earliestThread.post.create_at;

                threads.push(...latestThreads.threads);
            }
            if (allUnreadThreads.threads?.length) {
                const dedupe = new Set(latestThreads.threads?.map((t) => t.id));
                const unread = allUnreadThreads.threads.filter((u) => !dedupe.has(u.id));
                threads.push(...unread);
            }
        } else {
            const [allUnreadThreads, allNewThreads] = await Promise.all([
                fetchThreads(
                    serverUrl,
                    teamId,
                    {unread: true, excludeDirect},
                    Direction.Down,
                    undefined,
                    groupLabel,
                ),
                fetchThreads(
                    serverUrl,
                    teamId,
                    {deleted: true, since: syncData.latest + 1, excludeDirect},
                    Direction.Down,
                    undefined,
                    groupLabel,
                ),
            ]);

            if (allNewThreads.error || allUnreadThreads.error) {
                return {error: allNewThreads.error || allUnreadThreads.error};
            }
            if (allNewThreads.threads?.length) {
                // As we are syncing, we get all new threads and we will update the "latest" value.
                // RM-625222: see the first-sync branch — the watermark absorbs server-issued
                // timestamps only, max over every thread so one skewed edge cannot freeze it.
                const latestDate = allNewThreads.threads.reduce(
                    (acc, t) => Math.max(acc, t.last_reply_at || 0, t.post.create_at || 0),
                    0,
                );
                const next = Math.max(syncData.latest, latestDate);

                // Clamp only past the repair trigger: syncData.latest cannot sit more than the
                // tolerance in the future here, so devices <=1h behind keep tracking server time
                // tightly instead of re-processing an offset-sized overlap on every sync.
                syncDataUpdate.latest = next > Date.now() + WATERMARK_FUTURE_TOLERANCE ? Date.now() : next;

                threads.push(...allNewThreads.threads);
            }
            if (allUnreadThreads.threads?.length) {
                const dedupe = new Set(allNewThreads.threads?.map((t) => t.id));
                const unread = allUnreadThreads.threads.filter((u) => !dedupe.has(u.id));
                threads.push(...unread);
            }
        }

        const models: Model[] = [];

        if (threads.length) {
            const {error, models: threadModels = []} = await processReceivedThreads(serverUrl, threads, teamId, true);
            if (error) {
                return {error};
            }

            if (threadModels?.length) {
                models.push(...threadModels);
            }
        }

        if (poisonedWatermark && !syncDataUpdate.latest) {
            // Without a latest the transformer keeps the stored poisoned value and the repair loops.
            // Persist a deliberately full-window watermark rather than device-now: on a device whose
            // clock still runs ahead of the server, device-now sits in the server's future and the
            // since window would hide newly followed threads until real time catches up. 1 is truthy
            // for the transformer and can never re-trigger the poison check.
            syncDataUpdate.latest = 1;
        }
        if (syncDataUpdate.earliest || syncDataUpdate.latest || poisonedWatermark) {
            // RM-625222: a poisoned repair persists its sanitized watermark even when the pages came
            // back empty, so the repair converges instead of looping full pulls.
            if (poisonedWatermark) {
                logDebug('syncTeamThreads: repairing poisoned threads watermark', teamId, syncDataUpdate);
            }
            const {models: updateModels} = await updateTeamThreadsSync(serverUrl, syncDataUpdate, true);
            if (updateModels?.length) {
                models.push(...updateModels);
            }
        }

        if (!fetchOnly && models?.length) {
            try {
                await operator.batchRecords(models, 'syncTeamThreads');
            } catch (err) {
                if (__DEV__) {
                    throw err;
                }
                return {error: err};
            }
        }

        if (poisonedWatermark) {
            // RM-625222: the clean watermark only covers the latest page; a background rescan
            // re-applies every followed thread so data missed during the poisoned window is
            // restored. Fired regardless of fetchOnly: the app-entry sync may be the repair
            // trigger, and skipping it there would leave the missed window permanently stale.
            rescanTeamThreads(serverUrl, teamId, {excludeDirect, groupLabel});
        }
        return {error: false, models};
    } catch (error) {
        return {error};
    }
};

/**
 * Full re-fetch of every team thread the user follows, without the incremental `since` window.
 *
 * The incremental sync only receives threads whose `last_reply_at` or membership `last_updated_at`
 * changed since the last sync. When that window is poisoned — e.g. by a device clock running ahead
 * of the server pushing `last_viewed_at` timestamps into the future through markThreadAsRead —
 * subsequent updates are silently missed until a thread catches up with the skewed value. This
 * rescan re-fetches everything and re-applies it, repairing the local state.
 *
 * It downloads the whole team thread list, so it must never be awaited by the UI: callers fire it
 * in the background (e.g. right after a pull-to-refresh) so the loader stays fast. Concurrent calls
 * for the same server/team are dropped (an in-flight rescan skips new ones), so the rescan can
 * never race another rescan of the same team.
 */
const rescansInProgress = new Set<string>();

export const rescanTeamThreads = async (
    serverUrl: string,
    teamId: string,
    {
        excludeDirect = false,
        groupLabel,
    }: SyncThreadOptions = {},
) => {
    const rescanKey = `${serverUrl}/${teamId}`;
    if (rescansInProgress.has(rescanKey)) {
        return {error: false, models: []};
    }

    rescansInProgress.add(rescanKey);
    try {
        const fetchedThreads = await fetchThreads(
            serverUrl,
            teamId,
            {deleted: true, excludeDirect},
            Direction.Down,
            undefined,
            groupLabel,
        );
        if (fetchedThreads.error) {
            return {error: fetchedThreads.error, models: undefined};
        }

        const threads = fetchedThreads.threads || [];
        if (!threads.length) {
            return {error: false, models: []};
        }

        for (const thread of threads) {
            thread.is_following = thread.is_following ?? true;
        }

        const {models, error} = await processReceivedThreads(serverUrl, threads, teamId, true);
        if (error) {
            return {error, models: undefined};
        }

        if (!models?.length) {
            return {error: false, models: []};
        }

        const {operator} = DatabaseManager.getServerDatabaseAndOperator(serverUrl);
        try {
            await operator.batchRecords(models, 'rescanTeamThreads');
        } catch (err) {
            logError('rescanTeamThreads: failed to batch records', err);
            return {error: err, models: undefined};
        }

        return {error: false, models};
    } catch (error) {
        logError('rescanTeamThreads: error', error);
        return {error, models: undefined};
    } finally {
        rescansInProgress.delete(rescanKey);
    }
};

export const loadEarlierThreads = async (serverUrl: string, teamId: string, lastThreadId: string, prepareRecordsOnly = false) => {
    try {
        const {operator} = DatabaseManager.getServerDatabaseAndOperator(serverUrl);

        /*
         * - We will fetch one page of old threads
         * - Update the sync data with the earliest thread last_reply_at timestamp
         */
        const fetchedThreads = await fetchThreads(
            serverUrl,
            teamId,
            {
                before: lastThreadId,
            },
            undefined,
            1,
        );
        if (fetchedThreads.error) {
            return {error: fetchedThreads.error};
        }

        const models: Model[] = [];
        const threads = fetchedThreads.threads || [];

        if (threads?.length) {
            const {error, models: threadModels = []} = await processReceivedThreads(serverUrl, threads, teamId, true);
            if (error) {
                return {error};
            }

            if (threadModels?.length) {
                models.push(...threadModels);
            }

            const {earliestThread} = getThreadsListEdges(threads);
            const syncDataUpdate = {
                id: teamId,
                earliest: earliestThread.last_reply_at,
            } as TeamThreadsSync;
            const {models: updateModels} = await updateTeamThreadsSync(serverUrl, syncDataUpdate, true);
            if (updateModels?.length) {
                models.push(...updateModels);
            }

            if (!prepareRecordsOnly && models?.length) {
                try {
                    await operator.batchRecords(models, 'loadEarlierThreads');
                } catch (err) {
                    if (__DEV__) {
                        throw err;
                    }
                    return {error: err};
                }
            }
        }

        return {models, threads};
    } catch (error) {
        return {error};
    }
};

export const summarizeThread = async (serverUrl: string, postId: string, botUsername: string) => {
    try {
        const client = NetworkManager.getClient(serverUrl);
        const data = await client.doSummarize(postId, botUsername);
        return {data};
    } catch (error) {
        logDebug('error on summarizeThread', getFullErrorMessage(error));
        forceLogoutIfNecessary(serverUrl, error);
        return {error};
    }
};

export const reactForMe = async (serverUrl: string, postId: string) => {
    try {
        const client = NetworkManager.getClient(serverUrl);
        const data = await client.doReaction(postId);
        return {data};
    } catch (error) {
        logDebug('error on reactForMe', getFullErrorMessage(error));
        forceLogoutIfNecessary(serverUrl, error);
        return {error};
    }
};

const handlePostDeletedForChannelIfNeededBatch: Record<string, {
    timeout: NodeJS.Timeout | undefined;
    teamIds: Set<string>;
}> = {};

const handlePostDeletedForChannelIfNeededBatchTimeout = 500;

export const batchTeamThreadSync = async (serverUrl: string, teamId: string) => {
    try {
        const {database} = DatabaseManager.getServerDatabaseAndOperator(serverUrl);
        const isCRTEnabled = await getIsCRTEnabled(database);
        if (!isCRTEnabled) {
            return;
        }

        let existingBatch = handlePostDeletedForChannelIfNeededBatch[serverUrl];
        if (!existingBatch) {
            existingBatch = {
                timeout: undefined,
                teamIds: new Set(),
            };
            handlePostDeletedForChannelIfNeededBatch[serverUrl] = existingBatch;
        }

        clearTimeout(existingBatch.timeout);

        existingBatch.teamIds.add(teamId);

        existingBatch.timeout = setTimeout(async () => {
            const batch = handlePostDeletedForChannelIfNeededBatch[serverUrl];
            if (!batch) {
                return;
            }
            delete handlePostDeletedForChannelIfNeededBatch[serverUrl];

            const includeDirect = batch.teamIds.has('');
            const teamIds = Array.from(batch.teamIds).filter((t) => t !== '');
            const promises = teamIds.map((t, idx) => syncTeamThreads(serverUrl, t, {excludeDirect: !includeDirect || idx !== 0, fetchOnly: false}));
            const results = await Promise.all(promises);
            for (const r of results) {
                if (r.error) {
                    logError('batchTeamThreadSync: Error', r.error);
                }
            }
        }, handlePostDeletedForChannelIfNeededBatchTimeout);
    } catch (error) {
        logError('handlePostDeletedForChannelIfNeeded: Error', error);
    }
};
