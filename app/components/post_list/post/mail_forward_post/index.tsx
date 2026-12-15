// Copyright (c) 2015-present Mattermost, Inc. All Rights Reserved.
// See LICENSE.txt for license information.

import {withDatabase, withObservables} from '@nozbe/watermelondb/react';

import {observeConfigBooleanValue} from '@queries/servers/system';
import {observeCurrentUser, observeUser} from '@queries/servers/user';

import MailForwardPost from './mail_forward_post';

import type {WithDatabaseArgs} from '@typings/database/database';
import type PostModel from '@typings/database/models/servers/post';

const enhance = withObservables(['post'], ({database, post}: WithDatabaseArgs & {post: PostModel}) => ({
    author: observeUser(database, post.userId),
    currentUser: observeCurrentUser(database),
    mailAlertsEnabled: observeConfigBooleanValue(database, 'FeatureFlagMailAlertsEnabled', true),
}));

export default withDatabase(enhance(MailForwardPost));
