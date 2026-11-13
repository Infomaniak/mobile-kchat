// Copyright (c) 2015-present Mattermost, Inc. All Rights Reserved.
// See LICENSE.txt for license information.

import {PortalHost} from '@gorhom/portal';
import {withDatabase, withObservables} from '@nozbe/watermelondb/react';
import React from 'react';
import {StyleSheet} from 'react-native';
import {of as of$} from 'rxjs';
import {combineLatestWith, switchMap} from 'rxjs/operators';

import {KeyboardAwarePostDraftContainer} from '@components/keyboard_aware_post_draft_container';
import PostDraft from '@components/post_draft';
import AbsenceBanner from '@components/post_draft/absence_banner';
import ScheduledPostIndicator from '@components/scheduled_post_indicator';
import {General, Screens} from '@constants';
import {BOTTOM_TAB_HEIGHT} from '@constants/view';
import {KeyboardStateProvider} from '@context/keyboard_state';
import {useIsTablet} from '@hooks/device';
import {observeChannel} from '@queries/servers/channel';
import {observeCurrentUserId} from '@queries/servers/system';
import {observeTeammateNameDisplay, observeUser} from '@queries/servers/user';
import {getUserIdFromChannelName, hasScheduledAbsence} from '@utils/user';

import ChannelPostList from './channel_post_list';

import type {WithDatabaseArgs} from '@typings/database/database';
import type UserModel from '@typings/database/models/servers/user';

type ChannelContentProps = {
    channelId: string;
    marginTop: number;
    scheduledPostCount: number;
    containerHeight: number;
    enabled?: boolean;
    teammate?: UserModel;
    teammateNameDisplay?: string;
}

const CHANNEL_POST_DRAFT_TESTID = 'channel.post_draft';

// This follows the same pattern as draft_input.tsx: `${testID}.post.input`
const CHANNEL_POST_INPUT_NATIVE_ID = `${CHANNEL_POST_DRAFT_TESTID}.post.input`;

const PORTAL_NAME = 'channel_autocomplete';

const styles = StyleSheet.create({
    flex: {
        flex: 1,
    },
});

const ChannelContent = ({
    channelId,
    marginTop,
    scheduledPostCount,
    containerHeight,
    enabled = true,
    teammate,
    teammateNameDisplay,
}: ChannelContentProps) => {
    const isTablet = useIsTablet();
    const tabBarHeight = isTablet ? BOTTOM_TAB_HEIGHT : 0;

    return (
        <KeyboardStateProvider
            tabBarHeight={tabBarHeight}
            enabled={enabled}
        >
            <KeyboardAwarePostDraftContainer
                textInputNativeID={CHANNEL_POST_INPUT_NATIVE_ID}
                containerStyle={[styles.flex, {marginTop}]}
                renderList={() => (
                    <ChannelPostList
                        channelId={channelId}
                    />
                )}
            >
                {scheduledPostCount > 0 &&
                <ScheduledPostIndicator scheduledPostCount={scheduledPostCount}/>
                }
                {teammate && hasScheduledAbsence(teammate) && (
                    <AbsenceBanner
                        teammate={teammate}
                        teammateNameDisplay={teammateNameDisplay}
                    />
                )}
                <PostDraft
                    channelId={channelId}
                    testID={CHANNEL_POST_DRAFT_TESTID}
                    containerHeight={containerHeight}
                    isChannelScreen={true}
                    canShowPostPriority={true}
                    location={Screens.CHANNEL}
                    portalName={PORTAL_NAME}
                />
            </KeyboardAwarePostDraftContainer>
            <PortalHost name={PORTAL_NAME}/>
        </KeyboardStateProvider>
    );
};

const enhanced = withObservables(['channelId'], ({channelId, database}: ChannelContentProps & WithDatabaseArgs) => {
    const currentUserId = observeCurrentUserId(database);
    const channel = observeChannel(database, channelId);

    const teammate = currentUserId.pipe(
        combineLatestWith(channel),
        switchMap(([userId, c]) => {
            if (c?.type === General.DM_CHANNEL) {
                const teammateId = getUserIdFromChannelName(userId, c.name);
                return observeUser(database, teammateId);
            }

            return of$(undefined);
        }),
    );

    return {
        teammate,
        teammateNameDisplay: observeTeammateNameDisplay(database),
    };
});

export default withDatabase(enhanced(React.memo(ChannelContent)));
