// Copyright (c) 2015-present Mattermost, Inc. All Rights Reserved.
// See LICENSE.txt for license information.

import React from 'react';
import {useIntl} from 'react-intl';
import {Pressable, Text, View} from 'react-native';

import FormattedText from '@components/formatted_text';
import {useTheme} from '@context/theme';
import {useIsTablet} from '@hooks/device';
import {usePreventDoubleTap} from '@hooks/utils';
import {matomo} from '@managers/matomo';
import {changeOpacity, makeStyleSheetFromTheme} from '@utils/theme';
import {typography} from '@utils/typography';
import {tryOpenURL} from '@utils/url';

import MailProductIcon from './mail_icon';

const MAIL_ALERT_OPEN_CLICK_EVENT = 'kchat_mail_alert_open_click';

const getStyleSheet = makeStyleSheetFromTheme((theme: Theme) => {
    return {
        bodyBlock: {
            flexDirection: 'column',
            gap: 12,
            alignItems: 'stretch',
            paddingTop: 12,
            paddingBottom: 12,
            paddingLeft: 12,
            paddingRight: 12,
            borderRadius: 4,
            backgroundColor: theme.centerChannelBg,
        },
        bodyBlockTablet: {
            flexDirection: 'row',
            alignItems: 'center',
        },
        content: {
            flex: 1,
            flexDirection: 'column',
            gap: 16,
        },
        subject: {
            ...typography('Body', 200, 'SemiBold'),
            color: theme.centerChannelColor,
        },
        subjectEmpty: {
            ...typography('Body', 200),
            color: changeOpacity(theme.centerChannelColor, 0.48),
            fontStyle: 'italic',
        },
        button: {
            height: 32,
            flexShrink: 0,
            flexDirection: 'row',
            gap: 4,
            alignItems: 'center',
            justifyContent: 'center',
            paddingLeft: 8,
            paddingRight: 8,
            borderRadius: 4,
            backgroundColor: '#f2357a',
        },
        buttonTablet: {
            alignSelf: 'flex-start',
        },
        buttonText: {
            ...typography('Body', 100),
            color: '#ffffff',
        },
    };
});

type MailBodyProps = {
    subject: string;
    openMailUrl: string;
}

const MailBody = ({subject, openMailUrl}: MailBodyProps) => {
    const intl = useIntl();
    const isTablet = useIsTablet();
    const theme = useTheme();
    const styles = getStyleSheet(theme);

    const handleOpenMail = usePreventDoubleTap(() => {
        matomo.trackEvent({category: 'ui', action: MAIL_ALERT_OPEN_CLICK_EVENT});
        tryOpenURL(openMailUrl);
    });

    return (
        <View style={[styles.bodyBlock, isTablet && styles.bodyBlockTablet]}>
            <View style={styles.content}>
                {subject ? (
                    <Text
                        style={styles.subject}
                        testID='mail_forward_post.subject'
                    >
                        {subject}
                    </Text>
                ) : (
                    <Text
                        style={[styles.subject, styles.subjectEmpty]}
                        testID='mail_forward_post.subject_empty'
                    >
                        {intl.formatMessage({id: 'mail_forward_post.no_subject', defaultMessage: 'No subject'})}
                    </Text>
                )}
            </View>
            {Boolean(openMailUrl) && (
                <Pressable
                    style={({pressed}) => [styles.button, isTablet && styles.buttonTablet, pressed && {opacity: 0.72}]}
                    onPress={handleOpenMail}
                    testID='mail_forward_post.open_in_mail.button'
                >
                    <MailProductIcon color='#ffffff'/>
                    <FormattedText
                        id='mail_forward_post.open_in_mail'
                        defaultMessage='Open in Mail'
                        style={styles.buttonText}
                    />
                </Pressable>
            )}
        </View>
    );
};

export default MailBody;
