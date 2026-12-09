import React from 'react';
import { ActivityIndicator, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { ShieldCheck } from 'lucide-react-native';
import { SportIcon } from './SportIcon';
import { BRAND_COLORS } from '../../lib/brand';
import {
  clockLabel,
  dayLabel,
  feeLabel,
  isUnderTwoHours,
  listActionLabel,
  spotsLeft,
  sportTag,
  startsIn,
} from '../../lib/sublinkOpenings';
import { useThemedStyles, type ThemeColors } from '../../theme/ThemeContext';
import type { SportOpening } from '../../types/sublink';

interface Props {
  opening: SportOpening;
  now: number;
  /** "12 mi", or null when there's no location to measure from. */
  distance: string | null;
  claiming: boolean;
  onAction: () => void;
}

/**
 * OPEN SUB SPOTS & PICKUP RUNS row. A Sport + Time box on the left (no photo), then
 * sport · division and distance, the title, the facility (with a Verified League shield), and
 * Claim (n) / Join (filled/total) at the bottom right.
 */
export const OpeningListCard: React.FC<Props> = ({ opening, now, distance, claiming, onAction }) => {
  const styles = useThemedStyles(makeStyles);
  const soon = isUnderTwoHours(opening, now);
  const done = !!opening.claimed_by_me || spotsLeft(opening) === 0;

  return (
    <View style={styles.card}>
      <View style={styles.badge} accessibilityLabel={`${opening.sport}, ${clockLabel(opening.starts_at)} ${dayLabel(opening.starts_at, now)}`}>
        <SportIcon sport={opening.sport} size={24} color={BRAND_COLORS.lime} cut={BRAND_COLORS.navy} />
        <Text style={styles.badgeTime} numberOfLines={1} adjustsFontSizeToFit>
          {clockLabel(opening.starts_at)}
        </Text>
        <Text style={[styles.badgeDay, soon && styles.badgeDaySoon]} numberOfLines={1}>
          {soon ? startsIn(opening.starts_at, now).replace('Starts in ', 'IN ').toUpperCase() : dayLabel(opening.starts_at, now)}
        </Text>
      </View>

      <View style={styles.body}>
        <View style={styles.row1}>
          <Text style={styles.tag} numberOfLines={1}>
            {sportTag(opening)}
          </Text>
          {distance ? (
            <View style={styles.distance}>
              <Text style={styles.distanceText}>{distance}</Text>
            </View>
          ) : null}
        </View>

        <Text style={styles.title} numberOfLines={2}>
          {opening.title}
        </Text>

        <View style={styles.row3}>
          <Text style={styles.facility} numberOfLines={2}>
            {opening.facility.area ? `${opening.facility.name} · ${opening.facility.area}` : opening.facility.name}
          </Text>
        </View>
        {opening.facility.is_verified ? (
          <View style={styles.verified}>
            <ShieldCheck size={13} color={styles.verifiedText.color} />
            <Text style={styles.verifiedText}>Verified League</Text>
          </View>
        ) : null}

        <View style={styles.footer}>
          <Text style={styles.fee}>{feeLabel(opening)}</Text>
          <TouchableOpacity
            style={[styles.action, done && styles.actionDone]}
            onPress={onAction}
            disabled={done || claiming}
            accessibilityRole="button"
            accessibilityState={{ disabled: done || claiming, busy: claiming }}
            testID={`action-${opening.id}`}
          >
            {claiming ? (
              <ActivityIndicator size="small" color={BRAND_COLORS.navy} />
            ) : (
              <Text style={[styles.actionText, done && styles.actionDoneText]}>{listActionLabel(opening)}</Text>
            )}
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );
};

const makeStyles = (c: ThemeColors) =>
  StyleSheet.create({
    card: {
      flexDirection: 'row',
      gap: 12,
      padding: 12,
      borderRadius: 16,
      backgroundColor: c.surface,
      borderWidth: 1,
      borderColor: c.border,
    },
    badge: {
      width: 68,
      height: 68,
      borderRadius: 14,
      backgroundColor: BRAND_COLORS.navy,
      alignItems: 'center',
      justifyContent: 'center',
      gap: 2,
      paddingHorizontal: 4,
    },
    badgeTime: { color: '#FFFFFF', fontSize: 13, fontWeight: '800' },
    badgeDay: { color: BRAND_COLORS.lime, fontSize: 10, fontWeight: '900', letterSpacing: 0.8 },
    badgeDaySoon: { color: BRAND_COLORS.urgent },
    body: { flex: 1, minWidth: 0, gap: 3 },
    row1: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    tag: { flex: 1, color: c.textMuted, fontSize: 12, fontWeight: '700' },
    distance: { backgroundColor: c.surfaceDim, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 2 },
    distanceText: { color: c.textSecondary, fontSize: 11, fontWeight: '700' },
    title: { color: c.text, fontSize: 15, fontWeight: '800', lineHeight: 20 },
    row3: { flexDirection: 'row' },
    facility: { flex: 1, color: c.textSecondary, fontSize: 13, lineHeight: 18 },
    verified: { flexDirection: 'row', alignItems: 'center', gap: 4 },
    verifiedText: { color: c.accentDeep, fontSize: 11, fontWeight: '700' },
    footer: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 6 },
    fee: { color: c.textMuted, fontSize: 11, fontWeight: '800', letterSpacing: 0.4 },
    action: {
      minWidth: 92,
      height: 34,
      paddingHorizontal: 14,
      borderRadius: 999,
      backgroundColor: BRAND_COLORS.lime, // lime CTA in both modes; navy text reads on it
      alignItems: 'center',
      justifyContent: 'center',
    },
    actionDone: { backgroundColor: c.accentFill },
    actionText: { color: BRAND_COLORS.navy, fontSize: 13, fontWeight: '900' },
    actionDoneText: { color: c.accent },
  });
