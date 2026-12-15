// Copyright (c) 2015-present Mattermost, Inc. All Rights Reserved.
// See LICENSE.txt for license information.

import React from 'react';
import {defineMessages, useIntl} from 'react-intl';
import {Text, View} from 'react-native';

import FormattedText from '@components/formatted_text';
import {useTheme} from '@context/theme';
import {changeOpacity, makeStyleSheetFromTheme} from '@utils/theme';
import {typography} from '@utils/typography';
import {tryOpenURL} from '@utils/url';

import MailBody from './mail_body';
import SenderRow from './sender_row';
import {useMailForwardAlert} from './use_mail_forward_alert';

import type PostModel from '@typings/database/models/servers/post';
import type UserModel from '@typings/database/models/servers/user';

const messages = defineMessages({
    rule: {
        id: 'mail_forward_post.rule',
        defaultMessage: 'rule',
    },
});

const getStyleSheet = makeStyleSheetFromTheme((theme: Theme) => {
    return {
        container: {
            gap: 8,
            marginTop: 4,
        },
        rawMessage: {
            ...typography('Body', 100),
            color: theme.centerChannelColor,
        },
        header: {
            ...typography('Body', 100),
            color: theme.centerChannelColor,
        },
        ruleLink: {
            color: theme.linkColor,
        },
        card: {
            gap: 8,
            paddingTop: 8,
            paddingBottom: 8,
            paddingLeft: 8,
            paddingRight: 8,
            borderRadius: 8,
            backgroundColor: changeOpacity(theme.centerChannelColor, 0.06),
        },
    };
});

type Props = {
    post: PostModel;
    author?: UserModel;
    currentUser?: UserModel;
    mailAlertsEnabled: boolean;
}

const MailForwardPost = ({post, author, currentUser, mailAlertsEnabled}: Props) => {
    const intl = useIntl();
    const theme = useTheme();
    const styles = getStyleSheet(theme);

    const currentUserEmail = currentUser?.email || '';
    const {isMailBot, mailForward, addressInfos} = useMailForwardAlert(post, author, currentUserEmail, mailAlertsEnabled);

    if (!mailAlertsEnabled || !isMailBot || !mailForward) {
        return (
            <Text style={styles.rawMessage}>
                {post.message}
            </Text>
        );
    }

    const handleOpenRule = () => tryOpenURL(mailForward.ruleUrl);

    const ruleWord = intl.formatMessage(messages.rule);
    const ruleLink = mailForward.ruleUrl ? (
        <Text
            style={styles.ruleLink}
            onPress={handleOpenRule}
            testID='mail_forward_post.rule_link'
        >
            {ruleWord}
        </Text>
    ) : (
        <Text>{ruleWord}</Text>
    );

    return (
        <View
            style={styles.container}
            testID='mail_forward_post'
        >
            <FormattedText
                id='mail_forward_post.header'
                defaultMessage='New mail received from a {ruleLink}'
                values={{ruleLink}}
                style={styles.header}
                testID='mail_forward_post.header'
            />
            <View style={styles.card}>
                <SenderRow
                    mailForward={mailForward}
                    addressInfos={addressInfos}
                />
                <MailBody
                    subject={mailForward.subject}
                    openMailUrl={mailForward.openMailUrl}
                />
            </View>
        </View>
    );
};

export default React.memo(MailForwardPost);
