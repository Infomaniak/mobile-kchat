// Copyright (c) 2015-present Mattermost, Inc. All Rights Reserved.
// See LICENSE.txt for license information.

import React from 'react';
import {Text, View} from 'react-native';

import FormattedDate, {type FormattedDateFormat} from '@components/formatted_date';
import FormattedText from '@components/formatted_text';
import AbsenceIcon from '@components/user_status/absence_icon';
import {useTheme} from '@context/theme';
import {makeStyleSheetFromTheme} from '@utils/theme';
import {typography} from '@utils/typography';
import {displayUsername, hasScheduledAbsence} from '@utils/user';

import type UserModel from '@typings/database/models/servers/user';

const BANNER_BACKGROUND = '#EDE9FE';
const BANNER_TEXT = '#15171E';

const ONGOING_DATE_FORMAT: FormattedDateFormat = {weekday: 'long', day: 'numeric', month: 'long'};
const UPCOMING_DATE_FORMAT: FormattedDateFormat = {day: 'numeric', month: 'long'};

const getStyleSheet = makeStyleSheetFromTheme(() => {
    return {
        container: {
            backgroundColor: BANNER_BACKGROUND,
            paddingVertical: 7,
            paddingHorizontal: 12,
            flexDirection: 'row',
            alignItems: 'center',
            gap: 8,
        },
        text: {
            color: BANNER_TEXT,
            ...typography('Body', 100),
        },
        prefix: {
            color: BANNER_TEXT,
            ...typography('Body', 100, 'SemiBold'),
        },
    };
});

type Props = {
    teammate: UserModel;
    teammateNameDisplay?: string;
}

function AbsenceBanner({teammate, teammateNameDisplay}: Props) {
    const theme = useTheme();
    const styles = getStyleSheet(theme);

    const absence = teammate.scheduledAbsence;
    if (!hasScheduledAbsence(teammate) || !absence) {
        return null;
    }

    const name = displayUsername(teammate, undefined, teammateNameDisplay);
    const isOngoing = absence.start <= Date.now();

    return (
        <View
            style={styles.container}
            testID='post_draft.absence_banner'
        >
            <AbsenceIcon size={20}/>
            <Text style={styles.text}>
                {isOngoing ? (
                    <FormattedText
                        id='mobile.scheduled_absence.ongoing.prefix'
                        defaultMessage='{name}: currently out of office'
                        style={styles.prefix}
                        values={{name}}
                    />
                ) : (
                    <FormattedText
                        id='mobile.scheduled_absence.upcoming.prefix'
                        defaultMessage='{name}: scheduled absence'
                        style={styles.prefix}
                        values={{name}}
                    />
                )}
                {isOngoing ? (
                    <FormattedText
                        id='mobile.scheduled_absence.ongoing.dates'
                        defaultMessage=', back on {returnDate}.'
                        style={styles.text}
                        values={{returnDate: (
                            <FormattedDate
                                value={absence.end}
                                format={ONGOING_DATE_FORMAT}
                                style={styles.text}
                            />
                        )}}
                    />
                ) : (
                    <FormattedText
                        id='mobile.scheduled_absence.upcoming.dates'
                        defaultMessage=', from {startDate} to {endDate}.'
                        style={styles.text}
                        values={{
                            startDate: (
                                <FormattedDate
                                    value={absence.start}
                                    format={UPCOMING_DATE_FORMAT}
                                    style={styles.text}
                                />
                            ),
                            endDate: (
                                <FormattedDate
                                    value={absence.end}
                                    format={UPCOMING_DATE_FORMAT}
                                    style={styles.text}
                                />
                            ),
                        }}
                    />
                )}
            </Text>
        </View>
    );
}

export default AbsenceBanner;
