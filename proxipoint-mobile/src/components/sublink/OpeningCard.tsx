import React from 'react';
import { ActivityIndicator, Image, Pressable, StyleSheet, Text, TouchableOpacity, View, useWindowDimensions } from 'react-native';
import { Bookmark, CalendarDays, Clock, MapPin, Share2, ShieldCheck } from 'lucide-react-native';
import { SportBall } from './SportBall';
import { openingPhoto } from './sportPhotos';
import { BRAND_COLORS } from '../../lib/brand';
import { cardActionLabel, cardBadge, facilityLine, feeChip, spotsLeft, sportTag, timeChip, type CardBadgeTone } from '../../lib/sublinkOpenings';
import { useThemedStyles, type ThemeColors } from '../../theme/ThemeContext';
import type { SportOpening } from '../../types/sublink';

interface Props {
  opening: SportOpening;
  now: number;
  /** "12 mi", or null when there's no location to measure from. */
  distance: string | null;
  claiming: boolean;
  onAction: () => void;
  saved: boolean;
  onToggleSave: () => void;
  onShare: () => void;
  /** Tapping the card itself (the map uses it to show the spot). */
  onPress?: () => void;
  /** Outlined, for the one picked on the map. */
  selected?: boolean;
}

/**
 * An opening as a photo card, used on Discover and on the map's list:
 *   photo (with SUB SPOT / NEW LEAGUE / PICKUP in the corner) | #Sport · division      📍 12 mi
 *                                                              | Title
 *                                                              | Facility · court
 *                                                              | [🕘 Tonight · 8:45 PM] [FREE] [Verified]
 *                                                              | [ Claim (1) ]   [Save] [Share]
 * The photo is the poster's own when there is one, else the sport's stock photo, else the sport's
 * icon on navy. Save and Share show their words on wide screens and are round icons on phones.
 */
export const OpeningCard: React.FC<Props> = ({
  opening,
  now,
  distance,
  claiming,
  onAction,
  saved,
  onToggleSave,
  onShare,
  onPress,
  selected = false,
}) => {
  const styles = useThemedStyles(makeStyles);
  const { width } = useWindowDimensions();
  const wide = width >= 600;
  const photo = openingPhoto(opening);
  const badge = cardBadge(opening);
  const time = timeChip(opening, now);
  const done = !!opening.claimed_by_me || spotsLeft(opening) === 0;
  const league = opening.opening_type === 'free_agent_roster';
  const TimeIcon = league ? CalendarDays : Clock;
  const actionLabel = cardActionLabel(opening);

  return (
    <Pressable
      style={[styles.card, selected && styles.cardSelected]}
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityLabel={onPress ? `${opening.title}. Show on the map` : undefined}
    >
      <View style={[styles.photo, { width: width < 400 ? 96 : 112 }]}>
        {photo ? (
          <Image source={photo} style={styles.photoImage} resizeMode="cover" accessibilityIgnoresInvertColors />
        ) : (
          <View style={styles.noPhoto}>
            <SportBall sport={opening.sport} size={52} cut={BRAND_COLORS.navy} />
          </View>
        )}
        <View style={[styles.badge, BADGE[badge.tone]]}>
          <Text style={[styles.badgeText, { color: BADGE_TEXT[badge.tone] }]} numberOfLines={1}>
            {badge.label}
          </Text>
        </View>
      </View>

      <View style={styles.body}>
        <View style={styles.row1}>
          <Text style={styles.tag} numberOfLines={1}>
            {sportTag(opening)}
          </Text>
          {distance ? (
            <View style={styles.distance}>
              <MapPin size={12} color={styles.distanceText.color} strokeWidth={2.4} />
              <Text style={styles.distanceText}>{distance}</Text>
            </View>
          ) : null}
        </View>

        <Text style={styles.title} numberOfLines={2}>
          {opening.title}
        </Text>
        <Text style={styles.facility} numberOfLines={1}>
          {facilityLine(opening)}
        </Text>

        <View style={styles.chips}>
          <View style={[styles.chip, time.soon && styles.chipSoon]}>
            <TimeIcon size={13} color={time.soon ? BRAND_COLORS.urgent : styles.chipText.color} strokeWidth={2.4} />
            <Text style={[styles.chipText, time.soon && styles.chipTextSoon]} numberOfLines={1}>
              {time.text}
            </Text>
          </View>
          <View style={[styles.chip, styles.feeChip]}>
            <Text style={styles.feeText} numberOfLines={1}>
              {feeChip(opening)}
            </Text>
          </View>
          {opening.facility.is_verified ? (
            <View style={styles.chip} accessibilityLabel="Verified league">
              <ShieldCheck size={13} color={styles.muted.color} strokeWidth={2.2} />
              <Text style={styles.verifiedText}>Verified</Text>
            </View>
          ) : null}
        </View>

        <View style={styles.buttons}>
          <TouchableOpacity
            style={[styles.action, wide && styles.actionWide, done && styles.actionDone]}
            onPress={onAction}
            disabled={done || claiming}
            accessibilityRole="button"
            accessibilityState={{ disabled: done || claiming, busy: claiming }}
            testID={`action-${opening.id}`}
          >
            {claiming ? (
              <ActivityIndicator size="small" color={BRAND_COLORS.navy} />
            ) : (
              <Text style={[styles.actionText, done && styles.actionDoneText]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.85}>
                {actionLabel}
              </Text>
            )}
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.outline, wide && styles.outlineWide, saved && styles.outlineOn]}
            onPress={onToggleSave}
            accessibilityRole="button"
            accessibilityLabel={saved ? 'Saved. Tap to remove' : 'Save'}
            accessibilityState={{ selected: saved }}
            hitSlop={4}
          >
            <Bookmark
              size={17}
              color={saved ? styles.savedIcon.color : styles.body2.color}
              fill={saved ? styles.savedIcon.color : 'transparent'}
              strokeWidth={2.2}
            />
            {wide ? <Text style={styles.outlineText}>{saved ? 'Saved' : 'Save'}</Text> : null}
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.outline, wide && styles.outlineWide]}
            onPress={onShare}
            accessibilityRole="button"
            accessibilityLabel="Share"
            hitSlop={4}
          >
            <Share2 size={17} color={styles.body2.color} strokeWidth={2.2} />
            {wide ? <Text style={styles.outlineText}>Share</Text> : null}
          </TouchableOpacity>
        </View>
      </View>
    </Pressable>
  );
};

