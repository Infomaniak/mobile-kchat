// Copyright (c) 2015-present Mattermost, Inc. All Rights Reserved.
// See LICENSE.txt for license information.

import React from 'react';

import {renderWithIntlAndTheme} from '@test/intl-test-helper';
import TestHelper from '@test/test_helper';

import UserProfileAbsence from './absence';

describe('screens/user_profile/UserProfileAbsence', () => {
    const HOUR = 60 * 60 * 1000;
    const DAY = 24 * HOUR;

    const formatOngoingReturnDate = (timestamp: number) => {
        return new Intl.DateTimeFormat('en', {weekday: 'long', day: 'numeric', month: 'long'}).format(new Date(timestamp));
    };

    const formatUpcomingDate = (timestamp: number) => {
        return new Intl.DateTimeFormat('en', {day: 'numeric', month: 'long'}).format(new Date(timestamp));
    };

    it('should render an ongoing absence with the state and the return date', () => {
        const now = Date.now();
        const end = now + (3 * DAY);
        const user = TestHelper.fakeUserModel({
            scheduledAbsence: {start: now - DAY, end},
        });

        const {getByTestId, getByText, queryByText} = renderWithIntlAndTheme(<UserProfileAbsence user={user}/>);

        expect(getByTestId('user_profile.absence')).toBeTruthy();
        expect(getByTestId('user_profile.absence.icon')).toBeTruthy();
        expect(getByText('Currently out of office')).toBeTruthy();
        expect(getByText(`Back on ${formatOngoingReturnDate(end)}`)).toBeTruthy();
        expect(queryByText('Absence')).toBeNull();
    });

    it('should render an upcoming absence with the state and the date range', () => {
        const now = Date.now();
        const start = now + DAY;
        const end = now + (4 * DAY);
        const user = TestHelper.fakeUserModel({
            scheduledAbsence: {start, end},
        });

        const {getByTestId, getByText} = renderWithIntlAndTheme(<UserProfileAbsence user={user}/>);

        expect(getByTestId('user_profile.absence')).toBeTruthy();
        expect(getByText('Scheduled absence')).toBeTruthy();
        expect(getByText(`From ${formatUpcomingDate(start)} to ${formatUpcomingDate(end)}`)).toBeTruthy();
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
