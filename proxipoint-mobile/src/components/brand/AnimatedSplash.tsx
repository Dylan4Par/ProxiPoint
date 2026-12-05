import React, { useEffect, useRef } from 'react';
import { AccessibilityInfo, Animated, Easing, StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { AppLogo } from './AppLogo';
import { SPORTS_BALLS, SportsBall } from './SportsBalls';
import { APP_NAME, BRAND_COLORS } from '../../lib/brand';
import { teardropPath } from '../../lib/pinShape';

/**
 * Fills the parent edge to edge. Written out by hand because StyleSheet.absoluteFillObject
 * was removed in newer React Native, which silently drops the positioning.
 */
const ABS_FILL = { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 } as const;

const LOGO = 240; // logo size on screen

/**
 * The pin in the logo image (assets/brand/sublink-logo-source.png, 1254 px square), measured
 * from its pixels, so the pin drawn here sits exactly where the logo's pin is when they swap.
 */
const SRC = 1254;
const HEAD = { cx: 623, cy: 470, r: 402 }; // centre line of the head's ring (fitted to the logo's pin)
const RIM = 34; // ring thickness
const TIP_Y = 1082; // where the drawn outline's tip ends (the logo's outer tip is ~1098)
const PIN_PATH = teardropPath(HEAD.cx, HEAD.cy, HEAD.r, TIP_Y);

/** Where things sit, in screen points within the logo's square. */
const px = (n: number) => (n * LOGO) / SRC;
const TIP = { x: px(627), y: px(1098) };
const BALL = px(HEAD.r * 1.2); // ball size inside the head
const BALL_AT = { x: px(HEAD.cx) - BALL / 2, y: px(HEAD.cy) - BALL / 2 };
const RING = 28; // ripple ring size before it grows

const BALL_EVERY_MS = 250; // each ball shows for a quarter second
const FIRST_BALL_MS = 0;
/** The pin's fall lasts exactly as long as the balls cycle (4 x 0.25 s = 1 s), then it lands. */
const FALL_MS = FIRST_BALL_MS + SPORTS_BALLS.length * BALL_EVERY_MS;
const BALL_IN_MS = 80; // pop in
const BALL_OUT_MS = 60; // and out, at the end of its quarter second

/**
 * Launch animation: a pin falls onto the map with sports balls flashing through its head, and
 * when it lands it becomes the SubLink logo.
 *   1. the empty lime pin drops in while a volleyball, bowling ball, golf
 *      ball and baseball cycle in its head, a quarter second each  (0 – 1 s)
 *   2. it lands: squash, the pin and ball turn into the full logo,
 *      lime ripples spread from the tip, a small bounce            (1 – 1.5 s)
 *   3. the "Powered by" note fades in                               (1.65 – 2 s)
 *   4. a short hold, then the screen fades out and onFinish runs    (~3 s)
 * The screen is the logo's navy. With Reduce Motion on, it shows the logo for a moment and fades.
 */
export const AnimatedSplash: React.FC<{ onFinish: () => void }> = ({ onFinish }) => {
  const dropY = useRef(new Animated.Value(-220)).current;
  const scaleX = useRef(new Animated.Value(1)).current;
  const scaleY = useRef(new Animated.Value(1)).current;
  const pinOpacity = useRef(new Animated.Value(0)).current;
  const logoOpacity = useRef(new Animated.Value(0)).current;
  const balls = useRef(SPORTS_BALLS.map(() => new Animated.Value(0))).current;
  const ripple1 = useRef(new Animated.Value(0)).current;
  const ripple2 = useRef(new Animated.Value(0)).current;
  const credit = useRef(new Animated.Value(0)).current;
  const screen = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    let cancelled = false;
    let finished = false;
    // Fade out once, then hand over to the app. Runs even if the fade itself gets interrupted.
    const finish = () => {
      if (finished) return;
      finished = true;
      Animated.timing(screen, { toValue: 0, duration: 320, useNativeDriver: true }).start(() => {
        if (!cancelled) onFinish();
      });
      setTimeout(() => {
        if (!cancelled) onFinish();
      }, 600);
    };
    // Safety net: never stay on screen longer than this, even if an animation is cut short
    // (e.g. the app was backgrounded, or a hot reload happened mid-animation).
    const safety = setTimeout(finish, 4800);

    const t = (value: Animated.Value, toValue: number, duration: number, easing = Easing.out(Easing.quad)) =>
      Animated.timing(value, { toValue, duration, easing, useNativeDriver: true });

    void AccessibilityInfo.isReduceMotionEnabled().then((reduced) => {
      if (cancelled) return;
      if (reduced) {
        dropY.setValue(0);
        [logoOpacity, credit].forEach((v) => v.setValue(1));
        setTimeout(finish, 900);
        return;
      }

      // The pin falls, and lands as the logo.
      Animated.sequence([
        Animated.parallel([t(dropY, 0, FALL_MS, Easing.in(Easing.quad)), t(pinOpacity, 1, 120)]),
        // Land: squash, and the drawn pin and ball give way to the logo.
        Animated.parallel([
          t(scaleX, 1.12, 85),
          t(scaleY, 0.86, 85),
          t(logoOpacity, 1, 140),
          t(pinOpacity, 0, 160),
        ]),
        // Bounce up
        Animated.parallel([t(dropY, -12, 135), t(scaleX, 0.97, 135), t(scaleY, 1.04, 135)]),
        // Land again
        Animated.parallel([t(dropY, 0, 115, Easing.in(Easing.quad)), t(scaleX, 1.03, 115), t(scaleY, 0.97, 115)]),
        // Settle
        Animated.parallel([t(scaleX, 1, 95), t(scaleY, 1, 95)]),
        Animated.delay(150),
        t(credit, 1, 350, Easing.out(Easing.cubic)),
        Animated.delay(800),
      ]).start(() => {
        // Finish whether the sequence completed or was interrupted.
        if (!cancelled) finish();
      });

      // Balls flash through the head while it falls: each pops in (0 → 1) and out (1 → 2);
      // the last one stays until the logo takes over.
      balls.forEach((v, i) => {
        const last = i === balls.length - 1;
        Animated.sequence([
          Animated.delay(FIRST_BALL_MS + i * BALL_EVERY_MS),
          t(v, 1, BALL_IN_MS, Easing.out(Easing.back(2))),
          ...(last ? [] : [Animated.delay(BALL_EVERY_MS - BALL_IN_MS - BALL_OUT_MS), t(v, 2, BALL_OUT_MS)]),
        ]).start();
      });

      // Ripples from the tip as it lands.
      Animated.sequence([Animated.delay(FALL_MS), t(ripple1, 1, 850)]).start();
      Animated.sequence([Animated.delay(FALL_MS + 180), t(ripple2, 1, 850)]).start();
    });

    return () => {
      cancelled = true;
      clearTimeout(safety);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Squash/stretch around the pin's tip rather than the middle of the logo.
  const tipBelowCenter = TIP.y - LOGO / 2;
  const squashShift = scaleY.interpolate({
    inputRange: [0.86, 1, 1.04],
    outputRange: [tipBelowCenter * 0.14, 0, -tipBelowCenter * 0.04],
    extrapolate: 'clamp',
  });

  const ring = (value: Animated.Value) => ({
    opacity: value.interpolate({ inputRange: [0, 0.05, 1], outputRange: [0, 0.95, 0] }),
    transform: [{ scale: value.interpolate({ inputRange: [0, 1], outputRange: [0.3, 6] }) }],
  });

  const ballStyle = (v: Animated.Value) => ({
    opacity: v.interpolate({ inputRange: [0, 0.4, 1, 2], outputRange: [0, 1, 1, 0] }),
    transform: [
      { scale: v.interpolate({ inputRange: [0, 1, 2], outputRange: [0.3, 1, 1.25] }) },
      { rotate: v.interpolate({ inputRange: [0, 2], outputRange: ['-40deg', '40deg'] }) },
    ],
  });

  return (
    <Animated.View style={[styles.screen, { opacity: screen }]} pointerEvents="none" accessibilityLabel={APP_NAME}>
      <View style={styles.stage}>
        {/* Ripples at the pin's tip, behind the logo */}
        <Animated.View style={[styles.ring, { left: TIP.x - RING / 2, top: TIP.y - RING / 2 }, ring(ripple1)]} />
        <Animated.View style={[styles.ring, { left: TIP.x - RING / 2, top: TIP.y - RING / 2 }, ring(ripple2)]} />

        <Animated.View
          style={[
            ABS_FILL,
            { transform: [{ translateY: Animated.add(dropY, squashShift) }, { scaleX }, { scaleY }] },
          ]}
        >
          {/* The falling pin, with balls flashing in its head */}
          <Animated.View style={[ABS_FILL, { opacity: pinOpacity }]}>
            <Svg width={LOGO} height={LOGO} viewBox={`0 0 ${SRC} ${SRC}`}>
              <Path d={PIN_PATH} fill="none" stroke={BRAND_COLORS.lime} strokeWidth={RIM} strokeLinejoin="round" />
            </Svg>
            {balls.map((v, i) => (
              <Animated.View key={i} style={[styles.ball, ballStyle(v)]}>
                <SportsBall index={i} size={BALL} />
              </Animated.View>
            ))}
          </Animated.View>

          {/* What it lands as */}
          <Animated.View style={[ABS_FILL, { opacity: logoOpacity }]}>
            <AppLogo size={LOGO} variant="transparent" />
          </Animated.View>
        </Animated.View>
      </View>

      {/* Credit line at the bottom of the screen. */}
      <Animated.Text
        style={[styles.poweredBy, { opacity: credit }]}
        accessibilityLabel="Powered by Call Sign Solutions Cloud Services"
      >
        Powered by <Text style={styles.poweredByName}>Call Sign Solutions™</Text> Cloud Services
      </Animated.Text>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  screen: {
    ...ABS_FILL,
    zIndex: 1000,
    backgroundColor: BRAND_COLORS.navy,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stage: { width: LOGO, height: LOGO },
  ball: { position: 'absolute', left: BALL_AT.x, top: BALL_AT.y, width: BALL, height: BALL },
  ring: {
    position: 'absolute',
    width: RING,
    height: RING,
    borderRadius: RING / 2,
    borderWidth: 2,
    borderColor: BRAND_COLORS.lime,
  },
  poweredBy: {
    position: 'absolute',
    left: 24,
    right: 24,
    // Clear of the Android gesture bar / iPhone home indicator.
    bottom: 48,
    textAlign: 'center',
    color: '#64748b',
    fontSize: 12,
    letterSpacing: 0.3,
  },
  poweredByName: {
    color: '#94a3b8',
    fontWeight: '700',
  },
});
