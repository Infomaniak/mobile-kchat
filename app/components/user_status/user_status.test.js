// Copyright (c) 2015-present Mattermost, Inc. All Rights Reserved.
// See LICENSE.txt for license information.

import React from 'react';

import {General} from '@constants';
import {renderWithIntlAndTheme, screen} from '@test/intl-test-helper';

import UserStatus from './';

describe('UserStatus', () => {
    const baseProps = {
        size: 32,
    };

    test('should match snapshot, should default to offline status', () => {
        const wrapper = renderWithIntlAndTheme(
            <UserStatus {...baseProps}/>,
        );

        expect(wrapper.toJSON()).toMatchSnapshot();
    });

    test('should match snapshot, away status', () => {
        const wrapper = renderWithIntlAndTheme(
            <UserStatus
                {...baseProps}
                status={General.AWAY}
            />,
        );

        expect(wrapper.toJSON()).toMatchSnapshot();
    });

    test('should match snapshot, dnd status', () => {
        const wrapper = renderWithIntlAndTheme(
            <UserStatus
                {...baseProps}
                status={General.DND}
            />,
        );

        expect(wrapper.toJSON()).toMatchSnapshot();
    });

    test('should match snapshot, online status', () => {
        const wrapper = renderWithIntlAndTheme(
            <UserStatus
                {...baseProps}
                status={General.ONLINE}
            />,
        );

        expect(wrapper.toJSON()).toMatchSnapshot();
    });

    test('should match snapshot, absence status', () => {
        const wrapper = renderWithIntlAndTheme(
            <UserStatus
                {...baseProps}
                status={General.ABSENCE}
            />,
        );

        expect(wrapper.toJSON()).toMatchSnapshot();
    });

    test('should render absence SVG with absence testID', () => {
        renderWithIntlAndTheme(
            <UserStatus
                {...baseProps}
                status={General.ABSENCE}
            />,
        );

        const indicator = screen.getByTestId(`user_status.indicator.${General.ABSENCE}`);
        expect(indicator).toBeOnTheScreen();
        expect(indicator.props.fill).toBe('none');
    });

    test('should render offline indicator with offline testID by default', () => {
        renderWithIntlAndTheme(
            <UserStatus {...baseProps}/>,
        );

        const indicator = screen.getByTestId(`user_status.indicator.${General.OFFLINE}`);
        expect(indicator).toBeOnTheScreen();
    });

    test('should render online absence indicator when absent and online', () => {
        renderWithIntlAndTheme(
            <UserStatus
                {...baseProps}
                status={General.ONLINE}
                isAbsent={true}
            />,
        );

        const indicator = screen.getByTestId('user_status.indicator.absence_online');
        expect(indicator).toBeOnTheScreen();
    });

    test('should render dnd absence indicator when absent and dnd', () => {
        renderWithIntlAndTheme(
            <UserStatus
                {...baseProps}
                status={General.DND}
                isAbsent={true}
            />,
        );

        const indicator = screen.getByTestId('user_status.indicator.absence_dnd');
        expect(indicator).toBeOnTheScreen();
    });

    test('should render plain absence indicator when absent and away', () => {
        renderWithIntlAndTheme(
            <UserStatus
                {...baseProps}
                status={General.AWAY}
                isAbsent={true}
            />,
        );

        const indicator = screen.getByTestId('user_status.indicator.absence');
        expect(indicator).toBeOnTheScreen();
    });

    test('should render plain absence indicator when absent and offline', () => {
        renderWithIntlAndTheme(
            <UserStatus
                {...baseProps}
                status={General.OFFLINE}
                isAbsent={true}
            />,
        );

        const indicator = screen.getByTestId('user_status.indicator.absence');
        expect(indicator).toBeOnTheScreen();
    });

    test('should not render absence variants when not absent', () => {
        renderWithIntlAndTheme(
            <UserStatus
                {...baseProps}
                status={General.ONLINE}
                isAbsent={false}
            />,
        );

        expect(screen.queryByTestId('user_status.indicator.absence_online')).toBeNull();
        expect(screen.getByTestId(`user_status.indicator.${General.ONLINE}`)).toBeOnTheScreen();
    });
});