/** Corner label colors: subs orange, league navy with lime, pickup lime with navy. */
const BADGE: Record<CardBadgeTone, { backgroundColor: string }> = {
  urgent: { backgroundColor: BRAND_COLORS.urgent },
  league: { backgroundColor: BRAND_COLORS.navy },
  pickup: { backgroundColor: BRAND_COLORS.lime },
};
const BADGE_TEXT: Record<CardBadgeTone, string> = {
  urgent: '#FFFFFF',
  league: BRAND_COLORS.lime,
  pickup: BRAND_COLORS.navy,
};

const BUTTON_H = 38;

const makeStyles = (c: ThemeColors) =>
  StyleSheet.create({
    muted: { color: c.textMuted },
    body2: { color: c.textBody },
    savedIcon: { color: c.accent },
    card: {
      flexDirection: 'row',
      gap: 12,
      padding: 10,
      borderRadius: 18,
      backgroundColor: c.surface,
      borderWidth: 1,
      borderColor: c.border,
      shadowColor: '#0F172A',
      shadowOpacity: 0.06,
      shadowRadius: 8,
      shadowOffset: { width: 0, height: 2 },
      elevation: 1,
    },
    cardSelected: { borderColor: c.accent, borderWidth: 2, padding: 9 },

    photo: { alignSelf: 'stretch', minHeight: 156, borderRadius: 12, overflow: 'hidden', backgroundColor: BRAND_COLORS.navy },
    photoImage: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, width: '100%', height: '100%' },
    noPhoto: { flex: 1, alignItems: 'center', justifyContent: 'center' },
    badge: {
      position: 'absolute',
      top: 7,
      left: 7,
      maxWidth: '88%',
      paddingHorizontal: 7,
      paddingVertical: 3,
      borderRadius: 999,
    },
    badgeText: { fontSize: 10, fontWeight: '900', letterSpacing: 0.5 },

    body: { flex: 1, minWidth: 0, paddingVertical: 2 },
    row1: { flexDirection: 'row', alignItems: 'center', gap: 6 },
    tag: { flex: 1, color: c.textMuted, fontSize: 13, fontWeight: '700' },
    distance: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 3,
      borderWidth: 1,
      borderColor: c.border,
      borderRadius: 999,
      paddingHorizontal: 7,
      paddingVertical: 2,
    },
    distanceText: { color: c.textBody, fontSize: 12, fontWeight: '700' },
    title: { marginTop: 4, color: c.text, fontSize: 17, fontWeight: '900', lineHeight: 22 },
    facility: { marginTop: 2, color: c.textSecondary, fontSize: 14 },

    chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 8 },
    chip: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      height: 26,
      paddingHorizontal: 8,
      borderRadius: 8,
      backgroundColor: c.surfaceDim,
      borderWidth: 1,
      borderColor: c.border,
    },
    chipSoon: { borderColor: BRAND_COLORS.urgent },
    chipText: { color: c.textBody, fontSize: 12, fontWeight: '800' },
    chipTextSoon: { color: BRAND_COLORS.urgent },
    feeChip: { backgroundColor: c.accentFill, borderColor: c.accentFill },
    feeText: { color: c.accent, fontSize: 12, fontWeight: '900' },
    verifiedText: { color: c.textMuted, fontSize: 12, fontWeight: '700' },

    buttons: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 10 },
    action: {
      flex: 1,
      height: BUTTON_H,
      paddingHorizontal: 10,
      borderRadius: 999,
      backgroundColor: BRAND_COLORS.lime, // lime CTA in both modes; navy text reads on it
      alignItems: 'center',
      justifyContent: 'center',
    },
    // Wide screens: the button sizes to its words, and Save and Share get theirs.
    actionWide: { flex: 0, minWidth: 108, paddingHorizontal: 18, marginRight: 'auto' },
    actionDone: { backgroundColor: c.accentFill },
    actionText: { color: BRAND_COLORS.navy, fontSize: 15, fontWeight: '900' },
    actionDoneText: { color: c.accent },
    outline: {
      width: BUTTON_H,
      height: BUTTON_H,
      borderRadius: BUTTON_H / 2,
      borderWidth: 1,
      borderColor: c.borderStrong,
      backgroundColor: c.surface,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
    },
    outlineWide: { width: undefined, paddingHorizontal: 14 },
    outlineOn: { borderColor: c.accent, backgroundColor: c.accentFill },
    outlineText: { color: c.text, fontSize: 14, fontWeight: '800' },
  });
