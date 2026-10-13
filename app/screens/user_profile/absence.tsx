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

const PILL_BACKGROUND = '#EDE9FE';
const PILL_TEXT = '#15171E';

const ONGOING_RETURN_DATE_FORMAT: FormattedDateFormat = {weekday: 'short', day: 'numeric', month: 'long'};
const UPCOMING_DATE_FORMAT: FormattedDateFormat = {day: 'numeric', month: 'long'};

const getStyleSheet = makeStyleSheetFromTheme((theme: Theme) => ({
    container: {
        marginVertical: 8,
    },
    pill: {
        alignItems: 'center',
        alignSelf: 'flex-start',
        backgroundColor: PILL_BACKGROUND,
        borderRadius: 16,
        flexDirection: 'row',
        gap: 6,
        paddingHorizontal: 10,
        paddingVertical: 4,
    },
    pillText: {
        color: PILL_TEXT,
        ...typography('Body', 100),
    },
    title: {
        color: changeOpacity(theme.centerChannelColor, 0.56),
        marginBottom: 2,
        ...typography('Body', 50, 'SemiBold'),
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
            <FormattedText
                id='mobile.scheduled_absence.profile.title'
                defaultMessage='Absence'
                style={styles.title}
                testID={'user_profile.absence.title'}
            />
            <View style={styles.pill}>
                <AbsenceIcon size={16}/>
                {isOngoing ? (
                    <FormattedText
                        id='mobile.scheduled_absence.profile.ongoing'
                        defaultMessage='Out of office (back on {returnDate})'
                        style={styles.pillText}
                        values={{
                            returnDate: (
                                <FormattedDate
                                    value={absence.end}
                                    format={ONGOING_RETURN_DATE_FORMAT}
                                    style={styles.pillText}
                                />
                            ),
                        }}
                    />
                ) : (
                    <FormattedText
                        id='mobile.scheduled_absence.profile.upcoming'
                        defaultMessage='Scheduled absence (from {startDate} to {endDate})'
                        style={styles.pillText}
                        values={{
                            startDate: (
                                <FormattedDate
                                    value={absence.start}
                                    format={UPCOMING_DATE_FORMAT}
                                    style={styles.pillText}
                                />
                            ),
                            endDate: (
                                <FormattedDate
                                    value={absence.end}
                                    format={UPCOMING_DATE_FORMAT}
                                    style={styles.pillText}
                                />
                            ),
                        }}
                    />
                )}
            </View>
        </View>
    );
};

export default UserProfileAbsence;
