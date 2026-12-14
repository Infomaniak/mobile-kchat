// Copyright (c) 2015-present Mattermost, Inc. All Rights Reserved.
// See LICENSE.txt for license information.

import React from 'react';

import {renderWithIntlAndTheme} from '@test/intl-test-helper';
import TestHelper from '@test/test_helper';

import UserProfileAbsence from './absence';

describe('screens/user_profile/UserProfileAbsence', () => {
    const HOUR = 60 * 60 * 1000;
    const DAY = 24 * HOUR;

    const formatInlineDate = (timestamp: number) => {
        return new Intl.DateTimeFormat('en', {weekday: 'short', day: 'numeric', month: 'short'}).format(new Date(timestamp));
    };

    it('should render an ongoing absence on a single line with the return date', () => {
        const now = Date.now();
        const end = now + (3 * DAY);
        const user = TestHelper.fakeUserModel({
            scheduledAbsence: {start: now - DAY, end},
        });

        const {getByTestId, getByText, queryByText} = renderWithIntlAndTheme(<UserProfileAbsence user={user}/>);

        expect(getByTestId('user_profile.absence')).toBeTruthy();
        expect(getByTestId('user_profile.absence.icon')).toBeTruthy();
        expect(getByText(`Currently out of office (back on ${formatInlineDate(end)})`)).toBeTruthy();
        expect(queryByText('Back on')).toBeNull();
    });

    it('should render an upcoming absence on a single line with the date range', () => {
        const now = Date.now();
        const start = now + DAY;
        const end = now + (4 * DAY);
        const user = TestHelper.fakeUserModel({
            scheduledAbsence: {start, end},
        });

        const {getByTestId, getByText} = renderWithIntlAndTheme(<UserProfileAbsence user={user}/>);

        expect(getByTestId('user_profile.absence')).toBeTruthy();
        expect(getByText(`Scheduled absence (from ${formatInlineDate(start)} to ${formatInlineDate(end)})`)).toBeTruthy();
    });

    it('should render nothing when the absence has ended', () => {
        const now = Date.now();
        const user = TestHelper.fakeUserModel({
            scheduledAbsence: {start: now - (3 * DAY), end: now - HOUR},
        });

        const {queryByTestId} = renderWithIntlAndTheme(<UserProfileAbsence user={user}/>);

        expect(queryByTestId('user_profile.absence')).toBeNull();
    });

    it('should render nothing when the user has no scheduled absence', () => {
        const user = TestHelper.fakeUserModel({scheduledAbsence: null});

        const {queryByTestId} = renderWithIntlAndTheme(<UserProfileAbsence user={user}/>);

        expect(queryByTestId('user_profile.absence')).toBeNull();
    });
});
