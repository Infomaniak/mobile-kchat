// Copyright (c) 2015-present Mattermost, Inc. All Rights Reserved.
// See LICENSE.txt for license information.

import {act, fireEvent, waitFor} from '@testing-library/react-native';
import React from 'react';

import {renderWithIntlAndTheme} from '@test/intl-test-helper';
import {tryOpenURL} from '@utils/url';

import MailForwardPost from './mail_forward_post';
import {extractMailForwardData, type MailForwardData} from './parse_mail_forward';

import type PostModel from '@typings/database/models/servers/post';
import type UserModel from '@typings/database/models/servers/user';

jest.mock('@utils/url', () => ({
    tryOpenURL: jest.fn(),
}));

jest.mock('@init/credentials', () => ({
    getServerCredentials: jest.fn().mockResolvedValue({token: 'test-token'}),
}));

const basePayload = {
    rule_url: 'https://mail.example.test/settings/rules/42',
    sender_name: 'Laura Snow',
    sender_email: 'laura@info.com',
    recipient_email: 'me@infomaniak.com',
    subject: 'Deux points de calendrier à coder avec vous',
    open_mail_url: 'https://mail.example.test/mail/box/folder/99',
};

const mailBotUser = {id: 'mailbot-user-id', username: 'mail', isBot: true} as UserModel;
const humanUser = {id: 'human-user-id', username: 'someone', isBot: false} as UserModel;
const currentUser = {id: 'current-user-id', username: 'me', email: 'me@infomaniak.com', isBot: false} as UserModel;

function makePost(payload: unknown, message = ''): PostModel {
    return {
        id: 'post-1',
        type: 'mail_forward',
        userId: 'mailbot-user-id',
        props: {mail_forward: payload},
        message,
    } as unknown as PostModel;
}

const baseProps = (payload: unknown, overrides: {author?: UserModel; mailAlertsEnabled?: boolean; message?: string} = {}) => ({
    post: makePost(payload, overrides.message),
    author: 'author' in overrides ? overrides.author : mailBotUser,
    currentUser,
    mailAlertsEnabled: overrides.mailAlertsEnabled ?? true,
});

const mockAddressInfosResponse = (response: unknown) => {
    const fetchMock = jest.fn().mockResolvedValue(response);

    global.fetch = fetchMock as unknown as typeof global.fetch;

    return fetchMock;
};

const cleanupEndpointMocks = () => {
    delete (global as {fetch?: unknown}).fetch;
};

