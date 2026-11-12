// Copyright (c) 2015-present Mattermost, Inc. All Rights Reserved.
// See LICENSE.txt for license information.

import React from 'react';

import CompassIcon from '@components/compass_icon';
import {General} from '@constants';
import {useTheme} from '@context/theme';
import {changeOpacity} from '@utils/theme';

import AbsenceIcon from './absence_icon';
import StatusDndAbsenceIcon from './status_dnd_absence_icon';
import StatusOnlineAbsenceIcon from './status_online_absence_icon';

type UserStatusProps = {
    isAbsent?: boolean;
    size?: number;
    status?: string;
};

const UserStatus = ({isAbsent = false, size = 6, status = General.OFFLINE}: UserStatusProps) => {
    const theme = useTheme();

    if (status === General.ABSENCE || (isAbsent && (status === General.AWAY || status === General.OFFLINE))) {
        return (
            <AbsenceIcon
                size={size}
                testID='user_status.indicator.absence'
            />
        );
    }

    switch (status) {
        case General.AWAY:
            return (
                <CompassIcon
                    name='clock'
                    style={{fontSize: size, color: theme.awayIndicator}}
                    testID={`user_status.indicator.${status}`}
                />
            );
        case General.DND:
            if (isAbsent) {
                return (
                    <StatusDndAbsenceIcon
                        size={size}
                        color={theme.dndIndicator}
                        testID='user_status.indicator.absence_dnd'
                    />
                );
            }
            return (
                <CompassIcon
                    name='minus-circle'
                    style={{fontSize: size, color: theme.dndIndicator}}
                    testID={`user_status.indicator.${status}`}
                />
            );
        case General.ONLINE:
            if (isAbsent) {
                return (
                    <StatusOnlineAbsenceIcon
                        size={size}
                        color={theme.onlineIndicator}
                        testID='user_status.indicator.absence_online'
                    />
                );
            }
            return (
                <CompassIcon
                    name='check-circle'
                    style={{fontSize: size, color: theme.onlineIndicator}}
                    testID={`user_status.indicator.${status}`}
                />
            );
        default:
            if (isAbsent) {
                return (
                    <AbsenceIcon
                        size={size}
                        testID='user_status.indicator.absence'
                    />
                );
            }
            return (
                <CompassIcon
                    name='circle-outline'
                    style={{fontSize: size, color: changeOpacity('#B8B8B8', 0.64)}}
                    testID={`user_status.indicator.${status}`}
                />
            );
    }
};

export default UserStatus;
