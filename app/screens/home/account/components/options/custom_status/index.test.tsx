// Copyright (c) 2015-present Mattermost, Inc. All Rights Reserved.
// See LICENSE.txt for license information.

import React from 'react';

import {showModal} from '@screens/navigation';
import {fireEvent, renderWithEverything, screen} from '@test/intl-test-helper';
import TestHelper from '@test/test_helper';

import CustomStatus from './index';

import type {Database} from '@nozbe/watermelondb';

jest.mock('@screens/navigation', () => ({
    showModal: jest.fn(),
}));

describe('screens/home/account/options/CustomStatus', () => {
    let database: Database;

    beforeAll(async () => {
        const server = await TestHelper.setupServerDatabase();
        database = server.database;
    });

    it('should not open the custom status screen when the status is owned by a scheduled absence', () => {
        const currentUser = TestHelper.fakeUserModel({
            props: {customStatus: {emoji: 'palm_tree', text: 'Out of office', duration: '', scheduled_absence: true}},
        });

        renderWithEverything(
            <CustomStatus
                isTablet={false}
                currentUser={currentUser}
            />,
            {database, serverUrl: 'https://appv1.mattermost.com'},
        );

        expect(screen.queryByTestId('account.custom_status.clear.button')).toBeNull();
        fireEvent.press(screen.getByTestId('account.custom_status.option'));
        expect(showModal).not.toHaveBeenCalled();
    });

    it('should keep the row enabled with its clear button when the status is not owned by a scheduled absence', () => {
        const currentUser = TestHelper.fakeUserModel({
            props: {customStatus: {emoji: 'smile', text: 'Happy', duration: 'today', expires_at: new Date(Date.now() + 60_000).toISOString()}},
        });

        renderWithEverything(
            <CustomStatus
                isTablet={false}
                currentUser={currentUser}
            />,
            {database, serverUrl: 'https://appv1.mattermost.com'},
        );

        expect(screen.getByTestId('account.custom_status.clear.button')).toBeOnTheScreen();
        fireEvent.press(screen.getByTestId('account.custom_status.option'));
        expect(showModal).toHaveBeenCalledTimes(1);
    });
});
