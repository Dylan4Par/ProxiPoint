import React from 'react';
import { Image } from 'react-native';
import { APP_NAME } from '../../lib/brand';

/** The logo on its navy square (assets/brand/logo.png): works on any background. */
const LOGO_TILE = require('../../../assets/brand/logo.png');
/** The logo alone (assets/brand/logo-transparent.png): only for dark backgrounds, since "Sub" is white. */
const LOGO_TRANSPARENT = require('../../../assets/brand/logo-transparent.png');

/**
 * The app's logo at `size` points: the full mark with its name.
 * 'tile' (default) is the navy square with app-icon corners, for light screens.
 * 'transparent' has no square, for dark screens.
 */
export const AppLogo: React.FC<{ size: number; variant?: 'tile' | 'transparent' }> = ({ size, variant = 'tile' }) => (
  <Image
    source={variant === 'tile' ? LOGO_TILE : LOGO_TRANSPARENT}
    style={{ width: size, height: size, borderRadius: variant === 'tile' ? size * 0.22 : 0 }}
    accessibilityRole="image"
    accessibilityLabel={`${APP_NAME} logo`}
  />
);
