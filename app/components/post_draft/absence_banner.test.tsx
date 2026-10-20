// Copyright (c) 2015-present Mattermost, Inc. All Rights Reserved.
// See LICENSE.txt for license information.

import React from 'react';

import {renderWithIntl} from '@test/intl-test-helper';
import TestHelper from '@test/test_helper';

import AbsenceBanner from './absence_banner';

describe('components/post_draft/absence_banner/AbsenceBanner', () => {
    const HOUR = 60 * 60 * 1000;
    const DAY = 24 * HOUR;

    const formatUpcomingDate = (timestamp: number) => {
        return new Intl.DateTimeFormat('en', {day: 'numeric', month: 'long'}).format(new Date(timestamp));
    };

    const formatOngoingDate = (timestamp: number) => {
        return new Intl.DateTimeFormat('en', {weekday: 'long', day: 'numeric', month: 'long'}).format(new Date(timestamp));
    };

    it('should render an ongoing absence with the name and return date', () => {
        const now = Date.now();
        const user = TestHelper.fakeUserModel({
            username: 'absent-user',
            scheduledAbsence: {start: now - DAY, end: now + (3 * DAY)},
        });

        const {getByText, queryByTestId} = renderWithIntl(<AbsenceBanner teammate={user}/>);

        expect(queryByTestId('post_draft.absence_banner')).not.toBeNull();
        expect(getByText('absent-user:')).toBeTruthy();
        expect(getByText('currently out of office')).toBeTruthy();
        expect(getByText(formatOngoingDate(now + (3 * DAY)))).toBeTruthy();
    });

    it('should render an upcoming absence with the name and start and end dates', () => {
        const now = Date.now();
        const start = now + DAY;
        const end = now + (4 * DAY);
        const user = TestHelper.fakeUserModel({
            username: 'future-user',
            scheduledAbsence: {start, end},
        });

        const {getByText, queryByTestId} = renderWithIntl(<AbsenceBanner teammate={user}/>);

        expect(queryByTestId('post_draft.absence_banner')).not.toBeNull();
        expect(getByText('future-user:')).toBeTruthy();
        expect(getByText('scheduled absence')).toBeTruthy();
        expect(getByText(formatUpcomingDate(start))).toBeTruthy();
        expect(getByText(formatUpcomingDate(end))).toBeTruthy();
    });

    it('should render nothing when the absence has ended', () => {
        const now = Date.now();
        const user = TestHelper.fakeUserModel({
            scheduledAbsence: {start: now - (3 * DAY), end: now - HOUR},
        });

        const {queryByTestId} = renderWithIntl(<AbsenceBanner teammate={user}/>);

        expect(queryByTestId('post_draft.absence_banner')).toBeNull();
    });

    it('should render nothing when the user has no scheduled absence', () => {
        const user = TestHelper.fakeUserModel({scheduledAbsence: null});

        const {queryByTestId} = renderWithIntl(<AbsenceBanner teammate={user}/>);

        expect(queryByTestId('post_draft.absence_banner')).toBeNull();
    });
});
