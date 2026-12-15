// Copyright (c) 2015-present Mattermost, Inc. All Rights Reserved.
// See LICENSE.txt for license information.

import {useEffect, useState} from 'react';

import {fetchMailAddressInfos, type MailAddressInfos} from '@client/webcomponents';
import {getServerCredentials} from '@init/credentials';
import {logDebug} from '@utils/log';

export function useMailAddressInfos(serverUrl: string, email: string, recipient: string, enabled: boolean): MailAddressInfos | null {
    const [infos, setInfos] = useState<MailAddressInfos | null>(null);

    useEffect(() => {
        setInfos(null);

        if (!enabled || !email) {
            return undefined;
        }

        let cancelled = false;

        const fetchInfos = async () => {
            try {
                const credentials = await getServerCredentials(serverUrl);
                if (!credentials?.token) {
                    logDebug('[useMailAddressInfos] no auth token available');
                    return;
                }

                const result = await fetchMailAddressInfos(serverUrl, email, recipient, credentials.token);
                if (!cancelled) {
                    setInfos(result);
                }
            } catch (error) {
                logDebug('[useMailAddressInfos] failed to fetch address infos', error);
            }
        };

        fetchInfos();

        return () => {
            cancelled = true;
        };
    }, [enabled, email, recipient, serverUrl]);

    return infos;
}
