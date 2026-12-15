// Copyright (c) 2015-present Mattermost, Inc. All Rights Reserved.
// See LICENSE.txt for license information.

import {useMemo} from 'react';

import {useServerUrl} from '@context/server';
import {isBot} from '@utils/user';

import {extractMailForwardData, type MailForwardData} from './parse_mail_forward';
import {useMailAddressInfos} from './use_mail_address_infos';

import type {MailAddressInfos} from '@client/webcomponents';
import type PostModel from '@typings/database/models/servers/post';
import type UserModel from '@typings/database/models/servers/user';

const MAIL_BOT_USERNAME = 'mail';

function isMailBotUser(user?: UserModel): boolean {
    return Boolean(user && isBot(user) && user.username === MAIL_BOT_USERNAME);
}

type MailForwardAlert = {
    isMailBot: boolean;
    mailForward: MailForwardData | null;
    addressInfos: MailAddressInfos | null;
}

export function useMailForwardAlert(post: PostModel, author: UserModel | undefined, currentUserEmail: string, mailAlertsEnabled: boolean): MailForwardAlert {
    const serverUrl = useServerUrl();

    const isMailBot = isMailBotUser(author);
    const mailForward = useMemo(() => extractMailForwardData(post), [post]);
    const senderEmail = mailForward?.senderEmail ?? '';
    const recipient = mailForward?.recipientEmail || currentUserEmail;
    const addressInfosEnabled = mailAlertsEnabled && isMailBot && Boolean(mailForward);
    const addressInfos = useMailAddressInfos(serverUrl, senderEmail, recipient, addressInfosEnabled);

    return {isMailBot, mailForward, addressInfos};
}
