// Copyright (c) 2015-present Mattermost, Inc. All Rights Reserved.
// See LICENSE.txt for license information.

import React, {useEffect, useMemo, useState} from 'react';
import {defineMessages, useIntl} from 'react-intl';
import {Pressable, Text, View} from 'react-native';

import ExpoImage from '@components/expo_image';
import FormattedText from '@components/formatted_text';
import {useServerUrl} from '@context/server';
import {useTheme} from '@context/theme';
import {useIsTablet} from '@hooks/device';
import {usePreventDoubleTap} from '@hooks/utils';
import {matomo} from '@managers/matomo';
import {changeOpacity, makeStyleSheetFromTheme} from '@utils/theme';
import {typography} from '@utils/typography';
import {tryOpenURL} from '@utils/url';
import {isBot, getInitialsFromName} from '@utils/user';

import CertifiedBadgeIcon from './certified_badge_icon';
import MailProductIcon from './mail_icon';
import {useMailAddressInfos} from './use_mail_address_infos';

import type PostModel from '@typings/database/models/servers/post';
import type UserModel from '@typings/database/models/servers/user';

export const MAIL_ALERT_OPEN_CLICK_EVENT = 'kchat_mail_alert_open_click';
const MAIL_BOT_USERNAME = 'mail';

const messages = defineMessages({
    rule: {
        id: 'mail_forward_post.rule',
        defaultMessage: 'rule',
    },
    unknownSender: {
        id: 'mail_forward_post.unknown_sender',
        defaultMessage: 'Unknown',
    },
});

function isUrlSafe(url: string): boolean {
    let unescaped: string;

    try {
        unescaped = decodeURIComponent(url);
    } catch {
        unescaped = unescape(url);
    }

    unescaped = unescaped.replace(/[^\w:]/g, '').toLowerCase();

    return !unescaped.startsWith('javascript:') && // eslint-disable-line no-script-url
        !unescaped.startsWith('vbscript:') &&
        !unescaped.startsWith('data:');
}

type MailForwardPayload = {
    rule_url?: unknown;
    sender_name?: unknown;
    sender_email?: unknown;
    recipient_email?: unknown;
    subject?: unknown;
    open_mail_url?: unknown;
};

export type MailForwardData = {
    ruleUrl: string;
    senderName: string;
    senderEmail: string;
    recipientEmail: string;
    subject: string;
    openMailUrl: string;
};

function asString(value: unknown): string {
    return typeof value === 'string' ? value : '';
}

function asSafeUrl(value: unknown): string {
    const url = asString(value);

    return url && isUrlSafe(url) ? url : '';
}

export function extractMailForwardData(post: PostModel): MailForwardData | null {
    const payload = post.props?.mail_forward as MailForwardPayload | undefined;
    if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
        return null;
    }

    const data: MailForwardData = {
        ruleUrl: asSafeUrl(payload.rule_url),
        senderName: asString(payload.sender_name),
        senderEmail: asString(payload.sender_email),
        recipientEmail: asString(payload.recipient_email),
        subject: asString(payload.subject),
        openMailUrl: asSafeUrl(payload.open_mail_url),
    };

    if (!data.ruleUrl && !data.openMailUrl && !data.senderEmail && !data.senderName && !data.subject) {
        return null;
    }

    return data;
}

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
        sender: {
            flexDirection: 'row',
            gap: 8,
            alignItems: 'center',
            paddingTop: 4,
            paddingBottom: 4,
            paddingLeft: 8,
            paddingRight: 8,
        },
        avatarContainer: {
            width: 32,
            height: 32,
            borderRadius: 16,
            backgroundColor: changeOpacity(theme.centerChannelColor, 0.08),
            alignItems: 'center',
            justifyContent: 'center',
            overflow: 'hidden',
        },
        avatarImage: {
            width: 32,
            height: 32,
        },
        initials: {
            ...typography('Body', 75, 'SemiBold'),
            color: changeOpacity(theme.centerChannelColor, 0.72),
        },
        senderIdentity: {
            flexDirection: 'column',
            gap: 2,
            flexShrink: 1,
        },
        senderNameRow: {
            flexDirection: 'row',
            gap: 8,
            alignItems: 'center',
        },
        senderName: {
            ...typography('Body', 100, 'SemiBold'),
            color: theme.centerChannelColor,
        },
        senderAddress: {
            ...typography('Body', 75),
            color: changeOpacity(theme.centerChannelColor, 0.6),
        },
        certifiedBadge: {
            alignSelf: 'center',
        },
        externalBadge: {
            ...typography('Body', 75, 'SemiBold'),
            flexShrink: 0,
            paddingTop: 2,
            paddingBottom: 2,
            paddingLeft: 4,
            paddingRight: 4,
            borderRadius: 2,
            backgroundColor: '#ffc10a',
            color: '#333333',
            lineHeight: 14,
        },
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

