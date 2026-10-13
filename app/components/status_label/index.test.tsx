// Copyright (c) 2015-present Mattermost, Inc. All Rights Reserved.
// See LICENSE.txt for license information.

import React from 'react';

import {General} from '@constants';
import {renderWithIntl, screen} from '@test/intl-test-helper';

import StatusLabel from './';

describe('StatusLabel', () => {
    test('should show the Out Of Office label for scheduled absence', () => {
        renderWithIntl(
            <StatusLabel status={General.ABSENCE}/>,
        );

        const label = screen.getByTestId(`user_status.label.${General.ABSENCE}`);
        expect(label).toBeOnTheScreen();
        expect(label.props.children).toBe('Out Of Office');
    });

    test('should keep reusing the Out Of Office label for manual out of office status', () => {
        renderWithIntl(
            <StatusLabel status={General.OUT_OF_OFFICE}/>,
        );

        const label = screen.getByTestId(`user_status.label.${General.OUT_OF_OFFICE}`);
        expect(label.props.children).toBe('Out Of Office');
    });

    test('should show the Away label for away status', () => {
        renderWithIntl(
            <StatusLabel status={General.AWAY}/>,
        );

        const label = screen.getByTestId(`user_status.label.${General.AWAY}`);
        expect(label.props.children).toBe('Away');
    });

    test('should default to the Offline label', () => {
        renderWithIntl(
            <StatusLabel/>,
        );

        const label = screen.getByTestId(`user_status.label.${General.OFFLINE}`);
        expect(label.props.children).toBe('Offline');
    });
});
