// Copyright (c) 2015-present Mattermost, Inc. All Rights Reserved.
// See LICENSE.txt for license information.

import React from 'react';
import {Path, Svg} from 'react-native-svg';

type Props = {
    color: string;
    size: number;
    testID?: string;
};

const StatusDndAbsenceIcon = ({color, size, testID}: Props) => {
    return (
        <Svg
            width={size}
            height={size}
            viewBox='0 0 16 16'
            fill='none'
            testID={testID}
        >
            <Path
                fillRule='evenodd'
                clipRule='evenodd'
                d='M8.001 0a8.002 8.002 0 0 1 5.657 13.657A8.001 8.001 0 0 1 2.344 2.343 8 8 0 0 1 8 0m0 1A7 7 0 0 0 1 8a7.001 7.001 0 1 0 7.001-7m3.5 6.501a.5.5 0 0 1 0 1H4.5a.5.5 0 0 1 0-1z'
                fill={color}
            />
        </Svg>
    );
};

export default StatusDndAbsenceIcon;
