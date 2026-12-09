import React from 'react';
import { Image, type ImageSourcePropType } from 'react-native';
import Svg, { Circle, Ellipse, Path, Rect } from 'react-native-svg';

/** Activities shown as pictures (assets/sports, 192 px, see-through background) rather than drawn. */
const PICTURES: Record<string, ImageSourcePropType> = {
  darts: require('../../../assets/sports/darts.png'),
  cornhole: require('../../../assets/sports/cornhole.png'),
  chess: require('../../../assets/sports/chess.png'),
  'tabletop-rpg': require('../../../assets/sports/tabletop-rpg.png'),
  'board-games': require('../../../assets/sports/board-games.png'),
  poker: require('../../../assets/sports/poker.png'),
  'disc-golf': require('../../../assets/sports/disc-golf.png'),
  running: require('../../../assets/sports/running.png'),
  curling: require('../../../assets/sports/curling.png'),
};

/** True when this sport has a picture (so the one-color SportIcon can show it instead of a blank ball). */
export function hasSportPicture(sport: string): boolean {
  return sport in PICTURES;
}

/**
 * Full-color sport icons for the sport strip: drawn ones (24 x 24 SVG) and pictures. `cut` is the color
 * behind the icon (it trims the soccer ball's edge patches). Unknown sports get a plain grey ball.
 * Generated from one definition; the one-color SportIcon is used on cards.
 */
