// Copyright (c) 2015-present Mattermost, Inc. All Rights Reserved.
// See LICENSE.txt for license information.

import React from 'react';
import Svg, {type SvgProps, Path} from 'react-native-svg';

const CertifiedBadgeIcon = (props: SvgProps) => (
    <Svg
        width={16}
        height={16}
        viewBox='0 0 16 17'
        fill='none'
        {...props}
    >
        <Path
            fill='#0098FF'
            fillRule='evenodd'
            clipRule='evenodd'
            d='M10.45 2.538 8 .45 5.55 2.538l-3.207.256-.256 3.208L0 8.45l2.087 2.45.256 3.207 3.208.257L8 16.45l2.45-2.088 3.207-.255.256-3.208L16 8.45l-2.087-2.448-.256-3.208zM7.91 11.03l3.316-4.559a.5.5 0 0 0 .07-.499.482.482 0 0 0-.85-.082l-3.017 4.15-1.975-1.6a.48.48 0 0 0-.681.076.495.495 0 0 0 .076.69l2.368 1.918a.486.486 0 0 0 .692-.092'
        />
    </Svg>
);

export default CertifiedBadgeIcon;
