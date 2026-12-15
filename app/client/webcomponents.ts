// Copyright (c) 2015-present Mattermost, Inc. All Rights Reserved.
// See LICENSE.txt for license information.

/* global FormData, fetch */

import {logError} from '@utils/log';

const BASE_URL = 'https://welcome.infomaniak.com/api/web-components/1';

export type SendFeedbackClientParams = {
    token: string;
    bucketIdentifier: string;
    type: 'bugs' | 'features';
    subject: string;
    description: string;
    priorityValue: number;
    priorityLabel: string;
    files: Array<{uri: string; type?: string; fileName?: string}>;
    extra?: Record<string, string>;
}

export async function sendFeedbackReport(params: SendFeedbackClientParams) {
    const formData = new FormData();
    formData.append('bucket_identifier', params.bucketIdentifier);
    formData.append('type', params.type);
    formData.append('subject', params.subject);
    formData.append('description', params.description);
    formData.append('priority[value]', String(params.priorityValue));
    formData.append('priority[label]', params.priorityLabel);

    for (const [key, value] of Object.entries(params.extra || {})) {
        formData.append(`extra[${key}]`, value);
    }

    params.files.forEach((file, index) => {
        formData.append(`file_${index}`, {
            uri: file.uri,
            type: file.type || 'application/octet-stream',
            name: file.fileName || `file_${index}`,
        } as any);
    });

    const url = `${BASE_URL}/report`;

    const response = await fetch(url, {
        method: 'POST',
        headers: {
            Authorization: `Bearer ${params.token}`,
            'X-Requested-With': 'XMLHttpRequest',
        },
        body: formData,
    });

    const bodyText = await response.text();

    if (!response.ok) {
        logError(`[WebComponentsClient] HTTP ${response.status}: ${bodyText || response.statusText}`);
        throw new Error(`HTTP ${response.status}: ${bodyText || response.statusText}`);
    }

    try {
        return JSON.parse(bodyText) as { data?: { url: string } };
    } catch (parseError) {
        logError('[WebComponentsClient] Failed to parse response:', parseError);
        throw new Error('Invalid response from server');
    }
}

export type MailAddressInfos = {
    bimiUrl: string;
    avatar: string;
    isExternal: boolean;
}

const addressInfosCache = new Map<string, MailAddressInfos>();

function getWebComponentsBaseUrl(serverUrl: string): string {
    if (serverUrl.includes('.preprod.dev.infomaniak.ch')) {
        return 'https://welcome.preprod.dev.infomaniak.ch/api/web-components/1';
    }

    return BASE_URL;
}

function toProxiedUrl(baseUrl: string, url: string): string {
    if (!url || !url.startsWith('/') || url.startsWith('//')) {
        return url;
    }

    return `${baseUrl}${url}`;
}

export async function fetchMailAddressInfos(serverUrl: string, email: string, recipient: string, token: string): Promise<MailAddressInfos | null> {
    const cacheKey = `${getWebComponentsBaseUrl(serverUrl)}|${email}|${recipient}`;
    const cached = addressInfosCache.get(cacheKey);
    if (cached) {
        return cached;
    }

    const baseUrl = getWebComponentsBaseUrl(serverUrl);
    const url = `${baseUrl}/proxy_ws/api/mail/address-infos?email=${encodeURIComponent(email)}&recipient=${encodeURIComponent(recipient)}`;

    let data: Record<string, unknown> | undefined;
    try {
        const response = await fetch(url, {
            headers: {
                Authorization: `Bearer ${token}`,
                'X-Requested-With': 'XMLHttpRequest',
            },
        });

        if (!response.ok) {
            const bodyText = await response.text();
            logError(`[WebComponentsClient] address-infos HTTP ${response.status}: ${bodyText.slice(0, 200) || response.statusText}`);
            return null;
        }

        data = (await response.json())?.data as Record<string, unknown> | undefined;
    } catch (error) {
        logError('[WebComponentsClient] address-infos request failed:', error);
        return null;
    }

    const asString = (value: unknown) => (typeof value === 'string' ? value : '');
    const proxyBase = `${baseUrl}/proxy_ws`;
    const infos: MailAddressInfos = {
        bimiUrl: toProxiedUrl(proxyBase, asString(data?.bimi_url)),
        avatar: toProxiedUrl(proxyBase, asString(data?.avatar)),
        isExternal: data?.is_external === true,
    };

    if (infos.bimiUrl || infos.avatar || infos.isExternal) {
        addressInfosCache.set(cacheKey, infos);
    }

    return infos;
}