type Props = {
    post: PostModel;
    author?: UserModel;
    currentUser?: UserModel;
    mailAlertsEnabled: boolean;
}

const MailForwardPost = ({post, author, currentUser, mailAlertsEnabled}: Props) => {
    const intl = useIntl();
    const theme = useTheme();
    const serverUrl = useServerUrl();
    const isTablet = useIsTablet();
    const styles = getStyleSheet(theme);
    const [avatarFailed, setAvatarFailed] = useState(false);

    const isMailBot = Boolean(author && isBot(author) && author.username === MAIL_BOT_USERNAME);
    const mailForward = useMemo(() => extractMailForwardData(post), [post]);
    const senderEmail = mailForward?.senderEmail ?? '';
    const recipient = mailForward?.recipientEmail || currentUser?.email || '';
    const addressInfosEnabled = mailAlertsEnabled && isMailBot && Boolean(mailForward);
    const addressInfos = useMailAddressInfos(serverUrl, senderEmail, recipient, addressInfosEnabled);
    const avatarUrl = addressInfos?.avatar || addressInfos?.bimiUrl;

    useEffect(() => {
        setAvatarFailed(false);
    }, [avatarUrl]);

    if (!mailAlertsEnabled || !isMailBot || !mailForward) {
        return (
            <Text style={styles.rawMessage}>
                {post.message}
            </Text>
        );
    }

    const hasRealSender = Boolean(mailForward.senderName || mailForward.senderEmail);
    const senderName = mailForward.senderName || mailForward.senderEmail || intl.formatMessage(messages.unknownSender);
    const showAvatar = Boolean(avatarUrl) && !avatarFailed;
    const showCertified = Boolean(addressInfos?.bimiUrl);

    const handleOpenRule = () => tryOpenURL(mailForward.ruleUrl);

    const handleOpenMail = usePreventDoubleTap(() => {
        matomo.trackEvent({category: 'ui', action: MAIL_ALERT_OPEN_CLICK_EVENT});
        tryOpenURL(mailForward.openMailUrl);
    });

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
                <View style={styles.sender}>
                    {showAvatar && avatarUrl ? (
                        <ExpoImage
                            id={avatarUrl}
                            source={{uri: avatarUrl}}
                            style={styles.avatarImage}
                            onError={() => setAvatarFailed(true)}
                            testID='mail_forward_post.avatar'
                        />
                    ) : hasRealSender && (
                        <View style={styles.avatarContainer}>
                            <Text
                                style={styles.initials}
                                testID='mail_forward_post.avatar_initials'
                            >
                                {getInitialsFromName(senderName)}
                            </Text>
                        </View>
                    )}
                    <View style={styles.senderIdentity}>
                        <View style={styles.senderNameRow}>
                            <Text
                                numberOfLines={1}
                                style={styles.senderName}
                            >
                                {senderName}
                            </Text>
                            {showCertified && (
                                <View
                                    style={styles.certifiedBadge}
                                    testID='mail_forward_post.certified'
                                >
                                    <CertifiedBadgeIcon/>
                                </View>
                            )}
                            {Boolean(addressInfos?.isExternal) && (
                                <Text
                                    style={styles.externalBadge}
                                    testID='mail_forward_post.external_badge'
                                >
                                    {intl.formatMessage({id: 'mail_forward_post.external_badge', defaultMessage: 'External'})}
                                </Text>
                            )}
                        </View>
                        {Boolean(mailForward.senderName && mailForward.senderEmail) && (
                            <Text
                                numberOfLines={1}
                                style={styles.senderAddress}
                            >
                                {`<${mailForward.senderEmail}>`}
                            </Text>
                        )}
                    </View>
                </View>
                <View style={[styles.bodyBlock, isTablet && styles.bodyBlockTablet]}>
                    <View style={styles.content}>
                        {mailForward.subject ? (
                            <Text
                                style={styles.subject}
                                testID='mail_forward_post.subject'
                            >
                                {mailForward.subject}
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
                    {Boolean(mailForward.openMailUrl) && (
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
            </View>
        </View>
    );
};

export default React.memo(MailForwardPost);
