import React, { useRef, useState } from 'react';
import { PanResponder, StyleSheet, Text, View, type LayoutChangeEvent } from 'react-native';
import { useTheme, useThemedStyles, type ThemeColors } from '../../theme/ThemeContext';

const THUMB = 24;

/** A rough drive time for a distance: about 1.25 minutes a mile, to the nearest 5 minutes. */
export function driveMinutes(miles: number): number {
  return Math.max(5, Math.round((miles * 1.25) / 5) * 5);
}

/**
 * "How far will you travel?": a slider from `min` to `max` miles, a bubble over the thumb with a
 * rough drive time, and a small radius picture that grows with the distance.
 */
export const TravelSlider: React.FC<{
  miles: number;
  onChange: (miles: number) => void;
  min?: number;
  max?: number;
  testID?: string;
}> = ({ miles, onChange, min = 5, max = 50, testID }) => {
  const styles = useThemedStyles(createStyles);
  const { colors: c } = useTheme();
  const [width, setWidth] = useState(0);
  const [dragging, setDragging] = useState(false);
  const track = useRef<View>(null);
  const trackX = useRef(0);
  const latest = useRef({ width, min, max, onChange });
  latest.current = { width, min, max, onChange };

  const valueAt = (pageX: number) => {
    const { width: w, min: lo, max: hi } = latest.current;
    const usable = Math.max(1, w - THUMB);
    const f = Math.min(1, Math.max(0, (pageX - trackX.current - THUMB / 2) / usable));
    return Math.round(lo + f * (hi - lo));
  };

  const pan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      // Keep the drag when the page would like to scroll.
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: (e) => {
        const pageX = e.nativeEvent.pageX;
        setDragging(true);
        track.current?.measureInWindow((x) => {
          trackX.current = x;
          latest.current.onChange(valueAt(pageX));
        });
      },
      onPanResponderMove: (_, g) => latest.current.onChange(valueAt(g.moveX)),
      onPanResponderRelease: () => setDragging(false),
      onPanResponderTerminate: () => setDragging(false),
    }),
  ).current;

  const f = (Math.min(max, Math.max(min, miles)) - min) / (max - min);
  const usable = Math.max(0, width - THUMB);
  const thumbLeft = f * usable;
  const tickLeft = (m: number) => ((m - min) / (max - min)) * usable + THUMB / 2;
  const bubble = `${miles} miles (~${driveMinutes(miles)} min drive)`;
  // The radius picture: the inner circle grows from a third to all of the outer one.
  const ring = 0.34 + f * 0.66;

  return (
    <View style={styles.card} testID={testID}>
      <View style={styles.head}>
        <Text style={styles.label}>Maximum travel distance</Text>
        <Text style={styles.value}>{miles} mi</Text>
      </View>
      <View style={styles.body}>
        <View style={styles.sliderWrap}>
          <View
            ref={track}
            style={styles.hit}
            onLayout={(e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width)}
            accessible
            accessibilityRole="adjustable"
            accessibilityLabel="Maximum travel distance"
            accessibilityValue={{ min, max, now: miles, text: `${miles} miles` }}
            accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
            onAccessibilityAction={(e) =>
              onChange(Math.min(max, Math.max(min, miles + (e.nativeEvent.actionName === 'increment' ? 5 : -5))))
            }
            {...pan.panHandlers}
          >
            {width ? (
              <View
                pointerEvents="none"
                style={[styles.bubble, dragging && styles.bubbleOn, { left: Math.min(Math.max(thumbLeft + THUMB / 2 - 85, 0), width - 170) }]}
              >
                <Text style={styles.bubbleText} numberOfLines={1}>
                  {bubble}
                </Text>
              </View>
            ) : null}
            <View style={styles.track}>
              <View style={[styles.fill, { width: thumbLeft + THUMB / 2 }]} />
            </View>
            <View style={[styles.thumb, { left: thumbLeft }]} />
          </View>
          <View style={styles.ticks}>
            {[min, Math.round((min + max) / 2 / 5) * 5, max].map((m, i) => (
              <Text
                key={m}
                style={[
                  styles.tick,
                  i === 0 ? { left: 0 } : i === 2 ? { right: 0 } : { left: tickLeft(m) - 20, width: 40, textAlign: 'center' },
                ]}
              >
                {m} mi
              </Text>
            ))}
          </View>
        </View>
        <View style={styles.radar} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          <View style={[styles.radarRing, { width: 56 * ring, height: 56 * ring, borderRadius: 28 * ring }]} />
          <View style={styles.radarDot} />
        </View>
      </View>
      <Text style={styles.note}>
        Sub alerts and your feed cover games within {miles} miles of your area. Change it anytime in Profile.
      </Text>
    </View>
  );
};

const createStyles = (c: ThemeColors) =>
  StyleSheet.create({
    card: { borderRadius: 16, borderWidth: 1, borderColor: c.border, backgroundColor: c.surface, padding: 16 },
    head: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' },
    label: { color: c.text, fontSize: 15, fontWeight: '700' },
    value: { color: c.text, fontSize: 20, fontWeight: '800' },
    body: { flexDirection: 'row', alignItems: 'center', gap: 14, marginTop: 6 },
    sliderWrap: { flex: 1 },
    hit: { height: 64, justifyContent: 'flex-end', paddingBottom: 4 },
    bubble: {
      position: 'absolute',
      top: 0,
      width: 170,
      height: 26,
      borderRadius: 13,
      backgroundColor: c.text,
      alignItems: 'center',
      justifyContent: 'center',
      opacity: 0.92,
    },
    bubbleOn: { opacity: 1 },
    bubbleText: { color: c.base, fontSize: 12, fontWeight: '700' },
    track: { height: 8, borderRadius: 4, backgroundColor: c.border, overflow: 'hidden', marginBottom: (THUMB - 8) / 2 },
    fill: { height: 8, borderRadius: 4, backgroundColor: c.accent },
    thumb: {
      position: 'absolute',
      bottom: 4,
      width: THUMB,
      height: THUMB,
      borderRadius: THUMB / 2,
      backgroundColor: c.accent,
      borderWidth: 3,
      borderColor: c.surface,
      elevation: 3,
      shadowColor: '#000',
      shadowOpacity: 0.2,
      shadowRadius: 3,
      shadowOffset: { width: 0, height: 1 },
    },
    ticks: { height: 18, marginTop: 4 },
    tick: { position: 'absolute', color: c.textMuted, fontSize: 12 },
    radar: {
      width: 56,
      height: 56,
      borderRadius: 28,
      borderWidth: 1,
      borderColor: c.accentBorder,
      backgroundColor: c.accentTint,
      alignItems: 'center',
      justifyContent: 'center',
    },
    radarRing: { position: 'absolute', borderWidth: 2, borderColor: c.accent, backgroundColor: c.accentWash },
    radarDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: c.accent },
  });
