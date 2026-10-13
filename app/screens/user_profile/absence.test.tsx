// Copyright (c) 2015-present Mattermost, Inc. All Rights Reserved.
// See LICENSE.txt for license information.

import React from 'react';

import {renderWithIntl} from '@test/intl-test-helper';
import TestHelper from '@test/test_helper';

import UserProfileAbsence from './absence';

describe('screens/user_profile/UserProfileAbsence', () => {
    const HOUR = 60 * 60 * 1000;
    const DAY = 24 * HOUR;

    const formatOngoingReturnDate = (timestamp: number) => {
        return new Intl.DateTimeFormat('en', {weekday: 'short', day: 'numeric', month: 'long'}).format(new Date(timestamp));
    };

    const formatUpcomingDate = (timestamp: number) => {
        return new Intl.DateTimeFormat('en', {day: 'numeric', month: 'long'}).format(new Date(timestamp));
    };

    it('should render an ongoing absence with the return date', () => {
        const now = Date.now();
        const end = now + (3 * DAY);
        const user = TestHelper.fakeUserModel({
            scheduledAbsence: {start: now - DAY, end},
        });

        const {getByText, queryByTestId} = renderWithIntl(<UserProfileAbsence user={user}/>);

        expect(queryByTestId('user_profile.absence')).not.toBeNull();
        expect(getByText(`Out of office (back on ${formatOngoingReturnDate(end)})`)).toBeTruthy();
    });

    it('should render an upcoming absence with the start and end dates', () => {
        const now = Date.now();
        const start = now + DAY;
        const end = now + (4 * DAY);
        const user = TestHelper.fakeUserModel({
            scheduledAbsence: {start, end},
        });

        const {getByText, queryByTestId} = renderWithIntl(<UserProfileAbsence user={user}/>);

        expect(queryByTestId('user_profile.absence')).not.toBeNull();
        expect(getByText(`Scheduled absence (from ${formatUpcomingDate(start)} to ${formatUpcomingDate(end)})`)).toBeTruthy();
    });

    it('should render nothing when the absence has ended', () => {
        const now = Date.now();
        const user = TestHelper.fakeUserModel({
            scheduledAbsence: {start: now - (3 * DAY), end: now - HOUR},
        });

        const {queryByTestId} = renderWithIntl(<UserProfileAbsence user={user}/>);

        expect(queryByTestId('user_profile.absence')).toBeNull();
    });

    it('should render nothing when the user has no scheduled absence', () => {
        const user = TestHelper.fakeUserModel({scheduledAbsence: null});

        const {queryByTestId} = renderWithIntl(<UserProfileAbsence user={user}/>);

        expect(queryByTestId('user_profile.absence')).toBeNull();
    });
});