export const SportBall: React.FC<{ sport: string; size?: number; cut: string }> = ({ sport, size = 24, cut }) => {
  const picture = PICTURES[sport];
  if (picture) return <Image source={picture} style={{ width: size, height: size }} resizeMode="contain" />;
  let body: React.ReactNode;
  switch (sport) {
    case 'volleyball':
    case 'sand-volleyball':
      body = (
        <>
          <Circle cx={12} cy={12} r={10.5} fill="#F8FAFC" />
          <Path d="M12.0 12.0 L11.9 11.3 L11.9 10.6 L12.0 9.9 L12.2 9.3 L12.5 8.7 L12.9 8.1 L13.3 7.6 L13.9 7.0 L14.5 6.5 L15.3 6.1 L16.1 5.7 L17.0 5.3 L18.0 4.9 L18.7 4.7 M8.6 12.6 L8.5 11.5 L8.5 10.3 L8.7 9.2 L9.0 8.1 L9.5 7.0 L10.1 6.1 L10.9 5.2 L11.7 4.4 L12.6 3.7 L13.6 3.1 L14.6 2.6 M12.0 12.0 L12.7 12.3 L13.3 12.6 L13.8 13.1 L14.2 13.5 L14.6 14.1 L14.9 14.7 L15.2 15.4 L15.4 16.1 L15.5 16.9 L15.5 17.8 L15.4 18.7 L15.3 19.7 L15.2 20.8 L15.0 21.4 M13.2 8.8 L14.2 9.3 L15.2 9.8 L16.1 10.5 L16.9 11.4 L17.5 12.3 L18.1 13.3 L18.5 14.4 L18.7 15.5 L18.9 16.6 L18.9 17.8 L18.8 19.0 M12.0 12.0 L11.4 12.4 L10.8 12.8 L10.2 13.0 L9.5 13.2 L8.9 13.2 L8.2 13.2 L7.5 13.1 L6.8 12.9 L6.0 12.5 L5.3 12.1 L4.5 11.6 L3.7 11.0 L2.8 10.4 L2.3 9.9 M14.2 14.6 L13.3 15.3 L12.3 15.8 L11.2 16.3 L10.1 16.5 L8.9 16.6 L7.8 16.6 L6.7 16.4 L5.6 16.1 L4.6 15.6 L3.5 15.1 L2.5 14.4" stroke="#64748B" strokeWidth={1.1} fill="none" strokeLinecap="butt" strokeLinejoin="round" />
          <Path d="M12 1.5A10.5 10.5 0 1 1 12 22.5A10.5 10.5 0 1 1 12 1.5ZM11.11 1.87A9.61 9.61 0 1 0 11.11 21.08A9.61 9.61 0 1 0 11.11 1.87Z" fill="#000000" fillOpacity={0.14} fillRule="evenodd" /><Circle cx={12} cy={12} r={10.1} fill="none" stroke="#94A3B8" strokeWidth={0.8} />
        </>
      );
      break;
    case 'pickleball':
      body = (
        <>
          <Path d="M11.6 13.4L16.6 19.2" stroke="#64748B" strokeWidth={3.6} fill="none" strokeLinecap="round" />
          <Rect x={2.6} y={2.2} width={11.6} height={13} rx={5.6} fill="#22C55E" stroke="#15803D" strokeWidth={0.9} transform="rotate(-40 8.4 8.7)" />
          <Ellipse cx={6.4} cy={5.6} rx={2.4} ry={1.3} fill="#FFFFFF" fillOpacity={0.4} transform="rotate(-35 6.4 5.6)" />
          <Circle cx={18.8} cy={5.4} r={3.6} fill="#FACC15" />
          <Circle cx={17.7} cy={4.6} r={0.6} fill="#A16207" /><Circle cx={19.9} cy={4.8} r={0.6} fill="#A16207" /><Circle cx={18.8} cy={6.6} r={0.6} fill="#A16207" />
          <Path d="M18.8 1.8000000000000003A3.6 3.6 0 1 1 18.8 9.0A3.6 3.6 0 1 1 18.8 1.8000000000000003ZM18.49 1.93A3.29 3.29 0 1 0 18.49 8.51A3.29 3.29 0 1 0 18.49 1.93Z" fill="#000000" fillOpacity={0.15} fillRule="evenodd" />
        </>
      );
      break;
    case 'soccer':
      body = (
        <>
          <Circle cx={12} cy={12} r={10.5} fill="#F8FAFC" />
          <Path d="M12 8.2L15.5 10.7L14.2 14.8H9.8L8.5 10.7Z" fill="#1E293B" />
          <Path d="M12 8.2V4.6M15.5 10.7L19 9.6M14.2 14.8L16.4 17.8M9.8 14.8L7.6 17.8M8.5 10.7L5 9.6" stroke="#64748B" strokeWidth={0.9} fill="none" />
          <Path d="M9.4 1.2L14.6 1.2L15.2 4.4L12 5.6L8.8 4.4Z" fill="#1E293B" />
          <Path d="M23.6 8L22.4 13.8L19.4 12.6L18.6 9L21.4 6.6Z" fill="#1E293B" />
          <Path d="M18.4 22.8L13.6 23.4L14.4 20.2L17.4 18.4L19.8 20.2Z" fill="#1E293B" />
          <Path d="M5.6 22.8L4.2 20.2L6.6 18.4L9.6 20.2L10.4 23.4Z" fill="#1E293B" />
          <Path d="M0.4 8L2.6 6.6L5.4 9L4.6 12.6L1.6 13.8Z" fill="#1E293B" />
          <Circle cx={12} cy={12} r={11.6} fill="none" stroke={cut} strokeWidth={2.2} />
          <Path d="M12 1.5A10.5 10.5 0 1 1 12 22.5A10.5 10.5 0 1 1 12 1.5ZM11.11 1.87A9.61 9.61 0 1 0 11.11 21.08A9.61 9.61 0 1 0 11.11 1.87Z" fill="#000000" fillOpacity={0.14} fillRule="evenodd" /><Circle cx={12} cy={12} r={10.1} fill="none" stroke="#94A3B8" strokeWidth={0.8} />
        </>
      );
      break;
    case 'basketball':
      body = (
        <>
          <Circle cx={12} cy={12} r={10.5} fill="#F97316" />
          <Path d="M12 1.5V22.5M1.5 12H22.5M5 4.2C9.2 8.2 9.2 15.8 5 19.8M19 4.2C14.8 8.2 14.8 15.8 19 19.8" stroke="#431407" strokeWidth={1.1} fill="none" />
          <Path d="M12 1.5A10.5 10.5 0 1 1 12 22.5A10.5 10.5 0 1 1 12 1.5ZM11.11 1.87A9.61 9.61 0 1 0 11.11 21.08A9.61 9.61 0 1 0 11.11 1.87Z" fill="#000000" fillOpacity={0.18} fillRule="evenodd" /><Ellipse cx={7.6} cy={6.4} rx={2.6} ry={1.5} fill="#FFFFFF" fillOpacity={0.45} transform="rotate(-35 7.6 6.4)" />
        </>
      );
      break;
    case 'softball':
      body = (
        <>
          <Circle cx={12} cy={12} r={10.5} fill="#FDE047" />
          <Path d="M6.2 3.2C9.6 8.4 9.6 15.6 6.2 20.8M17.8 3.2C14.4 8.4 14.4 15.6 17.8 20.8" stroke="#DC2626" strokeWidth={0.9} fill="none" />
          <Path d="M6.2 3.2C9.6 8.4 9.6 15.6 6.2 20.8M17.8 3.2C14.4 8.4 14.4 15.6 17.8 20.8" stroke="#DC2626" strokeWidth={3} strokeDasharray="0.7 2.3" fill="none" />
          <Path d="M12 1.5A10.5 10.5 0 1 1 12 22.5A10.5 10.5 0 1 1 12 1.5ZM11.11 1.87A9.61 9.61 0 1 0 11.11 21.08A9.61 9.61 0 1 0 11.11 1.87Z" fill="#000000" fillOpacity={0.15} fillRule="evenodd" /><Ellipse cx={11.8} cy={5.2} rx={2.2} ry={1.2} fill="#FFFFFF" fillOpacity={0.45} transform="rotate(-35 11.8 5.2)" />
        </>
      );
      break;
    case 'kickball':
      body = (
        <>
          <Circle cx={12} cy={12} r={10.5} fill="#EF4444" />
          <Path d="M2.6 9.2C8.6 11.6 15.4 11.6 21.4 9.2M2.6 14.8C8.6 12.4 15.4 12.4 21.4 14.8" stroke="#991B1B" strokeWidth={1} fill="none" strokeOpacity={0.7} />
          <Path d="M12 1.5A10.5 10.5 0 1 1 12 22.5A10.5 10.5 0 1 1 12 1.5ZM11.11 1.87A9.61 9.61 0 1 0 11.11 21.08A9.61 9.61 0 1 0 11.11 1.87Z" fill="#000000" fillOpacity={0.18} fillRule="evenodd" /><Ellipse cx={7.6} cy={6.4} rx={2.6} ry={1.5} fill="#FFFFFF" fillOpacity={0.45} transform="rotate(-35 7.6 6.4)" />
        </>
      );
      break;
    case 'flag-football':
      body = (
        <>
          <Ellipse cx={12} cy={12} rx={10.8} ry={6.6} fill="#92400E" transform="rotate(-40 12 12)" />
          <Path d="M3.9 14.6L6.6 17.6M17.4 6.4L20.1 9.4" stroke="#FFFFFF" strokeWidth={1.2} fill="none" strokeLinecap="round" />
          <Path d="M8.4 15.6L15.6 8.4" stroke="#FFFFFF" strokeWidth={1.2} fill="none" strokeLinecap="round" />
          <Path d="M10 12.6L11.4 14M11.4 11.2L12.8 12.6M12.8 9.8L14.2 11.2" stroke="#FFFFFF" strokeWidth={1.1} fill="none" strokeLinecap="round" />
          <Ellipse cx={9.2} cy={9.0} rx={3.2} ry={1.2} fill="#FFFFFF" fillOpacity={0.3} transform="rotate(-35 9.2 9.0)" />
        </>
      );
      break;
    case 'hockey':
      body = (
        <>
          <Path d="M9.4 15.6L8.8 16.8C8.2 18.1 7.2 18.8 5.8 18.8H2.4" stroke="#64748B" strokeWidth={3.8} fill="none" strokeLinecap="round" strokeLinejoin="round" />
          <Path d="M15.6 2.4L9.4 15.6" stroke="#D97706" strokeWidth={2.8} fill="none" strokeLinecap="round" />
          <Path d="M9.4 15.6L8.8 16.8C8.2 18.1 7.2 18.8 5.8 18.8H2.4" stroke="#E2E8F0" strokeWidth={2.8} fill="none" strokeLinecap="round" strokeLinejoin="round" />
          <Ellipse cx={17.4} cy={20.2} rx={4.8} ry={2.2} fill="#020617" stroke="#64748B" strokeWidth={0.7} />
          <Ellipse cx={17.4} cy={19.2} rx={4.8} ry={2.2} fill="#334155" stroke="#64748B" strokeWidth={0.7} />
        </>
      );
      break;
    case 'ultimate':
      body = (
        <>
          <Ellipse cx={12} cy={13.9} rx={10.6} ry={5.4} fill="#1D4ED8" />
          <Ellipse cx={12} cy={13} rx={10.6} ry={5.4} fill="#3B82F6" />
          <Ellipse cx={12} cy={12.4} rx={6.4} ry={2.8} fill="none" stroke="#BFDBFE" strokeWidth={1.3} />
          <Ellipse cx={8.0} cy={10.6} rx={2.4} ry={0.9} fill="#FFFFFF" fillOpacity={0.5} transform="rotate(-35 8.0 10.6)" />
        </>
      );
      break;
    case 'dodgeball':
      body = (
        <>
          <Path d="M1.8 8H5.4M1 12H4.6M1.8 16H5.4" stroke="#94A3B8" strokeWidth={2.1} fill="none" strokeLinecap="round" />
          <Circle cx={14.6} cy={12} r={7.8} fill="#A855F7" />
          <Path d="M14.6 4.2A7.8 7.8 0 1 1 14.6 19.8A7.8 7.8 0 1 1 14.6 4.2ZM13.94 4.47A7.14 7.14 0 1 0 13.94 18.75A7.14 7.14 0 1 0 13.94 4.47Z" fill="#000000" fillOpacity={0.18} fillRule="evenodd" /><Ellipse cx={11.6} cy={8.4} rx={2.0} ry={1.2} fill="#FFFFFF" fillOpacity={0.45} transform="rotate(-35 11.6 8.4)" />
        </>
      );
      break;
    default:
      body = <Circle cx={12} cy={12} r={10.5} fill="#94A3B8" />;
  }
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      {body}
    </Svg>
  );
};
