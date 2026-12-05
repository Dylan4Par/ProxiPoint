import React from 'react';
import Svg, { Circle, ClipPath, Defs, Ellipse, G, Path } from 'react-native-svg';

/**
 * The balls that flash through the pin's head in the launch animation, drawn in a 100 x 100
 * box: flat colors with a soft shadow on the lower right, like a sticker icon set.
 * Order here is the order they appear. Edit freely.
 */

/** Golf ball dimples: a staggered grid inside the ball. */
const GOLF_DIMPLES: [number, number][] = [
  [38, 9], [46, 9], [54, 9], [62, 9], [26, 17], [34, 17], [42, 17], [50, 17], [58, 17], [66, 17],
  [74, 17], [14, 25], [22, 25], [30, 25], [38, 25], [46, 25], [54, 25], [62, 25], [70, 25], [78, 25],
  [86, 25], [10, 33], [18, 33], [26, 33], [34, 33], [42, 33], [50, 33], [58, 33], [66, 33], [74, 33],
  [82, 33], [90, 33], [14, 41], [22, 41], [30, 41], [38, 41], [46, 41], [54, 41], [62, 41], [70, 41],
  [78, 41], [86, 41], [10, 49], [18, 49], [26, 49], [34, 49], [42, 49], [50, 49], [58, 49], [66, 49],
  [74, 49], [82, 49], [90, 49], [14, 57], [22, 57], [30, 57], [38, 57], [46, 57], [54, 57], [62, 57],
  [70, 57], [78, 57], [86, 57], [10, 65], [18, 65], [26, 65], [34, 65], [42, 65], [50, 65], [58, 65],
  [66, 65], [74, 65], [82, 65], [90, 65], [14, 73], [22, 73], [30, 73], [38, 73], [46, 73], [54, 73],
  [62, 73], [70, 73], [78, 73], [86, 73], [26, 81], [34, 81], [42, 81], [50, 81], [58, 81], [66, 81],
  [74, 81], [30, 89], [38, 89], [46, 89], [54, 89], [62, 89], [70, 89],
];

const Volleyball: React.FC = () => (
  <G>
    <Defs>
      <ClipPath id="sl-vb">
        <Circle cx="50" cy="50" r="46" />
      </ClipPath>
    </Defs>
    <Circle cx="50" cy="50" r="46" fill="#F4F6FA" />
    <G clipPath="url(#sl-vb)">
      <Path d="M50 50Q60 26 42 3L102 0L102 58Q74 62 50 50Z" fill="#F7C823" />
      <Path d="M50 50Q60 26 42 3L-2 -2L-2 78L8 76Q34 72 50 50Z" fill="#2563C9" />
      <Path d="M62 44Q70 22 58 6M64 55Q84 58 99 47M40 40Q38 22 22 12M54 62Q40 84 20 92" stroke="#0E2A55" strokeOpacity={0.4} strokeWidth={2.5} fill="none" />
      <Path d="M50 50Q60 26 42 3M50 50Q74 62 102 58M50 50Q34 72 8 76" stroke="#0E2A55" strokeWidth={3.5} fill="none" />
    </G>
    <Path d="M50 4A46 46 0 1 1 50 96A46 46 0 1 1 50 4ZM46 5A41 41 0 1 0 46 87A41 41 0 1 0 46 5Z" fill="#000" fillOpacity={0.18} fillRule="evenodd" />
    <Circle cx="50" cy="50" r="46" fill="none" stroke="#0E2A55" strokeWidth={3} />
  </G>
);
const BowlingBall: React.FC = () => (
  <G>
    <Circle cx="50" cy="50" r="46" fill="#2F5BD3" />
    <Path d="M50 4A46 46 0 1 1 50 96A46 46 0 1 1 50 4ZM46 5A41 41 0 1 0 46 87A41 41 0 1 0 46 5Z" fill="#000" fillOpacity={0.18} fillRule="evenodd" />
    <Ellipse cx="33" cy="29" rx="10" ry="5.5" fill="#FFFFFF" fillOpacity={0.35} transform="rotate(-35 33 29)" />
    <Circle cx="58" cy="30" r="5.5" fill="#0B1B4A" />
    <Circle cx="71" cy="37" r="5.5" fill="#0B1B4A" />
    <Circle cx="62" cy="51" r="6.5" fill="#0B1B4A" />
  </G>
);
const GolfBall: React.FC = () => (
  <G>
    <Circle cx="50" cy="50" r="46" fill="#F3F5F8" />
    <G fill="#BCC4D0">
      {GOLF_DIMPLES.map(([x, y]) => <Circle key={`${x}-${y}`} cx={x} cy={y} r={2.3} />)}
    </G>
    <Path d="M50 4A46 46 0 1 1 50 96A46 46 0 1 1 50 4ZM46 5A41 41 0 1 0 46 87A41 41 0 1 0 46 5Z" fill="#000" fillOpacity={0.18} fillRule="evenodd" />
  </G>
);
const Baseball: React.FC = () => (
  <G>
    <Circle cx="50" cy="50" r="46" fill="#FBFBFA" />
    <Path d="M24 12Q44 50 24 88M76 12Q56 50 76 88" stroke="#D7263D" strokeWidth={2.5} fill="none" />
    <Path d="M24 12Q44 50 24 88M76 12Q56 50 76 88" stroke="#D7263D" strokeWidth={8} strokeDasharray="1.6 5" fill="none" />
    <Path d="M50 4A46 46 0 1 1 50 96A46 46 0 1 1 50 4ZM46 5A41 41 0 1 0 46 87A41 41 0 1 0 46 5Z" fill="#000" fillOpacity={0.18} fillRule="evenodd" />
  </G>
);

export const SPORTS_BALLS = [Volleyball, BowlingBall, GolfBall, Baseball] as const;

/** One ball, `size` points across. `index` picks it from SPORTS_BALLS. */
export const SportsBall: React.FC<{ index: number; size: number }> = ({ index, size }) => {
  const Ball = SPORTS_BALLS[index % SPORTS_BALLS.length];
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100">
      <Ball />
    </Svg>
  );
};
