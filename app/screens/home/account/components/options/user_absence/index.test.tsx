// Copyright (c) 2015-present Mattermost, Inc. All Rights Reserved.
// See LICENSE.txt for license information.

import React from 'react';

import {renderWithIntlAndTheme} from '@test/intl-test-helper';
import TestHelper from '@test/test_helper';

import UserAbsence from './index';

describe('screens/home/account/components/options/UserAbsence', () => {
    const HOUR = 60 * 60 * 1000;
    const DAY = 24 * HOUR;

    const formatReturnDate = (timestamp: number) => {
        return new Intl.DateTimeFormat('en', {weekday: 'long', day: 'numeric', month: 'long'}).format(new Date(timestamp));
    };

    it('should render the ongoing absence state and return date', () => {
        const now = Date.now();
        const end = now + (3 * DAY);
        const user = TestHelper.fakeUserModel({
            scheduledAbsence: {start: now - DAY, end},
        });

        const {getByTestId, getByText} = renderWithIntlAndTheme(<UserAbsence currentUser={user}/>);

        expect(getByTestId('account.user_absence')).toBeTruthy();
        expect(getByTestId('account.user_absence.icon')).toBeTruthy();
        expect(getByText('Currently out of office')).toBeTruthy();
        expect(getByText(`Back on ${formatReturnDate(end)}`)).toBeTruthy();
    });

    it('should render nothing when the absence has not started yet', () => {
        const now = Date.now();
        const user = TestHelper.fakeUserModel({
            scheduledAbsence: {start: now + DAY, end: now + (4 * DAY)},
        });

        const {queryByTestId} = renderWithIntlAndTheme(<UserAbsence currentUser={user}/>);

        expect(queryByTestId('account.user_absence')).toBeNull();
    });

    it('should render nothing when the absence has ended', () => {
        const now = Date.now();
        const user = TestHelper.fakeUserModel({
            scheduledAbsence: {start: now - (3 * DAY), end: now - HOUR},
        });

        const {queryByTestId} = renderWithIntlAndTheme(<UserAbsence currentUser={user}/>);

        expect(queryByTestId('account.user_absence')).toBeNull();
    });

    it('should render nothing when the user has no scheduled absence', () => {
        const user = TestHelper.fakeUserModel({scheduledAbsence: null});

        const {queryByTestId} = renderWithIntlAndTheme(<UserAbsence currentUser={user}/>);

        expect(queryByTestId('account.user_absence')).toBeNull();
    });
});
