// Copyright (c) 2015-present Mattermost, Inc. All Rights Reserved.
// See LICENSE.txt for license information.

import React from 'react';
import {View} from 'react-native';

import FormattedDate from '@components/formatted_date';
import FormattedText from '@components/formatted_text';
import AbsenceIcon from '@components/user_status/absence_icon';
import {useTheme} from '@context/theme';
import {isAbsenceOngoing, PROFILE_INLINE_DATE_FORMAT} from '@utils/absence';
import {makeStyleSheetFromTheme} from '@utils/theme';
import {typography} from '@utils/typography';
import {hasScheduledAbsence} from '@utils/user';

import type {UserModel} from '@database/models/server';

const getStyleSheet = makeStyleSheetFromTheme((theme: Theme) => ({
    container: {
        alignItems: 'center',
        flexDirection: 'row',
        gap: 10,
        marginVertical: 8,
    },
    text: {
        color: theme.centerChannelColor,
        flex: 1,
        ...typography('Body', 100),
    },
}));

type Props = {
    user: UserModel;
};

const UserProfileAbsence = ({user}: Props) => {
    const theme = useTheme();
    const styles = getStyleSheet(theme);

    const absence = user.scheduledAbsence;
    if (!hasScheduledAbsence(user) || !absence) {
        return null;
    }

    const isOngoing = isAbsenceOngoing(absence);

    return (
        <View
            style={styles.container}
            testID='user_profile.absence'
        >
            <AbsenceIcon
                size={28}
                testID='user_profile.absence.icon'
            />
            {isOngoing ? (
                <FormattedText
                    id='mobile.scheduled_absence.profile.ongoing'
                    defaultMessage='Currently out of office (back on {returnDate})'
                    style={styles.text}
                    testID={'user_profile.absence.state'}
                    values={{
                        returnDate: (
                            <FormattedDate
                                value={absence.end}
                                format={PROFILE_INLINE_DATE_FORMAT}
                                style={styles.text}
                            />
                        ),
                    }}
                />
            ) : (
                <FormattedText
                    id='mobile.scheduled_absence.profile.upcoming'
                    defaultMessage='Scheduled absence (from {startDate} to {endDate})'
                    style={styles.text}
                    testID={'user_profile.absence.state'}
                    values={{
                        startDate: (
                            <FormattedDate
                                value={absence.start}
                                format={PROFILE_INLINE_DATE_FORMAT}
                                style={styles.text}
                            />
                        ),
                        endDate: (
                            <FormattedDate
                                value={absence.end}
                                format={PROFILE_INLINE_DATE_FORMAT}
                                style={styles.text}
                            />
                        ),
                    }}
                />
            )}
        </View>
    );
};

export default UserProfileAbsence;
