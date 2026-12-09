import React from 'react';
import Svg, { Circle, Path, Rect } from 'react-native-svg';

/**
 * Line icons for each sport, drawn here (24 x 24, stroked in one color) so they match each other
 * and need no icon package. Unknown sports get a plain ball.
 */
export const SportIcon: React.FC<{ sport: string; size?: number; color: string }> = ({ sport, size = 24, color }) => {
  const s = { stroke: color, strokeWidth: 1.8, fill: 'none', strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
  let body: React.ReactNode;
  switch (sport) {
    case 'volleyball':
      body = (
        <>
          <Circle cx={12} cy={12} r={9.5} {...s} />
          <Path d="M12 12Q11 6 15 2.8M12 12Q17.5 14 21.3 11M12 12Q8 15.5 8 21" {...s} />
        </>
      );
      break;
    case 'soccer':
      body = (
        <>
          <Circle cx={12} cy={12} r={9.5} {...s} />
          <Path d="M12 8.2L15.4 10.7L14.1 14.7H9.9L8.6 10.7Z" {...s} />
          <Path d="M12 8.2V2.6M15.4 10.7L20.8 9M14.1 14.7L17.4 19.4M9.9 14.7L6.6 19.4M8.6 10.7L3.2 9" {...s} />
        </>
      );
      break;
    case 'basketball':
      body = (
        <>
          <Circle cx={12} cy={12} r={9.5} {...s} />
          <Path d="M12 2.5V21.5M2.5 12H21.5M5.5 5Q10 12 5.5 19M18.5 5Q14 12 18.5 19" {...s} />
        </>
      );
      break;
    case 'pickleball':
      body = (
        <>
          <Rect x={3} y={3} width={11} height={13} rx={5} {...s} transform="rotate(-35 8.5 9.5)" />
          <Path d="M11.5 15.5L16 21" {...s} />
          <Circle cx={18.5} cy={6} r={3} {...s} />
        </>
      );
      break;
    case 'softball':
      body = (
        <>
          <Circle cx={12} cy={12} r={9.5} {...s} />
          <Path d="M6.5 4.3Q10 12 6.5 19.7M17.5 4.3Q14 12 17.5 19.7" {...s} />
          <Path d="M6.5 4.3Q10 12 6.5 19.7M17.5 4.3Q14 12 17.5 19.7" {...s} strokeWidth={4.2} strokeDasharray="0.6 3" />
        </>
      );
      break;
    default:
      body = <Circle cx={12} cy={12} r={9.5} {...s} />;
  }
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      {body}
    </Svg>
  );
};
