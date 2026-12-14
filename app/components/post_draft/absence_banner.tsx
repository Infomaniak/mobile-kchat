// Copyright (c) 2015-present Mattermost, Inc. All Rights Reserved.
// See LICENSE.txt for license information.

import React from 'react';
import {Text, View} from 'react-native';
import {Path, Svg} from 'react-native-svg';

import FormattedDate from '@components/formatted_date';
import FormattedText from '@components/formatted_text';
import {ABSENCE_INDICATOR_COLOR} from '@components/user_status/absence_icon';
import {useTheme} from '@context/theme';
import {isAbsenceOngoing, ONGOING_RETURN_DATE_FORMAT, UPCOMING_DATE_FORMAT} from '@utils/absence';
import {makeStyleSheetFromTheme} from '@utils/theme';
import {typography} from '@utils/typography';
import {displayUsername, hasScheduledAbsence} from '@utils/user';

import type UserModel from '@typings/database/models/servers/user';

// Colors from the kSuite absence mockup (light design, matches the webapp variables).
const BANNER_BACKGROUND = '#EDE9FE';
const BANNER_TEXT = '#15171E';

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
            flex: 1,
            ...typography('Body', 100),
        },
        state: {
            color: BANNER_TEXT,
            ...typography('Body', 100, 'SemiBold'),
        },
    };
});

type Props = {
    teammate: UserModel;
    teammateNameDisplay?: string;
}

function BannerIcon({size}: {size: number}) {
    return (
        <Svg
            width={size}
            height={size}
            viewBox='0 0 17 17'
            fill='none'
        >
            <Path
                fillRule='evenodd'
                clipRule='evenodd'
                d='M7.71087 0.0172223C4.8643 0.14643 2.26783 1.80041 0.924169 4.34044C0.457129 5.22335 0.177699 6.10835 0.0418359 7.13486C0.00535392 7.41055 0.000339726 7.52944 7.90433e-06 8.12947C-0.000379221 8.85973 0.0131333 9.03617 0.111537 9.58455C0.503695 11.7702 1.77623 13.691 3.65622 14.9349C4.70144 15.6264 5.89174 16.0577 7.19796 16.2183C7.58308 16.2656 8.66091 16.2659 9.04142 16.2189C10.0116 16.0988 10.8562 15.8514 11.692 15.4424C12.7346 14.9323 13.6284 14.2301 14.3847 13.3271C15.1602 12.4011 15.7371 11.2552 16.0276 10.0635C16.2062 9.33127 16.2779 8.58719 16.247 7.78881C16.0943 3.84815 13.0785 0.5675 9.15202 0.0707286C8.90955 0.0400431 8.17282 -0.00688781 8.05517 0.000848048C8.03489 0.0021742 7.87995 0.00954167 7.71087 0.0172223ZM7.72335 1.16942C5.95197 1.28561 4.34625 2.017 3.13172 3.26087C1.43814 4.99534 0.767457 7.43877 1.33858 9.79358C1.79765 11.6864 3.0498 13.314 4.77382 14.2588C5.53257 14.6747 6.37455 14.9471 7.23483 15.0552C7.90472 15.1394 8.67892 15.1222 9.31793 15.0088C10.7284 14.7587 11.9791 14.1184 13.0016 13.123C13.1909 12.9387 13.4724 12.6228 13.6435 12.4026C14.9544 10.7154 15.415 8.49462 14.8852 6.41491C14.6851 5.62959 14.3509 4.88766 13.8957 4.21838C13.232 3.24263 12.3116 2.43387 11.2727 1.91352C10.4976 1.52529 9.75502 1.30386 8.89394 1.2042C8.65057 1.17604 7.9431 1.15502 7.72335 1.16942ZM8.47607 4.89312C8.22401 4.98313 8.06665 5.21913 8.08732 5.47622C8.10546 5.70212 8.0974 5.69238 9.07417 6.66979L9.97149 7.5677L7.35423 7.56788L4.73695 7.56807L4.64107 7.61266C4.51312 7.67219 4.38754 7.806 4.33893 7.9346C4.30855 8.01501 4.30186 8.0657 4.30814 8.16752C4.31841 8.33342 4.37331 8.44588 4.50095 8.56244C4.67543 8.72176 4.43943 8.70966 7.37134 8.70966H9.97151L9.06627 9.61678C8.21605 10.4688 8.15864 10.5304 8.12192 10.6305C7.93881 11.1297 8.45512 11.5816 8.9351 11.3422C9.04566 11.2871 11.8231 8.51186 11.8832 8.39654C11.9195 8.32666 11.9263 8.28621 11.9264 8.13868C11.9264 7.98103 11.9213 7.9544 11.8743 7.86982C11.7948 7.7265 9.02805 4.973 8.90579 4.91548C8.78284 4.85766 8.60177 4.84823 8.47607 4.89312Z'
                fill={ABSENCE_INDICATOR_COLOR}
            />
        </Svg>
    );
}

function AbsenceBanner({teammate, teammateNameDisplay}: Props) {
    const theme = useTheme();
    const styles = getStyleSheet(theme);

    const absence = teammate.scheduledAbsence;
    if (!hasScheduledAbsence(teammate) || !absence) {
        return null;
    }

    const name = displayUsername(teammate, undefined, teammateNameDisplay);
    const isOngoing = isAbsenceOngoing(absence);

    return (
        <View
            style={styles.container}
            testID='post_draft.absence_banner'
        >
            <BannerIcon size={20}/>
            <Text style={styles.text}>
                {isOngoing ? (
                    <>
                        <FormattedText
                            id='mobile.scheduled_absence.ongoing.name_prefix'
                            defaultMessage='{name}: '
                            style={styles.text}
                            values={{name}}
                        />
                        <FormattedText
                            id='mobile.scheduled_absence.ongoing.state'
                            defaultMessage='currently out of office'
                            style={styles.state}
                        />
                        <FormattedText
                            id='mobile.scheduled_absence.ongoing.dates'
                            defaultMessage=', back on {returnDate}.'
                            style={styles.text}
                            values={{returnDate: (
                                <FormattedDate
                                    value={absence.end}
                                    format={ONGOING_RETURN_DATE_FORMAT}
                                    style={styles.text}
                                />
                            )}}
                        />
                    </>
                ) : (
                    <>
                        <FormattedText
                            id='mobile.scheduled_absence.upcoming.name_prefix'
                            defaultMessage='{name}: '
                            style={styles.text}
                            values={{name}}
                        />
                        <FormattedText
                            id='mobile.scheduled_absence.upcoming.state'
                            defaultMessage='scheduled absence'
                            style={styles.state}
                        />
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
                    </>
                )}
            </Text>
        </View>
    );
}

export default AbsenceBanner;
