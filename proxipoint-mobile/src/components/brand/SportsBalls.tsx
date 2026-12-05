import React from 'react';
import Svg, { Circle, G, Path, Polygon } from 'react-native-svg';

/**
 * Simple sports balls for the launch animation, drawn in a 100 x 100 box. Flat and bold so they
 * read at a glance while they flash by.
 */

const INK = '#011530'; // the logo's navy, for seams and outlines

const Basketball: React.FC = () => (
  <G>
    <Circle cx={50} cy={50} r={46} fill="#F28C28" stroke={INK} strokeWidth={4} />
    <Path d="M50 4V96M4 50H96" stroke={INK} strokeWidth={3.5} fill="none" />
    <Path d="M20 13Q40 50 20 87M80 13Q60 50 80 87" stroke={INK} strokeWidth={3.5} fill="none" />
  </G>
);

const SoccerBall: React.FC = () => (
  <G>
    <Circle cx={50} cy={50} r={46} fill="#FFFFFF" stroke={INK} strokeWidth={4} />
    <Polygon points="50,33 66,45 60,64 40,64 34,45" fill={INK} />
    <Path
      d="M50 33V14M66 45L84 39M60 64L71 80M40 64L29 80M34 45L16 39"
      stroke={INK}
      strokeWidth={3.5}
      fill="none"
    />
    <Polygon points="50,4 40,12 60,12" fill={INK} />
    <Polygon points="92,36 84,28 88,48" fill={INK} />
    <Polygon points="78,87 66,90 74,78" fill={INK} />
    <Polygon points="22,87 26,78 34,90" fill={INK} />
    <Polygon points="8,36 12,48 16,28" fill={INK} />
  </G>
);

const Volleyball: React.FC = () => (
  <G>
    <Circle cx={50} cy={50} r={46} fill="#FFFFFF" stroke={INK} strokeWidth={4} />
    <Path d="M50 50Q46 22 64 7" stroke={INK} strokeWidth={3.5} fill="none" />
    <Path d="M50 50Q76 60 92 44" stroke={INK} strokeWidth={3.5} fill="none" />
    <Path d="M50 50Q30 66 30 92" stroke={INK} strokeWidth={3.5} fill="none" />
    <Path d="M28 12Q40 34 50 50M8 62Q30 50 50 50M80 86Q66 66 50 50" stroke={INK} strokeWidth={2.5} fill="none" />
  </G>
);

const Softball: React.FC = () => (
  <G>
    <Circle cx={50} cy={50} r={46} fill="#E8F23A" stroke={INK} strokeWidth={4} />
    <Path d="M22 12Q42 50 22 88M78 12Q58 50 78 88" stroke="#D7263D" strokeWidth={3} fill="none" />
    <Path
      d="M22 12Q42 50 22 88M78 12Q58 50 78 88"
      stroke="#D7263D"
      strokeWidth={7}
      strokeDasharray="1.5 6"
      fill="none"
    />
  </G>
);

export const SPORTS_BALLS = [Basketball, SoccerBall, Softball, Volleyball] as const;

/** One ball, `size` points across. `index` picks it from SPORTS_BALLS. */
export const SportsBall: React.FC<{ index: number; size: number }> = ({ index, size }) => {
  const Ball = SPORTS_BALLS[index % SPORTS_BALLS.length];
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100">
      <Ball />
    </Svg>
  );
};
