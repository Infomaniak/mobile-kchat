// Copyright (c) 2015-present Mattermost, Inc. All Rights Reserved.
// See LICENSE.txt for license information.

import React, {useEffect, useState} from 'react';
import {defineMessages, useIntl} from 'react-intl';
import {Text, View} from 'react-native';

import ExpoImage from '@components/expo_image';
import FormattedText from '@components/formatted_text';
import {useTheme} from '@context/theme';
import {changeOpacity, makeStyleSheetFromTheme} from '@utils/theme';
import {typography} from '@utils/typography';
import {getInitialsFromName} from '@utils/user';

import CertifiedBadgeIcon from './certified_badge_icon';

import type {MailForwardData} from './parse_mail_forward';
import type {MailAddressInfos} from '@client/webcomponents';

const messages = defineMessages({
    unknownSender: {
        id: 'mail_forward_post.unknown_sender',
        defaultMessage: 'Unknown',
    },
    externalBadge: {
        id: 'mail_forward_post.external_badge',
        defaultMessage: 'External',
    },
});

const getStyleSheet = makeStyleSheetFromTheme((theme: Theme) => {
    return {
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
    };
});

type SenderAvatarProps = {
    mailForward: MailForwardData;
    senderName: string;
    avatarUrl?: string;
}

const SenderAvatar = ({mailForward, senderName, avatarUrl}: SenderAvatarProps) => {
    const theme = useTheme();
    const styles = getStyleSheet(theme);
    const [failed, setFailed] = useState(false);

    useEffect(() => {
        setFailed(false);
    }, [avatarUrl]);

    const showFallback = Boolean(mailForward.senderName || mailForward.senderEmail);

    if (!showFallback) {
        return null;
    }

    if (!avatarUrl || failed) {
        return (
            <View style={styles.avatarContainer}>
                <Text
                    style={styles.initials}
                    testID='mail_forward_post.avatar_initials'
                >
                    {getInitialsFromName(senderName)}
                </Text>
            </View>
        );
    }

    return (
        <ExpoImage
            id={avatarUrl}
            source={{uri: avatarUrl}}
            style={styles.avatarImage}
            onError={() => setFailed(true)}
            testID='mail_forward_post.avatar'
        />
    );
};

type SenderIdentityProps = {
    mailForward: MailForwardData;
    addressInfos: MailAddressInfos | null;
    senderName: string;
}

const SenderIdentity = ({mailForward, addressInfos, senderName}: SenderIdentityProps) => {
    const theme = useTheme();
    const styles = getStyleSheet(theme);
    const showCertified = Boolean(addressInfos?.bimiUrl);

    return (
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
                    <FormattedText
                        {...messages.externalBadge}
                        style={styles.externalBadge}
                        testID='mail_forward_post.external_badge'
                    />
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
    );
};

type SenderRowProps = {
    mailForward: MailForwardData;
    addressInfos: MailAddressInfos | null;
}

const SenderRow = ({mailForward, addressInfos}: SenderRowProps) => {
    const intl = useIntl();
    const theme = useTheme();
    const styles = getStyleSheet(theme);

    const senderName = mailForward.senderName || mailForward.senderEmail || intl.formatMessage(messages.unknownSender);
    const avatarUrl = addressInfos?.avatar || addressInfos?.bimiUrl;

    return (
        <View style={styles.sender}>
            <SenderAvatar
                mailForward={mailForward}
                senderName={senderName}
                avatarUrl={avatarUrl}
            />
            <SenderIdentity
                mailForward={mailForward}
                addressInfos={addressInfos}
                senderName={senderName}
            />
        </View>
    );
};

export default SenderRow;
