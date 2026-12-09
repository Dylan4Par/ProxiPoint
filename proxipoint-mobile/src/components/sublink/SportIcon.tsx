import React from 'react';
import Svg, { Circle, Ellipse, Path, Rect } from 'react-native-svg';

/**
 * Solid sport glyphs (24 x 24), drawn for SubLink: a filled shape in `color`, with seams, holes and
 * panels cut out in `cut` (the color of whatever is behind the icon, so they read as gaps).
 * Unknown sports get a plain ball.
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
          <Path d="M12 12C11.2 7.6 12.6 4.3 15.6 2.2M12 12C16 13.8 19.6 13.6 22.3 11.6M12 12C8.6 14.6 7.2 18.2 7.6 21.8" stroke={cut} strokeWidth={1.8} fill="none" strokeLinecap="round" />
          <Path d="M7.6 3.2C10.4 5.4 11.6 8.4 12 12M2 13.4C5 11.6 8.4 11.4 12 12M18.4 20C15.2 18.8 13.2 15.6 12 12" stroke={cut} strokeWidth={1.1} fill="none" strokeLinecap="round" />
        </>
      );
      break;
    case 'pickleball':
      body = (
        <>
          <Rect x={2.6} y={2.2} width={11.6} height={13} rx={5.6} fill={color} transform="rotate(-40 8.4 8.7)" />
          <Path d="M11.6 13.4L17.2 19.8" stroke={color} strokeWidth={3.6} fill="none" strokeLinecap="round" />
          <Circle cx={18.8} cy={5.4} r={3.4} fill={color} />
          <Circle cx={17.7} cy={4.6} r={0.6} fill={cut} />
          <Circle cx={19.9} cy={4.8} r={0.6} fill={cut} />
          <Circle cx={18.8} cy={6.6} r={0.6} fill={cut} />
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
      body = <Circle cx={12} cy={12} r={10.5} fill={color} />;
  }
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      {body}
    </Svg>
  );
};
