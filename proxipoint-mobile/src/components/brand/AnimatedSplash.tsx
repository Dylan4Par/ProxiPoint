import React, { useEffect, useRef } from 'react';
import { AccessibilityInfo, Animated, Easing, StyleSheet, Text, View } from 'react-native';
import { AppLogo } from './AppLogo';
import { APP_NAME, BRAND_COLORS } from '../../lib/brand';

/**
 * Fills the parent edge to edge. Written out by hand because StyleSheet.absoluteFillObject
 * was removed in newer React Native, which silently drops the positioning.
 */
const ABS_FILL = { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 } as const;

const LOGO = 240; // logo size on screen
/** Where the pin's tip sits in the logo image, as a fraction of its width and height. */
const TIP = { x: 0.504, y: 0.873 };
const RING = 28; // ripple ring size before it grows

/**
 * Launch animation: the logo lands like a pin dropped on the map.
 *   1. the logo drops in, squashes and bounces                  (0 – 0.95 s)
 *   2. two lime ripples spread from the pin's tip                (0.52 – 1.55 s)
 *   3. the "Powered by" note fades in                            (1.1 – 1.45 s)
 *   4. a short hold, then the screen fades out and onFinish runs (~2.6 s)
 * The screen is the logo's navy. With Reduce Motion on,
 * it shows the logo for a moment and fades.
 */
export const AnimatedSplash: React.FC<{ onFinish: () => void }> = ({ onFinish }) => {
  const dropY = useRef(new Animated.Value(-170)).current;
  const scaleX = useRef(new Animated.Value(1)).current;
  const scaleY = useRef(new Animated.Value(1)).current;
  const logoOpacity = useRef(new Animated.Value(0)).current;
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
    const safety = setTimeout(finish, 4500);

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

      Animated.sequence([
        Animated.parallel([
          // Fall
          t(dropY, 0, 520, Easing.in(Easing.quad)),
          t(logoOpacity, 1, 120),
        ]),
        // Squash on landing (gentler than a bare pin, since the name squashes too)
        Animated.parallel([t(scaleX, 1.12, 85), t(scaleY, 0.86, 85)]),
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

      // Ripples from the tip as the logo lands.
      Animated.sequence([Animated.delay(520), t(ripple1, 1, 850)]).start();
      Animated.sequence([Animated.delay(700), t(ripple2, 1, 850)]).start();
    });

    return () => {
      cancelled = true;
      clearTimeout(safety);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Squash/stretch around the pin's tip rather than the middle of the logo.
  const tipBelowCenter = LOGO * (TIP.y - 0.5);
  const squashShift = scaleY.interpolate({
    inputRange: [0.86, 1, 1.04],
    outputRange: [tipBelowCenter * 0.14, 0, -tipBelowCenter * 0.04],
    extrapolate: 'clamp',
  });

  const ring = (value: Animated.Value) => ({
    opacity: value.interpolate({ inputRange: [0, 0.05, 1], outputRange: [0, 0.95, 0] }),
    transform: [{ scale: value.interpolate({ inputRange: [0, 1], outputRange: [0.3, 6] }) }],
  });

  const tipLeft = LOGO * TIP.x;
  const tipTop = LOGO * TIP.y;

  return (
    <Animated.View style={[styles.screen, { opacity: screen }]} pointerEvents="none" accessibilityLabel={APP_NAME}>
      <View style={styles.stage}>
        {/* Ripples at the pin's tip, under the logo */}
        <Animated.View style={[styles.ring, { left: tipLeft - RING / 2, top: tipTop - RING / 2 }, ring(ripple1)]} />
        <Animated.View style={[styles.ring, { left: tipLeft - RING / 2, top: tipTop - RING / 2 }, ring(ripple2)]} />

        <Animated.View
          style={[
            ABS_FILL,
            {
              opacity: logoOpacity,
              transform: [{ translateY: Animated.add(dropY, squashShift) }, { scaleX }, { scaleY }],
            },
          ]}
        >
          <AppLogo size={LOGO} variant="transparent" />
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
