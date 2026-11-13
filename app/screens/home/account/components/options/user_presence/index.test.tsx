// Copyright (c) 2015-present Mattermost, Inc. All Rights Reserved.
// See LICENSE.txt for license information.

import React from 'react';

import {bottomSheet} from '@screens/navigation';
import {fireEvent, renderWithEverything, screen} from '@test/intl-test-helper';
import TestHelper from '@test/test_helper';

import UserPresence from './index';

import type {Database} from '@nozbe/watermelondb';

jest.mock('@screens/navigation', () => ({
    bottomSheet: jest.fn(),
    dismissBottomSheet: jest.fn(),
    dismissModal: jest.fn(),
}));

describe('screens/home/account/options/UserPresence', () => {
    let database: Database;

    beforeAll(async () => {
        const server = await TestHelper.setupServerDatabase();
        database = server.database;
    });

    it('should render the outline status icon on the row when the current user has a scheduled absence', () => {
        const currentUser = TestHelper.fakeUserModel({
            status: 'online',
            scheduledAbsence: {start: Date.now() - 1000, end: Date.now() + 60_000},
        });

        renderWithEverything(
            <UserPresence currentUser={currentUser}/>,
            {database, serverUrl: 'https://appv1.mattermost.com'},
        );

        expect(screen.getByTestId('user_status.indicator.row')).toBeOnTheScreen();
        expect(screen.queryByTestId('user_status.indicator.absence_online')).toBeNull();
    });

    it('should render the regular filled status icon on the row when the current user has no scheduled absence', () => {
        const currentUser = TestHelper.fakeUserModel({status: 'online'});

        renderWithEverything(
            <UserPresence currentUser={currentUser}/>,
            {database, serverUrl: 'https://appv1.mattermost.com'},
        );

        expect(screen.getByTestId('user_status.indicator.online')).toBeOnTheScreen();
        expect(screen.queryByTestId('user_status.indicator.row')).toBeNull();
    });

    it('should render the outline icons in the status sheet when the current user has a scheduled absence', () => {
        const currentUser = TestHelper.fakeUserModel({
            status: 'online',
            scheduledAbsence: {start: Date.now() - 1000, end: Date.now() + 60_000},
        });

        renderWithEverything(
            <UserPresence currentUser={currentUser}/>,
            {database, serverUrl: 'https://appv1.mattermost.com'},
        );

        fireEvent.press(screen.getByTestId('account.user_presence.option'));

        const config = jest.mocked(bottomSheet).mock.calls[0][0];
        renderWithEverything(<>{config.renderContent()}</>, {database, serverUrl: 'https://appv1.mattermost.com'});

        expect(screen.getByTestId('user_status.indicator.check_outline')).toBeOnTheScreen();
        expect(screen.getByTestId('user_status.indicator.clock_outline')).toBeOnTheScreen();
        expect(screen.getByTestId('user_status.indicator.minus_outline')).toBeOnTheScreen();
        expect(screen.getByTestId('user_status.indicator.circle_outline')).toBeOnTheScreen();
        expect(screen.queryByTestId('user_status.indicator.absence_online')).toBeNull();
        expect(screen.queryByTestId('user_status.indicator.absence_dnd')).toBeNull();
        expect(screen.queryByTestId('user_status.indicator.absence')).toBeNull();
    });

    it('should render the regular filled icons in the status sheet when the current user has no scheduled absence', () => {
        const currentUser = TestHelper.fakeUserModel({status: 'online'});

        renderWithEverything(
            <UserPresence currentUser={currentUser}/>,
            {database, serverUrl: 'https://appv1.mattermost.com'},
        );

        fireEvent.press(screen.getByTestId('account.user_presence.option'));

        const config = jest.mocked(bottomSheet).mock.calls[0][0];
        renderWithEverything(<>{config.renderContent()}</>, {database, serverUrl: 'https://appv1.mattermost.com'});

        expect(screen.getByTestId('user_status.indicator.online')).toBeOnTheScreen();
        expect(screen.getByTestId('user_status.indicator.away')).toBeOnTheScreen();
        expect(screen.getByTestId('user_status.indicator.dnd')).toBeOnTheScreen();
        expect(screen.getByTestId('user_status.indicator.offline')).toBeOnTheScreen();
        expect(screen.queryByTestId('user_status.indicator.check_outline')).toBeNull();
        expect(screen.queryByTestId('user_status.indicator.clock_outline')).toBeNull();
    });
});
