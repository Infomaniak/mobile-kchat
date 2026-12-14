// Copyright (c) 2015-present Mattermost, Inc. All Rights Reserved.
// See LICENSE.txt for license information.

import React from 'react';

import {renderWithEverything, screen} from '@test/intl-test-helper';
import TestHelper from '@test/test_helper';

import UserProfileCustomStatus from './custom_status';

import type {Database} from '@nozbe/watermelondb';

jest.mock('@managers/network_manager', () => ({
    getClient: () => ({
        getProfilePictureUrl: (id: string, lastUpdate: number) => `/api/v4/users/${id}/image?_=${lastUpdate}`,
        getCurrentBearerToken: () => 'Bearer test-token',
    }),
}));

describe('screens/user_profile/UserProfileCustomStatus', () => {
    const customStatus: UserCustomStatus = {
        emoji: 'smile',
        text: 'On vacation',
        expires_at: '2030-01-01T00:00:00.000Z',
        duration: '',
    };

    let database: Database;

    beforeAll(async () => {
        const server = await TestHelper.setupServerDatabase();
        database = server.database;
    });

    it('should render the user avatar with the status badge next to the status text', () => {
        const user = TestHelper.fakeUserModel({status: 'online'});
        renderWithEverything(
            <UserProfileCustomStatus
                user={user}
                customStatus={customStatus}
            />,
            {database, serverUrl: 'https://appv1.mattermost.com'},
        );

        expect(screen.getByTestId('user_profile.custom_status.avatar')).toBeOnTheScreen();
        expect(screen.getByText('On vacation')).toBeOnTheScreen();
    });
});
