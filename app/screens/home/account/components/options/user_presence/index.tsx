// Copyright (c) 2015-present Mattermost, Inc. All Rights Reserved.
// See LICENSE.txt for license information.

import React, {useCallback} from 'react';
import {useIntl} from 'react-intl';
import {TouchableOpacity, View} from 'react-native';

import {setStatus} from '@actions/remote/user';
import FormattedText from '@components/formatted_text';
import SlideUpPanelItem, {ITEM_HEIGHT} from '@components/slide_up_panel_item';
import StatusLabel from '@components/status_label';
import UserStatusIndicator from '@components/user_status';
import AbsenceIcon from '@components/user_status/absence_icon';
import CheckCircleOutlineIcon from '@components/user_status/check_circle_outline_icon';
import CircleOutlineIcon from '@components/user_status/circle_outline_icon';
import ClockOutlineIcon from '@components/user_status/clock_outline_icon';
import MinusCircleOutlineIcon from '@components/user_status/minus_circle_outline_icon';
import General from '@constants/general';
import {useServerUrl} from '@context/server';
import {useTheme} from '@context/theme';
import {useIsTablet} from '@hooks/device';
import {usePreventDoubleTap} from '@hooks/utils';
import {TITLE_HEIGHT} from '@screens/bottom_sheet/content';
import {bottomSheet, dismissBottomSheet, dismissModal} from '@screens/navigation';
import {bottomSheetSnapPoint} from '@utils/helpers';
import {changeOpacity, makeStyleSheetFromTheme} from '@utils/theme';
import {typography} from '@utils/typography';
import {confirmOutOfOfficeDisabled, hasScheduledAbsence} from '@utils/user';

import type UserModel from '@typings/database/models/servers/user';

const getStyleSheet = makeStyleSheetFromTheme((theme) => {
    return {
        label: {
            color: theme.centerChannelColor,
            ...typography('Body', 200),
            textAlignVertical: 'center',
            includeFontPadding: false,
        },
        body: {
            flexDirection: 'row',
            marginTop: 18,
        },
        spacer: {
            marginLeft: 16,
        },
        listHeader: {
            marginBottom: 12,
        },
        listHeaderText: {
            color: theme.centerChannelColor,
            ...typography('Heading', 600, 'SemiBold'),
        },
    };
});

const {OUT_OF_OFFICE, OFFLINE, AWAY, ONLINE, DND} = General;

// The filled status glyphs (CompassIcon) draw their disc at ~18dp inside a 24dp box:
// render the outline SVGs at the same visual size, centered in the same box, so the
// status rows keep the same icon size with and without an active absence.
const OUTLINE_ICON_SIZE = 18;
const outlineIconBoxStyle = {width: 24, height: 24, alignItems: 'center' as const, justifyContent: 'center' as const};

export const getStatusIcon = (status: string, theme: Theme, isAbsent: boolean, testID?: string) => {
    if (!isAbsent) {
        return (
            <UserStatusIndicator
                size={24}
                status={status}
            />
        );
    }

    const outlineIcon = (icon: React.ReactNode) => (
        <View style={outlineIconBoxStyle}>{icon}</View>
    );

    switch (status) {
        case ONLINE:
            return outlineIcon(
                <CheckCircleOutlineIcon
                    size={OUTLINE_ICON_SIZE}
                    color={theme.onlineIndicator}
                    testID={testID}
                />,
            );
        case AWAY:
            return outlineIcon(
                <ClockOutlineIcon
                    size={OUTLINE_ICON_SIZE}
                    color={theme.awayIndicator}
                    testID={testID}
                />,
            );
        case DND:
            return outlineIcon(
                <MinusCircleOutlineIcon
                    size={OUTLINE_ICON_SIZE}
                    color={theme.dndIndicator}
                    testID={testID}
                />,
            );
        case OUT_OF_OFFICE:
            return outlineIcon(
                <AbsenceIcon
                    size={OUTLINE_ICON_SIZE}
                    testID={testID}
                />,
            );
        default:
            return outlineIcon(
                <CircleOutlineIcon
                    size={OUTLINE_ICON_SIZE}
                    color={changeOpacity('#B8B8B8', 0.64)}
                    testID={testID}
                />,
            );
    }
};

