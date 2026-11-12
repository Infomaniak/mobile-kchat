// Copyright (c) 2015-present Mattermost, Inc. All Rights Reserved.
// See LICENSE.txt for license information.

import React from 'react';
import {View} from 'react-native';

import FormattedDate, {type FormattedDateFormat} from '@components/formatted_date';
import FormattedText from '@components/formatted_text';
import AbsenceIcon from '@components/user_status/absence_icon';
import {useTheme} from '@context/theme';
import {changeOpacity, makeStyleSheetFromTheme} from '@utils/theme';
import {typography} from '@utils/typography';
import {hasScheduledAbsence} from '@utils/user';

import type {UserModel} from '@database/models/server';

const ONGOING_RETURN_DATE_FORMAT: FormattedDateFormat = {weekday: 'long', day: 'numeric', month: 'long'};
const UPCOMING_DATE_FORMAT: FormattedDateFormat = {day: 'numeric', month: 'long'};

const getStyleSheet = makeStyleSheetFromTheme((theme: Theme) => ({
    container: {
        alignItems: 'center',
        flexDirection: 'row',
        gap: 10,
        marginVertical: 8,
    },
    state: {
        color: theme.centerChannelColor,
        ...typography('Body', 100, 'SemiBold'),
    },
    detail: {
        color: changeOpacity(theme.centerChannelColor, 0.56),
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

    const isOngoing = absence.start <= Date.now();

    return (
        <View
            style={styles.container}
            testID='user_profile.absence'
        >
            <AbsenceIcon
                size={28}
                testID='user_profile.absence.icon'
            />
            <View>
                {isOngoing ? (
                    <>
                        <FormattedText
                            id='mobile.scheduled_absence.profile.ongoing_state'
                            defaultMessage='Currently out of office'
                            style={styles.state}
                            testID={'user_profile.absence.state'}
                        />
                        <FormattedText
                            id='mobile.scheduled_absence.profile.ongoing_detail'
                            defaultMessage='Back on {returnDate}'
                            style={styles.detail}
                            values={{
                                returnDate: (
                                    <FormattedDate
                                        value={absence.end}
                                        format={ONGOING_RETURN_DATE_FORMAT}
                                        style={styles.detail}
                                    />
                                ),
                            }}
                        />
                    </>
                ) : (
                    <>
                        <FormattedText
                            id='mobile.scheduled_absence.profile.upcoming_state'
                            defaultMessage='Scheduled absence'
                            style={styles.state}
                            testID={'user_profile.absence.state'}
                        />
                        <FormattedText
                            id='mobile.scheduled_absence.profile.upcoming_detail'
                            defaultMessage='From {startDate} to {endDate}'
                            style={styles.detail}
                            values={{
                                startDate: (
                                    <FormattedDate
                                        value={absence.start}
                                        format={UPCOMING_DATE_FORMAT}
                                        style={styles.detail}
                                    />
                                ),
                                endDate: (
                                    <FormattedDate
                                        value={absence.end}
                                        format={UPCOMING_DATE_FORMAT}
                                        style={styles.detail}
                                    />
                                ),
                            }}
                        />
                    </>
                )}
            </View>
        </View>
    );
};

export default UserProfileAbsence;
