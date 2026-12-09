import React from 'react';
import { ActivityIndicator, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Clock, MapPin, Share2 } from 'lucide-react-native';
import { SportIcon } from './SportIcon';
import { BRAND_COLORS } from '../../lib/brand';
import {
  claimSpotLabel,
  facilityLine,
  feeLabel,
  genderPill,
  isUnderTwoHours,
  kickoffLine,
  spotsLeft,
  sportTag,
} from '../../lib/sublinkOpenings';
import { useThemedStyles, type ThemeColors } from '../../theme/ThemeContext';
import type { SportOpening } from '../../types/sublink';

export const URGENT_CARD_WIDTH = 288;

interface Props {
  opening: SportOpening;
  now: number;
  claiming: boolean;
  onClaim: () => void;
  onShare: () => void;
}

/**
 * URGENT SUBS NEEDED (TONIGHT) card. No photo: a navy header strip with the sport and division
 * and who's needed, then the team, where, a live countdown, and Claim Spot / Share.
 */
export const UrgentSubCarouselCard: React.FC<Props> = ({ opening, now, claiming, onClaim, onShare }) => {
  const styles = useThemedStyles(makeStyles);
  const soon = isUnderTwoHours(opening, now);
  const free = !opening.fee_cents;
  const taken = !!opening.claimed_by_me;
  const canClaim = !taken && spotsLeft(opening) > 0 && !claiming;

  return (
    <View style={[styles.card, soon && styles.cardSoon]} accessibilityLabel={`${opening.title}. ${kickoffLine(opening, now)}`}>
      <View style={styles.strip}>
        <View style={styles.stripTop}>
          <SportIcon sport={opening.sport} size={20} color={BRAND_COLORS.lime} cut={BRAND_COLORS.navy} />
          <Text style={styles.tag} numberOfLines={1}>
            {sportTag(opening)}
          </Text>
        </View>
        <View style={styles.pills}>
          <View style={[styles.pill, styles.pillNeed]}>
            <Text style={styles.pillNeedText}>{genderPill(opening)}</Text>
          </View>
          <View style={[styles.pill, free ? styles.pillFree : styles.pillFee]}>
            <Text style={free ? styles.pillFreeText : styles.pillFeeText}>{feeLabel(opening)}</Text>
          </View>
        </View>
      </View>

      <View style={styles.body}>
        <Text style={styles.title} numberOfLines={2}>
          {opening.title}
        </Text>
        <View style={styles.line}>
          <MapPin size={14} color={styles.icon.color} />
          <Text style={styles.lineText} numberOfLines={2}>
            {facilityLine(opening)}
          </Text>
        </View>
        <View style={styles.line}>
          <Clock size={14} color={soon ? BRAND_COLORS.urgent : styles.icon.color} />
          <Text style={[styles.lineText, soon && styles.soonText]} numberOfLines={1}>
            {kickoffLine(opening, now)}
          </Text>
        </View>

        <View style={styles.actions}>
          <TouchableOpacity
            style={[styles.claim, !canClaim && !claiming && styles.claimDone]}
            onPress={onClaim}
            disabled={!canClaim}
            accessibilityRole="button"
            accessibilityState={{ disabled: !canClaim, busy: claiming }}
            testID={`claim-${opening.id}`}
          >
            {claiming ? (
              <ActivityIndicator size="small" color={BRAND_COLORS.navy} />
            ) : (
              <Text style={[styles.claimText, !canClaim && styles.claimDoneText]}>{claimSpotLabel(opening)}</Text>
            )}
          </TouchableOpacity>
          <TouchableOpacity style={styles.share} onPress={onShare} accessibilityRole="button" accessibilityLabel="Share">
            <Share2 size={16} color={styles.shareText.color} />
            <Text style={styles.shareText}>Share</Text>
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );
};

const makeStyles = (c: ThemeColors) =>
  StyleSheet.create({
    card: {
      width: URGENT_CARD_WIDTH,
      borderRadius: 16,
      overflow: 'hidden',
      backgroundColor: c.surface,
      borderWidth: 1,
      borderColor: c.border,
    },
    cardSoon: { borderColor: BRAND_COLORS.urgent },
    strip: { backgroundColor: BRAND_COLORS.navy, paddingHorizontal: 14, paddingVertical: 12, gap: 10 },
    stripTop: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    tag: { flex: 1, color: BRAND_COLORS.lime, fontSize: 14, fontWeight: '800', letterSpacing: 0.2 },
    pills: { flexDirection: 'row', gap: 8 },
    pill: { borderRadius: 999, paddingHorizontal: 10, paddingVertical: 5 },
    pillNeed: { backgroundColor: '#FFFFFF' },
    pillNeedText: { color: BRAND_COLORS.navy, fontSize: 12, fontWeight: '900', letterSpacing: 0.4 },
    pillFree: { backgroundColor: BRAND_COLORS.lime },
    pillFreeText: { color: BRAND_COLORS.navy, fontSize: 12, fontWeight: '900', letterSpacing: 0.4 },
    pillFee: { borderWidth: 1.5, borderColor: BRAND_COLORS.lime },
    pillFeeText: { color: BRAND_COLORS.lime, fontSize: 12, fontWeight: '900', letterSpacing: 0.4 },
    body: { padding: 14, gap: 6 },
    title: { color: c.text, fontSize: 16, fontWeight: '800', lineHeight: 21, marginBottom: 2 },
    line: { flexDirection: 'row', alignItems: 'flex-start', gap: 6 },
    lineText: { flex: 1, color: c.textSecondary, fontSize: 13, lineHeight: 18 },
    soonText: { color: BRAND_COLORS.urgent, fontWeight: '700' },
    icon: { color: c.textMuted },
    actions: { flexDirection: 'row', gap: 8, marginTop: 8 },
    claim: {
      flex: 1,
      height: 42,
      borderRadius: 12,
      backgroundColor: BRAND_COLORS.lime, // lime CTA in both modes; navy text reads on it
      alignItems: 'center',
      justifyContent: 'center',
    },
    claimDone: { backgroundColor: c.accentFill },
    claimText: { color: BRAND_COLORS.navy, fontSize: 15, fontWeight: '900' },
    claimDoneText: { color: c.accent },
    share: {
      height: 42,
      paddingHorizontal: 14,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: c.borderStrong,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
    },
    shareText: { color: c.textBody, fontSize: 14, fontWeight: '700' },
  });
