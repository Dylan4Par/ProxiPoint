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

/** Classic white volleyball with black seams (traced from Dylan's reference drawing, Dec 2026). */
const VOLLEYBALL_SEAMS =
  'M50.3 49.8C50.5 48.8 50.4 46.7 51.4 43.9C52.5 41.0 54.4 36.6 56.7 32.6C59.0 28.5 62.6 23.6 65.4 19.6C68.2 15.5 72.3 10.0 73.6 8.1M50.3 49.8C48.7 50.2 44.0 51.9 40.7 52.4C37.3 52.9 34.5 52.9 30.3 52.9C26.2 52.8 20.6 52.5 15.8 52.2C11.0 51.9 4.0 51.1 1.6 50.9M50.3 49.8C51.2 50.8 53.7 53.3 55.6 55.9C57.6 58.5 59.6 61.5 61.9 65.2C64.1 69.0 67.0 74.2 69.1 78.5C71.3 82.7 73.8 88.8 74.7 90.9M54.5 2.1C52.4 4.5 45.2 12.0 42.0 16.6C38.7 21.2 36.8 25.5 35.0 29.7C33.3 33.8 32.2 37.7 31.4 41.6C30.6 45.5 30.4 51.1 30.2 53.0M34.5 4.8C32.9 6.7 27.3 11.7 24.9 15.9C22.5 20.0 21.3 25.4 20.0 29.7C18.6 33.9 17.7 37.7 17.0 41.5C16.3 45.3 16.1 50.6 15.9 52.4M65.7 19.6C67.4 21.0 72.6 24.6 76.1 28.3C79.6 32.0 84.0 37.6 86.7 41.7C89.4 45.9 90.7 50.0 92.4 53.3C94.1 56.6 96.2 60.2 96.9 61.6M56.7 32.8C58.3 33.8 63.0 35.6 66.4 38.5C69.8 41.5 74.1 46.4 77.0 50.5C79.9 54.6 81.8 58.6 83.9 62.9C86.0 67.3 88.8 74.4 89.8 76.6M62.0 65.7C60.1 66.4 55.6 68.8 50.3 70.1C45.0 71.3 35.7 72.8 30.2 73.2C24.7 73.5 21.0 72.5 17.1 72.1C13.3 71.7 8.7 71.1 7.0 70.9M69.4 78.4C67.1 79.3 61.2 82.2 55.8 83.5C50.4 84.8 42.2 86.1 37.1 86.4C31.9 86.6 28.1 85.4 24.9 85.1C21.7 84.8 19.1 84.7 18.0 84.6';
const Volleyball: React.FC = () => (
  <G>
    <Defs>
      <ClipPath id="sl-vb">
        <Circle cx="50" cy="50" r="46" />
      </ClipPath>
    </Defs>
    <Circle cx="50" cy="50" r="46" fill="#FFFFFF" />
    <G clipPath="url(#sl-vb)">
      <Path d={VOLLEYBALL_SEAMS} stroke="#111111" strokeWidth={1.7} fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </G>
    <Circle cx="50" cy="50" r="46" fill="none" stroke="#111111" strokeWidth={2} />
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
