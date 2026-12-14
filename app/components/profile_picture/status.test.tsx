// Copyright (c) 2015-present Mattermost, Inc. All Rights Reserved.
// See LICENSE.txt for license information.

import React from 'react';

import {General, Preferences} from '@constants';
import {renderWithIntlAndTheme, screen} from '@test/intl-test-helper';
import TestHelper from '@test/test_helper';

import Status from './status';

describe('ProfilePicture Status', () => {
    const baseProps = {
        statusSize: 14,
        theme: Preferences.THEMES.denim,
    };

    test('should render the combined online absence indicator when the user model has an active scheduled absence and is online', () => {
        const author = TestHelper.fakeUserModel({
            status: General.ONLINE,
            scheduledAbsence: {
                start: Date.now() - 1000,
                end: Date.now() + 60_000,
            },
        });

        renderWithIntlAndTheme(
            <Status
                {...baseProps}
                author={author}
            />,
        );

        expect(screen.getByTestId('user_status.indicator.absence_online')).toBeOnTheScreen();
    });

    test('should render the combined dnd absence indicator when the user model has an active scheduled absence and is dnd', () => {
        const author = TestHelper.fakeUserModel({
            status: General.DND,
            scheduledAbsence: {
                start: Date.now() - 1000,
                end: Date.now() + 60_000,
            },
        });

        renderWithIntlAndTheme(
            <Status
                {...baseProps}
                author={author}
            />,
        );

        expect(screen.getByTestId('user_status.indicator.absence_dnd')).toBeOnTheScreen();
    });

    test('should render the plain absence indicator when the user model has an active scheduled absence and is away', () => {
        const author = TestHelper.fakeUserModel({
            status: General.AWAY,
            scheduledAbsence: {
                start: Date.now() - 1000,
                end: Date.now() + 60_000,
            },
        });

        renderWithIntlAndTheme(
            <Status
                {...baseProps}
                author={author}
            />,
        );

        expect(screen.getByTestId('user_status.indicator.absence')).toBeOnTheScreen();
    });

    test('should render the plain absence indicator when the user model has an active scheduled absence and is offline', () => {
        const author = TestHelper.fakeUserModel({
            status: General.OFFLINE,
            scheduledAbsence: {
                start: Date.now() - 1000,
                end: Date.now() + 60_000,
            },
        });

        renderWithIntlAndTheme(
            <Status
                {...baseProps}
                author={author}
            />,
        );

        expect(screen.getByTestId('user_status.indicator.absence')).toBeOnTheScreen();
    });

    test('should fall back to the offline indicator when the user model has an active scheduled absence and no synced status', () => {
        const author = TestHelper.fakeUserModel({
            status: '',
            scheduledAbsence: {
                start: Date.now() - 1000,
                end: Date.now() + 60_000,
            },
        });

        renderWithIntlAndTheme(
            <Status
                {...baseProps}
                author={author}
            />,
        );

        expect(screen.getByTestId('user_status.indicator.absence')).toBeOnTheScreen();
    });

    test('should render the raw status when the scheduled absence has expired', () => {
        const author = TestHelper.fakeUserModel({
            status: General.ONLINE,
            scheduledAbsence: {
                start: Date.now() - 120_000,
                end: Date.now() - 60_000,
            },
        });

        renderWithIntlAndTheme(
            <Status
                {...baseProps}
                author={author}
            />,
        );

        expect(screen.getByTestId(`user_status.indicator.${General.ONLINE}`)).toBeOnTheScreen();
    });

    test('should render the raw status for a user model without scheduled absence', () => {
        const author = TestHelper.fakeUserModel({
            status: General.DND,
        });

        renderWithIntlAndTheme(
            <Status
                {...baseProps}
                author={author}
            />,
        );

        expect(screen.getByTestId(`user_status.indicator.${General.DND}`)).toBeOnTheScreen();
    });

    test('should pass the raw status through for a user profile', () => {
        const author = TestHelper.fakeUser({
            status: General.AWAY,
        });

        renderWithIntlAndTheme(
            <Status
                {...baseProps}
                author={author}
            />,
        );

        expect(screen.getByTestId(`user_status.indicator.${General.AWAY}`)).toBeOnTheScreen();
    });

    test('should not render a status for a bot', () => {
        const author = TestHelper.fakeUserModel({
            isBot: true,
            status: General.ONLINE,
        });

        renderWithIntlAndTheme(
            <Status
                {...baseProps}
                author={author}
            />,
        );

        expect(screen.queryByTestId('user_status.indicator.online')).toBeNull();
    });
});
