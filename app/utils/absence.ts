// Copyright (c) 2015-present Mattermost, Inc. All Rights Reserved.
// See LICENSE.txt for license information.

import type {FormattedDateFormat} from '@components/formatted_date';

export const ONGOING_RETURN_DATE_FORMAT: FormattedDateFormat = {weekday: 'long', day: 'numeric', month: 'long'};
export const UPCOMING_DATE_FORMAT: FormattedDateFormat = {day: 'numeric', month: 'long'};
export const PROFILE_INLINE_DATE_FORMAT: FormattedDateFormat = {weekday: 'short', day: 'numeric', month: 'short'};

export function isAbsenceOngoing(absence: ScheduledAbsence): boolean {
    const now = Date.now();
    return absence.start <= now && now <= absence.end;
}
