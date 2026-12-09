import React from 'react';
import Svg, { Circle, Ellipse, Path, Rect } from 'react-native-svg';
import { SportBall, hasSportPicture } from './SportBall';

/**
 * Solid sport glyphs (24 x 24), drawn for SubLink: a filled shape in `color`, with seams, holes and
 * panels cut out in `cut` (the color of whatever is behind the icon, so they read as gaps).
 * Activities without a glyph but with a picture (darts, chess, ...) show the picture; others get a
 * plain ball.
 */
export const SportIcon: React.FC<{ sport: string; size?: number; color: string; cut: string }> = ({
  sport,
  size = 24,
  color,
  cut,
}) => {
  let body: React.ReactNode;
  switch (sport) {
    case 'volleyball':
    case 'sand-volleyball':
      body = (
        <>
          <Circle cx={12} cy={12} r={10.5} fill={color} />
          <Path d="M12.0 12.0 L11.9 11.3 L11.9 10.6 L12.0 9.9 L12.2 9.3 L12.5 8.7 L12.9 8.1 L13.3 7.6 L13.9 7.0 L14.5 6.5 L15.3 6.1 L16.1 5.7 L17.0 5.3 L18.0 4.9 L19.1 4.6 L19.6 4.4 M8.6 12.6 L8.5 11.5 L8.5 10.3 L8.7 9.2 L9.0 8.1 L9.5 7.0 L10.1 6.1 L10.9 5.2 L11.7 4.4 L12.6 3.7 L13.6 3.1 L14.6 2.6 L15.7 2.1 L16.0 2.0 M12.0 12.0 L12.7 12.3 L13.3 12.6 L13.8 13.1 L14.2 13.5 L14.6 14.1 L14.9 14.7 L15.2 15.4 L15.4 16.1 L15.5 16.9 L15.5 17.8 L15.4 18.7 L15.3 19.7 L15.2 20.8 L14.9 21.9 L14.8 22.3 M13.2 8.8 L14.2 9.3 L15.2 9.8 L16.1 10.5 L16.9 11.4 L17.5 12.3 L18.1 13.3 L18.5 14.4 L18.7 15.5 L18.9 16.6 L18.9 17.8 L18.8 19.0 L18.7 20.2 L18.7 20.4 M12.0 12.0 L11.4 12.4 L10.8 12.8 L10.2 13.0 L9.5 13.2 L8.9 13.2 L8.2 13.2 L7.5 13.1 L6.8 12.9 L6.0 12.5 L5.3 12.1 L4.5 11.6 L3.7 11.0 L2.8 10.4 L2.0 9.6 L1.7 9.2 M14.2 14.6 L13.3 15.3 L12.3 15.8 L11.2 16.3 L10.1 16.5 L8.9 16.6 L7.8 16.6 L6.7 16.4 L5.6 16.1 L4.6 15.6 L3.5 15.1 L2.5 14.4 L1.6 13.7 L1.4 13.6" stroke={cut} strokeWidth={1.4} fill="none" strokeLinecap="round" strokeLinejoin="round" />
        </>
      );
      break;
    case 'pickleball':
      body = (
        <>
          <Rect x={2.6} y={2.2} width={11.6} height={13} rx={5.6} fill={color} transform="rotate(-40 8.4 8.7)" />
          <Path d="M11.6 13.4L17.2 19.8" stroke={color} strokeWidth={3.6} fill="none" strokeLinecap="round" />
          <Circle cx={18.8} cy={5.4} r={3.4} fill={color} />
          <Circle cx={17.7} cy={4.6} r={0.6} fill={cut} /><Circle cx={19.9} cy={4.8} r={0.6} fill={cut} /><Circle cx={18.8} cy={6.6} r={0.6} fill={cut} />
        </>
      );
      break;
    case 'soccer':
      body = (
        <>
          <Circle cx={12} cy={12} r={10.5} fill={color} />
          <Path d="M12 8.2L15.5 10.7L14.2 14.8H9.8L8.5 10.7Z" fill={cut} />
          <Path d="M12 8.2V4.6M15.5 10.7L19 9.6M14.2 14.8L16.4 17.8M9.8 14.8L7.6 17.8M8.5 10.7L5 9.6" stroke={cut} strokeWidth={1.3} fill="none" />
          <Path d="M9.4 1.2L14.6 1.2L15.2 4.4L12 5.6L8.8 4.4Z" fill={cut} />
          <Path d="M23.6 8L22.4 13.8L19.4 12.6L18.6 9L21.4 6.6Z" fill={cut} />
          <Path d="M18.4 22.8L13.6 23.4L14.4 20.2L17.4 18.4L19.8 20.2Z" fill={cut} />
          <Path d="M5.6 22.8L4.2 20.2L6.6 18.4L9.6 20.2L10.4 23.4Z" fill={cut} />
          <Path d="M0.4 8L2.6 6.6L5.4 9L4.6 12.6L1.6 13.8Z" fill={cut} />
          <Circle cx={12} cy={12} r={10} fill="none" stroke={color} strokeWidth={1.8} />
        </>
      );
      break;
    case 'basketball':
      body = (
        <>
          <Circle cx={12} cy={12} r={10.5} fill={color} />
          <Path d="M12 1.5V22.5M1.5 12H22.5M5 4.2C9.2 8.2 9.2 15.8 5 19.8M19 4.2C14.8 8.2 14.8 15.8 19 19.8" stroke={cut} strokeWidth={1.6} fill="none" />
        </>
      );
      break;
    case 'softball':
      body = (
        <>
          <Circle cx={12} cy={12} r={10.5} fill={color} />
          <Path d="M6.2 3.2C9.6 8.4 9.6 15.6 6.2 20.8M17.8 3.2C14.4 8.4 14.4 15.6 17.8 20.8" stroke={cut} strokeWidth={1.4} fill="none" />
          <Path d="M6.2 3.2C9.6 8.4 9.6 15.6 6.2 20.8M17.8 3.2C14.4 8.4 14.4 15.6 17.8 20.8" stroke={cut} strokeWidth={4} strokeDasharray="0.9 2.3" fill="none" />
        </>
      );
      break;
    case 'kickball':
      body = (
        <>
          <Circle cx={12.6} cy={3.4} r={2.3} fill={color} />
          <Path d="M12.2 6.4L10.6 12.4" stroke={color} strokeWidth={2.8} fill="none" strokeLinecap="round" />
          <Path d="M7.4 9.4L11.8 7.6L15.6 9.8" stroke={color} strokeWidth={2.2} fill="none" strokeLinecap="round" strokeLinejoin="round" />
          <Path d="M10.6 12.4L8.6 16.8L9.6 21.6M10.6 12.4L14.8 15L17.2 14.2" stroke={color} strokeWidth={2.5} fill="none" strokeLinecap="round" strokeLinejoin="round" />
          <Circle cx={19.4} cy={18.4} r={2.9} fill={color} />
        </>
      );
      break;
    case 'flag-football':
      body = (
        <>
          <Ellipse cx={12} cy={12} rx={10.8} ry={6.6} fill={color} transform="rotate(-40 12 12)" />
          <Path d="M8.4 15.6L15.6 8.4" stroke={cut} strokeWidth={1.5} fill="none" strokeLinecap="round" />
          <Path d="M10 12.6L11.4 14M11.4 11.2L12.8 12.6M12.8 9.8L14.2 11.2" stroke={cut} strokeWidth={1.4} fill="none" strokeLinecap="round" />
        </>
      );
      break;
    case 'hockey':
      body = (
        <>
          <Path d="M15.6 2.4L8.8 16.8C8.2 18.1 7.2 18.8 5.8 18.8H2.4" stroke={color} strokeWidth={2.8} fill="none" strokeLinecap="round" strokeLinejoin="round" />
          <Ellipse cx={17.4} cy={19.4} rx={4.8} ry={2.3} fill={color} />
        </>
      );
      break;
    case 'ultimate':
      body = (
        <>
          <Ellipse cx={12} cy={13} rx={10.6} ry={5.6} fill={color} />
          <Ellipse cx={12} cy={12.1} rx={6.4} ry={2.8} fill="none" stroke={cut} strokeWidth={1.4} />
        </>
      );
      break;
    case 'dodgeball':
      body = (
        <>
          <Circle cx={14.6} cy={12} r={7.8} fill={color} />
          <Path d="M1.8 8H5.4M1 12H4.6M1.8 16H5.4" stroke={color} strokeWidth={2.1} fill="none" strokeLinecap="round" />
          <Path d="M11 8.2C12 7.2 13.4 6.6 14.8 6.6" stroke={cut} strokeWidth={1.4} fill="none" strokeLinecap="round" />
        </>
      );
      break;
    case 'cornhole':
      body = (
        <>
          <Path d="M7.4 2.4H16.6L20.6 21.6H3.4Z" fill={color} strokeLinejoin="round" />
          <Circle cx={12} cy={7.4} r={2.3} fill={cut} />
          <Rect x={8.8} y={13.6} width={6.4} height={4.8} rx={1.2} fill={cut} />
        </>
      );
      break;
    default:
      if (hasSportPicture(sport)) return <SportBall sport={sport} size={size} cut={cut} />;
      body = <Circle cx={12} cy={12} r={10.5} fill={color} />;
  }
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      {body}
    </Svg>
  );
};
