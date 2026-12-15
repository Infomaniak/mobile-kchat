// Copyright (c) 2015-present Mattermost, Inc. All Rights Reserved.
// See LICENSE.txt for license information.

import type PostModel from '@typings/database/models/servers/post';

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

function isUrlSafe(url: string): boolean {
    let unescaped: string;

    try {
        unescaped = decodeURIComponent(url);
    } catch {
        unescaped = url;
    }

    unescaped = unescaped.replace(/[^\w:]/g, '').toLowerCase();

    return !unescaped.startsWith('javascript:') && // eslint-disable-line no-script-url
        !unescaped.startsWith('vbscript:') &&
        !unescaped.startsWith('data:');
}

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
