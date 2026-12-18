// Copyright (c) 2015-present Mattermost, Inc. All Rights Reserved.
// See LICENSE.txt for license information.

import {Config, Preferences} from '@constants';
import {getDisplayNamePreference} from '@helpers/api/preference';
import {isMinimumServerVersion} from '@utils/helpers';

import type PreferenceModel from '@typings/database/models/servers/preference';

export function processIsCRTAllowed(configValue?: string): boolean {
    return Boolean(configValue) && configValue !== Config.DISABLED;
}

export function processIsCRTEnabled(preferences: PreferenceModel[]|PreferenceType[], configValue?: string, featureFlag?: string, version?: string): boolean {
    let preferenceDefault = Preferences.COLLAPSED_REPLY_THREADS_OFF;
    if (configValue === Config.DEFAULT_ON) {
        preferenceDefault = Preferences.COLLAPSED_REPLY_THREADS_ON;
    }
    const preference = getDisplayNamePreference<string>(preferences, Preferences.COLLAPSED_REPLY_THREADS, preferenceDefault);

    // CRT Feature flag removed in 7.6
    const isFeatureFlagEnabled = version && isMinimumServerVersion(version, 7, 6) ? true : featureFlag === Config.TRUE;

    const isAllowed = (
        isFeatureFlagEnabled &&
        configValue !== Config.DISABLED
    );

    return isAllowed && (
        preference === Preferences.COLLAPSED_REPLY_THREADS_ON ||
        configValue === Config.ALWAYS_ON
    );
}

export const getThreadsListEdges = (threads: Thread[]) => {
    // RM-625222: sort on server-issued timestamps only. A client-supplied last_viewed_at running in
    // the future displaces the real oldest thread and skews both edges (watermark and before-cursor).
    const sortedThreads = [...threads].sort((a, b) => {
        const aDate = Math.max(a.last_reply_at || 0, a.post.create_at || 0);
        const bDate = Math.max(b.last_reply_at || 0, b.post.create_at || 0);
        return aDate - bDate;
    });

    const earliestThread = sortedThreads[0];
    const latestThread = sortedThreads[sortedThreads.length - 1];

    return {earliestThread, latestThread};
};