type Props = {
    currentUser: UserModel;
};
const UserStatus = ({currentUser}: Props) => {
    const intl = useIntl();
    const serverUrl = useServerUrl();
    const theme = useTheme();
    const styles = getStyleSheet(theme);

    const isTablet = useIsTablet();
    const isAbsent = hasScheduledAbsence(currentUser);

    const updateStatus = useCallback((status: string) => {
        const userStatus = {
            user_id: currentUser.id,
            status,
            manual: true,
            last_activity_at: Date.now(),
        };

        setStatus(serverUrl, userStatus);
    }, [currentUser.id, serverUrl]);

    const setUserStatus = useCallback((status: string) => {
        if (currentUser.status === OUT_OF_OFFICE) {
            dismissModal();
            return confirmOutOfOfficeDisabled(intl, status, updateStatus);
        }

        updateStatus(status);
        dismissBottomSheet();
        return null;
    }, [currentUser.status, intl, updateStatus]);

    const handleSetStatus = usePreventDoubleTap(useCallback(() => {
        const renderContent = () => {
            return (
                <>
                    {!isTablet && (
                        <View style={styles.listHeader}>
                            <FormattedText
                                id='user_status.title'
                                defaultMessage={'Status'}
                                style={styles.listHeaderText}
                            />
                        </View>
                    )}
                    <SlideUpPanelItem
                        leftElement={getStatusIcon(ONLINE, theme, isAbsent, 'user_status.indicator.check_outline')}
                        onPress={() => setUserStatus(ONLINE)}
                        testID='user_status.online.option'
                        text={intl.formatMessage({
                            id: 'user_status.online',
                            defaultMessage: 'Online',
                        })}
                        textStyles={styles.label}
                    />
                    <SlideUpPanelItem
                        leftElement={getStatusIcon(AWAY, theme, isAbsent, 'user_status.indicator.clock_outline')}
                        onPress={() => setUserStatus(AWAY)}
                        testID='user_status.away.option'
                        text={intl.formatMessage({
                            id: 'user_status.away',
                            defaultMessage: 'Away',
                        })}
                        textStyles={styles.label}
                    />
                    <SlideUpPanelItem
                        leftElement={getStatusIcon(DND, theme, isAbsent, 'user_status.indicator.minus_outline')}
                        onPress={() => setUserStatus(DND)}
                        testID='user_status.dnd.option'
                        text={intl.formatMessage({
                            id: 'user_status.dnd',
                            defaultMessage: 'Do Not Disturb',
                        })}
                        textStyles={styles.label}
                    />
                    <SlideUpPanelItem
                        leftElement={getStatusIcon(OFFLINE, theme, isAbsent, 'user_status.indicator.circle_outline')}
                        onPress={() => setUserStatus(OFFLINE)}
                        testID='user_status.offline.option'
                        text={intl.formatMessage({
                            id: 'user_status.offline',
                            defaultMessage: 'Offline',
                        })}
                        textStyles={styles.label}
                    />
                </>
            );
        };

        const snapPoint = bottomSheetSnapPoint(4, ITEM_HEIGHT);
        bottomSheet({
            closeButtonId: 'close-set-user-status',
            renderContent,
            snapPoints: [1, (snapPoint + TITLE_HEIGHT)],
            title: intl.formatMessage({id: 'user_status.title', defaultMessage: 'Status'}),
            theme,
        });
    }, [
        intl,
        isAbsent,
        isTablet,
        setUserStatus,
        styles,
        theme,
    ]));

    return (
        <TouchableOpacity
            onPress={handleSetStatus}
            testID='account.user_presence.option'
        >
            <View style={styles.body}>
                {getStatusIcon(currentUser.status, theme, isAbsent, 'user_status.indicator.row')}
                <StatusLabel
                    labelStyle={[styles.label, styles.spacer]}
                    status={currentUser.status}
                />
            </View>
        </TouchableOpacity>
    );
};

export default UserStatus;
