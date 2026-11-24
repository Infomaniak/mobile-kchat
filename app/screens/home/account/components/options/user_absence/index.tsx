// Copyright (c) 2015-present Mattermost, Inc. All Rights Reserved.
// See LICENSE.txt for license information.

import React from 'react';
import {View} from 'react-native';

import FormattedDate from '@components/formatted_date';
import FormattedText from '@components/formatted_text';
import AbsenceIcon from '@components/user_status/absence_icon';
import {useTheme} from '@context/theme';
import {isAbsenceOngoing, ONGOING_RETURN_DATE_FORMAT} from '@utils/absence';
import {changeOpacity, makeStyleSheetFromTheme} from '@utils/theme';
import {typography} from '@utils/typography';
import {hasScheduledAbsence} from '@utils/user';

import type UserModel from '@typings/database/models/servers/user';

// The filled status glyphs (CompassIcon) draw their disc at ~18dp inside a 24dp box:
// render the absence icon at the same visual size, centered in the same box, so all
// the account menu rows keep the same icon size.
const ABSENCE_ICON_SIZE = 18;
const absenceIconBoxStyle = {width: 24, height: 24, alignItems: 'center' as const, justifyContent: 'center' as const};

const getStyleSheet = makeStyleSheetFromTheme((theme: Theme) => {
    return {
        container: {
            alignItems: 'center',
            flexDirection: 'row',
            paddingVertical: 6,
        },
        title: {
            color: theme.centerChannelColor,
            ...typography('Body', 200, 'SemiBold'),
        },
        detail: {
            color: changeOpacity(theme.centerChannelColor, 0.56),
            ...typography('Body', 100),
        },
    };
});

type Props = {
    currentUser: UserModel;
};

const UserAbsence = ({currentUser}: Props) => {
    const theme = useTheme();
    const styles = getStyleSheet(theme);

    const absence = currentUser.scheduledAbsence;
    if (!hasScheduledAbsence(currentUser) || !absence || !isAbsenceOngoing(absence)) {
        return null;
    }

    return (
        <View
            style={styles.container}
            testID='account.user_absence'
        >
            <View style={absenceIconBoxStyle}>
                <AbsenceIcon
                    size={ABSENCE_ICON_SIZE}
                    testID='account.user_absence.icon'
                />
            </View>
            <View style={{marginLeft: 16}}>
                <FormattedText
                    id='mobile.scheduled_absence.menu.ongoing_state'
                    defaultMessage='Currently out of office'
                    style={styles.title}
                    testID={'account.user_absence.title'}
                />
                <FormattedText
                    id='mobile.scheduled_absence.menu.ongoing_detail'
                    defaultMessage='Back on {returnDate}'
                    style={styles.detail}
                    testID={'account.user_absence.detail'}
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
            </View>
        </View>
    );
};

export default UserAbsence;