describe('components/post_list/post/mail_forward_post', () => {
    beforeEach(() => {
        jest.clearAllMocks();
    });

    afterEach(() => {
        cleanupEndpointMocks();
    });

    it('should render header with rule link, sender, subject and button', () => {
        const {getByTestId, getByText} = renderWithIntlAndTheme(<MailForwardPost {...baseProps(basePayload)}/>);

        const header = getByTestId('mail_forward_post.header');
        expect(header.props.children).toEqual(['New mail received from a ', expect.anything()]);

        const ruleLink = getByText('rule');
        expect(ruleLink.props.onPress).toBeDefined();

        expect(getByText('Laura Snow')).toBeTruthy();
        expect(getByText('<laura@info.com>')).toBeTruthy();
        expect(getByTestId('mail_forward_post.avatar_initials').props.children).toBe('LS');

        expect(getByTestId('mail_forward_post.subject').props.children).toBe(basePayload.subject);
        expect(getByTestId('mail_forward_post.open_in_mail.button')).toBeTruthy();
    });

    it('should track open click and open the mail URL', () => {
        const {getByTestId} = renderWithIntlAndTheme(<MailForwardPost {...baseProps(basePayload)}/>);

        fireEvent.press(getByTestId('mail_forward_post.open_in_mail.button'));

        const matomo = require('@managers/matomo');
        expect(matomo.matomo.trackEvent).toHaveBeenCalledWith({category: 'ui', action: 'kchat_mail_alert_open_click'});
        expect(tryOpenURL).toHaveBeenCalledWith(basePayload.open_mail_url);
    });

    it('should show the certified and external badges from the address infos endpoint', async () => {
        const fetchMock = mockAddressInfosResponse({ok: true, json: async () => ({data: {bimi_url: 'https://bimi.test/855', avatar: 'https://avatar.test/1', is_external: true}})});
        const {getByTestId, getByText} = renderWithIntlAndTheme(<MailForwardPost {...baseProps(basePayload)}/>);

        await waitFor(() => expect(getByTestId('mail_forward_post.external_badge')).toBeTruthy());
        expect(getByTestId('mail_forward_post.certified')).toBeTruthy();
        expect(getByText('External')).toBeTruthy();

        const avatar = getByTestId('mail_forward_post.avatar');
        expect(avatar.props.source[0]?.uri).toBe('https://avatar.test/1');
        expect(fetchMock).toHaveBeenCalledTimes(1);
    });

    it('should show the address infos avatar on the card without the certified badge', async () => {
        mockAddressInfosResponse({ok: true, json: async () => ({data: {bimi_url: '', avatar: 'https://avatar.test/1', is_external: false}})});
        const payload = {...basePayload, sender_email: 'avatar@info.com'};
        const {getByTestId, queryByTestId} = renderWithIntlAndTheme(<MailForwardPost {...baseProps(payload)}/>);

        await waitFor(() => expect(getByTestId('mail_forward_post.avatar')).toBeTruthy());
        expect(getByTestId('mail_forward_post.avatar').props.source[0]?.uri).toBe('https://avatar.test/1');
        expect(queryByTestId('mail_forward_post.certified')).toBeNull();
    });

    it('should fall back to initials when the address infos call fails', async () => {
        mockAddressInfosResponse({ok: false, json: async () => ({})});
        const payload = {...basePayload, sender_name: '', sender_email: 'other@unknown-mail.ch'};
        const {getByTestId, queryByTestId} = renderWithIntlAndTheme(<MailForwardPost {...baseProps(payload)}/>);

        await waitFor(() => expect(getByTestId('mail_forward_post.avatar_initials')).toBeTruthy());
        expect(queryByTestId('mail_forward_post.external_badge')).toBeNull();
        expect(queryByTestId('mail_forward_post.certified')).toBeNull();
        expect(queryByTestId('mail_forward_post.avatar')).toBeNull();
        expect(getByTestId('mail_forward_post.avatar_initials').props.children).toBe('OM');
    });

    it('should replace the address infos avatar with initials on load error', async () => {
        mockAddressInfosResponse({ok: true, json: async () => ({data: {bimi_url: '', avatar: 'https://avatar.test/broken', is_external: false}})});
        const payload = {...basePayload, sender_name: '', sender_email: 'error@info.com'};
        const {getByTestId, queryByTestId} = renderWithIntlAndTheme(<MailForwardPost {...baseProps(payload)}/>);

        const avatar = await waitFor(() => {
            const img = getByTestId('mail_forward_post.avatar');
            expect(img).toBeTruthy();
            return img;
        });

        act(() => {
            fireEvent(avatar, 'onError', {nativeEvent: {}});
        });

        expect(queryByTestId('mail_forward_post.avatar')).toBeNull();
        expect(getByTestId('mail_forward_post.avatar_initials').props.children).toBe('ER');
    });

    it('should render a muted no-subject placeholder when the subject is empty', () => {
        const payload = {...basePayload, subject: ''};
        const {getByTestId, getByText} = renderWithIntlAndTheme(<MailForwardPost {...baseProps(payload)}/>);

        expect(getByTestId('mail_forward_post.subject_empty').props.children).toBe('No subject');
        expect(getByText('Laura Snow')).toBeTruthy();
    });

    it('should render the translated unknown sender when sender info is entirely missing', () => {
        const payload = {...basePayload, sender_name: '', sender_email: ''};
        const {getByTestId, getByText, queryByTestId} = renderWithIntlAndTheme(<MailForwardPost {...baseProps(payload)}/>);

        expect(getByText('Unknown')).toBeTruthy();
        expect(queryByTestId('mail_forward_post.avatar')).toBeNull();
        expect(queryByTestId('mail_forward_post.avatar_initials')).toBeNull();
        expect(queryByTestId('mail_forward_post.subject_empty')).toBeNull();
        expect(getByTestId('mail_forward_post.subject').props.children).toBe(basePayload.subject);
        expect(getByTestId('mail_forward_post.open_in_mail.button')).toBeTruthy();
    });

    it('should fall back to the email as name when sender name is missing', () => {
        const payload = {...basePayload, sender_name: ''};
        const {getByText, queryByText, getByTestId} = renderWithIntlAndTheme(<MailForwardPost {...baseProps(payload)}/>);

        expect(getByText('laura@info.com')).toBeTruthy();
        expect(queryByText('<laura@info.com>')).toBeNull();
        expect(getByTestId('mail_forward_post.avatar_initials').props.children).toBe('LA');
    });

    it('should use a generic rule link and never display the rule name', () => {
        const payload = {...basePayload, rule_name: 'Expéditeurs suivis'};
        const {getByText, queryByText} = renderWithIntlAndTheme(<MailForwardPost {...baseProps(payload)}/>);

        expect(getByText('rule')).toBeTruthy();
        expect(queryByText('Expéditeurs suivis')).toBeNull();
    });

    it('should render a card for a payload with only open_mail_url', () => {
        const payload = {open_mail_url: basePayload.open_mail_url};
        const {getByTestId, getByText, queryByTestId} = renderWithIntlAndTheme(<MailForwardPost {...baseProps(payload)}/>);

        expect(getByText('Unknown')).toBeTruthy();
        expect(queryByTestId('mail_forward_post.avatar')).toBeNull();
        expect(getByTestId('mail_forward_post.subject_empty').props.children).toBe('No subject');
        expect(getByTestId('mail_forward_post.open_in_mail.button')).toBeTruthy();
        expect(queryByTestId('mail_forward_post.rule_link')).toBeNull();
    });

    it('should hide unsafe href schemes from the payload', () => {
        const scriptUrl = ['java', 'script:'].join('');
        const payload = {
            ...basePayload,
            rule_url: scriptUrl + 'alert(1)',
            open_mail_url: scriptUrl + 'alert(2)',
        };
        const {getByTestId, getByText, queryByTestId} = renderWithIntlAndTheme(<MailForwardPost {...baseProps(payload)}/>);

        expect(queryByTestId('mail_forward_post.rule_link')).toBeNull();
        expect(queryByTestId('mail_forward_post.open_in_mail.button')).toBeNull();
        expect(getByText('Laura Snow')).toBeTruthy();
        expect(getByTestId('mail_forward_post.subject')).toBeTruthy();
    });

    it('should render the raw message when the author is not the mail bot', () => {
        const {getByText, queryByTestId} = renderWithIntlAndTheme(
            <MailForwardPost {...baseProps(basePayload, {author: humanUser, message: 'Notif brute'})}/>,
        );

        expect(queryByTestId('mail_forward_post')).toBeNull();
        expect(getByText('Notif brute')).toBeTruthy();
    });

    it('should render the raw message when the payload is missing', () => {
        const {getByText} = renderWithIntlAndTheme(
            <MailForwardPost {...baseProps({}, {message: 'Notif brute'})}/>,
        );

        expect(getByText('Notif brute')).toBeTruthy();
    });

    it('should render the raw message when the payload is malformed', () => {
        const {getByText, queryByTestId} = renderWithIntlAndTheme(
            <MailForwardPost {...baseProps('invalid', {message: 'Notif brute'})}/>,
        );

        expect(queryByTestId('mail_forward_post')).toBeNull();
        expect(getByText('Notif brute')).toBeTruthy();
    });

    it('should render the raw message when feature flag is disabled', () => {
        const {getByText, queryByTestId} = renderWithIntlAndTheme(
            <MailForwardPost {...baseProps(basePayload, {mailAlertsEnabled: false, message: 'Notif brute'})}/>,
        );

        expect(queryByTestId('mail_forward_post')).toBeNull();
        expect(getByText('Notif brute')).toBeTruthy();
    });

    it('should extract mail forward data from the post props', () => {
        const data = extractMailForwardData(makePost(basePayload));

        expect(data).toEqual({
            ruleUrl: basePayload.rule_url,
            senderName: basePayload.sender_name,
            senderEmail: basePayload.sender_email,
            recipientEmail: basePayload.recipient_email,
            subject: basePayload.subject,
            openMailUrl: basePayload.open_mail_url,
        });
    });

    it('should return null data when payload is absent or malformed', () => {
        expect(extractMailForwardData(makePost(undefined))).toBeNull();
        expect(extractMailForwardData(makePost('invalid'))).toBeNull();
        expect(extractMailForwardData(makePost([]))).toBeNull();
        expect(extractMailForwardData(makePost({}))).toBeNull();
        expect(extractMailForwardData(makePost({open_mail_url: 42}))).toBeNull();
    });

    it('should reject unsafe url schemes during extraction', () => {
        const data = extractMailForwardData(makePost({
            ...basePayload,
            rule_url: 'data:text/html,<script>alert(1)</script>',
            open_mail_url: 'vbscript:msgbox(1)',
        }));

        expect(data?.ruleUrl).toBe('');
        expect(data?.openMailUrl).toBe('');
        expect(data?.subject).toBe(basePayload.subject);
    });

    it('should type-check the mail forward data shape', () => {
        const data: MailForwardData = {
            ruleUrl: '',
            senderName: '',
            senderEmail: '',
            recipientEmail: '',
            subject: '',
            openMailUrl: '',
        };

        expect(data.recipientEmail).toBe('');
    });
});
