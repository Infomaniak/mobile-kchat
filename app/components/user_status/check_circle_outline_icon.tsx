// Copyright (c) 2015-present Mattermost, Inc. All Rights Reserved.
// See LICENSE.txt for license information.

import React from 'react';
import {Path, Svg} from 'react-native-svg';

type Props = {
    color: string;
    size: number;
    testID?: string;
};

// Outline check matching the geometry of the absence status icons (full bleed,
// thin ring) so the status sheet options all render at the same visual size.
const CheckCircleOutlineIcon = ({color, size, testID}: Props) => {
    return (
        <Svg
            width={size}
            height={size}
            viewBox='0 0 16 16'
            fill='none'
            testID={testID}
        >
            <Path
                d='M8 0a8 8 0 1 0 0 16A8 8 0 0 0 8 0Zm0 1a7 7 0 1 1 0 14A7 7 0 0 1 8 1Z'
                fillRule='evenodd'
                clipRule='evenodd'
                fill={color}
            />
            <Path
                d='M4.9 8.4l2.2 2.1 4-4.6'
                stroke={color}
                strokeWidth={1.4}
                strokeLinecap='round'
                strokeLinejoin='round'
            />
        </Svg>
    );
};

export default CheckCircleOutlineIcon;
