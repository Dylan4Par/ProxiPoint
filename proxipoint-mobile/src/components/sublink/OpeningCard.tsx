import React from 'react';
import { ActivityIndicator, Image, Linking, Pressable, StyleSheet, Text, TouchableOpacity, View, useWindowDimensions } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { MapPin, Navigation, Share2 } from 'lucide-react-native';
import { SportBall } from './SportBall';
import { openingPhoto } from './sportPhotos';
import { BRAND_COLORS } from '../../lib/brand';
import { cardActionLabel, cardBadge, directionsUrl, facilityLine, photoPrice, spotsLeft, sportTag, timeChip, type CardBadgeTone } from '../../lib/sublinkOpenings';
import { useThemedStyles, type ThemeColors } from '../../theme/ThemeContext';
import type { SportOpening } from '../../types/sublink';

interface Props {
  opening: SportOpening;
  now: number;
  /** "12 mi", or null when there's no location to measure from. */
  distance: string | null;
  claiming: boolean;
  /** Claim / Join: opens the join screen. */
  onAction: () => void;
  onShare: () => void;
  /** Tapping the card itself (the map uses it to show the spot). */
  onPress?: () => void;
  /** Tapping the photo: opens the opening's details (the join screen). */
  onPhotoPress?: () => void;
  /** Outlined, for the one picked on the map. */
  selected?: boolean;
}

/**
 * An opening as a compact photo card, used on Discover and on the map's list:
 *   [photo: URGENT SUB / NEW LEAGUE / PICKUP top-left, price bottom-left]
 *   #Sport · division (✓ verified)                          📍 14 mi
 *   Title
 *   Facility · court
 *   [In 1h 42m / 11:30 PM]          [ Claim (1) ]  (directions) (share)
 * Tapping the photo opens the details (the join screen). The photo is as tall as the text
 * beside it. On phones under 400 dp the photo is narrower, the
 * round buttons smaller, and the main button drops its count ("Claim"); the join screen has it.
 */
export const OpeningCard: React.FC<Props> = ({
  opening,
  now,
  distance,
  claiming,
  onAction,
  onShare,
  onPress,
  onPhotoPress,
  selected = false,
}) => {
  const styles = useThemedStyles(makeStyles);
  const narrow = useWindowDimensions().width < 400;
  const photo = openingPhoto(opening);
  const badge = cardBadge(opening);
  const time = timeChip(opening, now);
  const done = !!opening.claimed_by_me || spotsLeft(opening) === 0;
  const round = narrow ? 30 : 32;
  const roundStyle = { width: round, height: round, borderRadius: round / 2 };

  return (
    <Pressable
      style={[styles.card, selected && styles.cardSelected]}
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityLabel={onPress ? `${opening.title}. Show on the map` : undefined}
    >
      <Pressable
        style={({ pressed }) => [styles.photo, { width: narrow ? 80 : 96 }, pressed && onPhotoPress ? styles.photoPressed : null]}
        onPress={onPhotoPress}
        disabled={!onPhotoPress}
        accessibilityRole={onPhotoPress ? 'button' : undefined}
        accessibilityLabel={onPhotoPress ? `${opening.title}. Open details` : undefined}
        hitSlop={4}
      >
        {photo ? (
          <Image source={photo} style={styles.photoImage} resizeMode="cover" accessibilityIgnoresInvertColors />
        ) : (
          <View style={styles.noPhoto}>
            <SportBall sport={opening.sport} size={44} cut={BRAND_COLORS.navy} />
          </View>
        )}
        <View style={[styles.badge, BADGE[badge.tone]]}>
          <Text style={[styles.badgeText, { color: BADGE_TEXT[badge.tone] }]} numberOfLines={1}>
            {badge.label}
          </Text>
        </View>
        <View style={styles.price}>
          <Text style={styles.priceText}>{photoPrice(opening)}</Text>
        </View>
      </Pressable>

      <View style={styles.body}>
        <View style={styles.row1}>
          <Text style={styles.tag} numberOfLines={1}>
            {sportTag(opening)}
          </Text>
          {opening.facility.is_verified ? <VerifiedMark color={styles.verified.color} /> : null}
          <View style={styles.spacer} />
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

        <View style={styles.bottom}>
          <View style={[styles.time, time.soon && styles.timeSoon]} accessibilityLabel={`${time.top}, ${time.bottom}`}>
            <Text style={[styles.timeText, time.soon && styles.timeTextSoon]} numberOfLines={1}>
              {time.top}
            </Text>
            <Text style={[styles.timeText, time.soon && styles.timeTextSoon]} numberOfLines={1}>
              {time.bottom}
            </Text>
          </View>
          <TouchableOpacity
            style={[styles.action, done && styles.actionDone]}
            onPress={onAction}
            disabled={claiming}
            accessibilityRole="button"
            accessibilityLabel={cardActionLabel(opening)}
            accessibilityState={{ busy: claiming }}
            testID={`action-${opening.id}`}
          >
            {claiming ? (
              <ActivityIndicator size="small" color={BRAND_COLORS.navy} />
            ) : (
              <Text style={[styles.actionText, done && styles.actionDoneText]} numberOfLines={1}>
                {cardActionLabel(opening, narrow)}
              </Text>
            )}
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.round, roundStyle]}
            onPress={() => void Linking.openURL(directionsUrl(opening.facility)).catch(() => undefined)}
            accessibilityRole="link"
            accessibilityLabel={`Directions to ${opening.facility.name}`}
            hitSlop={4}
          >
            <Navigation size={15} color={styles.body2.color} strokeWidth={2.3} />
          </TouchableOpacity>
          <TouchableOpacity style={[styles.round, roundStyle]} onPress={onShare} accessibilityRole="button" accessibilityLabel="Share" hitSlop={4}>
            <Share2 size={16} color={styles.body2.color} strokeWidth={2.2} />
          </TouchableOpacity>
        </View>
      </View>
    </Pressable>
  );
};

/** A filled green shield with a white check: the facility is verified. */
const VerifiedMark: React.FC<{ color: string }> = ({ color }) => (
  <View accessible accessibilityLabel="Verified" style={{ marginLeft: 4 }}>
    <Svg width={16} height={16} viewBox="0 0 24 24">
      <Path
        d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"
        fill={color}
      />
      <Path d="m9 12 2 2 4-4" stroke="#FFFFFF" strokeWidth={2.6} fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  </View>
);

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

const ACTION_H = 34;

const makeStyles = (c: ThemeColors) =>
  StyleSheet.create({
    body2: { color: c.textBody },
    verified: { color: c.greenBright },
    card: {
      flexDirection: 'row',
      gap: 10,
      padding: 8,
      borderRadius: 16,
      backgroundColor: c.surface,
      borderWidth: 1,
      borderColor: c.border,
      shadowColor: '#0F172A',
      shadowOpacity: 0.06,
      shadowRadius: 8,
      shadowOffset: { width: 0, height: 2 },
      elevation: 1,
    },
    cardSelected: { borderColor: c.accent, borderWidth: 2, padding: 7 },

    // As tall as the text beside it (no minimum), so there's no blank space under the buttons.
    photo: { alignSelf: 'stretch', borderRadius: 12, overflow: 'hidden', backgroundColor: BRAND_COLORS.navy },
    photoPressed: { opacity: 0.8 },
    photoImage: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, width: '100%', height: '100%' },
    noPhoto: { flex: 1, alignItems: 'center', justifyContent: 'center' },
    badge: { position: 'absolute', top: 6, left: 6, maxWidth: '90%', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 999 },
    badgeText: { fontSize: 9.5, fontWeight: '900', letterSpacing: 0.4 },
    price: {
      position: 'absolute',
      left: 6,
      bottom: 6,
      paddingHorizontal: 6,
      paddingVertical: 2,
      borderRadius: 6,
      backgroundColor: 'rgba(1, 21, 48, 0.72)',
    },
    priceText: { color: '#FFFFFF', fontSize: 10.5, fontWeight: '900' },

    body: { flex: 1, minWidth: 0, paddingVertical: 2 },
    row1: { flexDirection: 'row', alignItems: 'center' },
    tag: { flexShrink: 1, color: c.textMuted, fontSize: 12.5, fontWeight: '700' },
    spacer: { flex: 1, minWidth: 6 },
    distance: {
      flexShrink: 0,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 3,
      borderWidth: 1,
      borderColor: c.border,
      borderRadius: 999,
      paddingHorizontal: 7,
      paddingVertical: 1,
    },
    distanceText: { color: c.textBody, fontSize: 12, fontWeight: '700' },
    title: { marginTop: 4, color: c.text, fontSize: 16, fontWeight: '900', lineHeight: 21 },
    facility: { marginTop: 1, color: c.textSecondary, fontSize: 13 },

    bottom: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 8 },
    time: { flexShrink: 0, paddingHorizontal: 7, paddingVertical: 4, borderRadius: 8, backgroundColor: c.surfaceDim },
    timeSoon: { backgroundColor: 'rgba(249, 115, 22, 0.12)' },
    timeText: { color: c.textBody, fontSize: 11.5, lineHeight: 15, fontWeight: '800' },
    timeTextSoon: { color: BRAND_COLORS.urgent },
    action: {
      marginLeft: 'auto',
      flexShrink: 1,
      minWidth: 0,
      height: ACTION_H,
      paddingHorizontal: 12,
      borderRadius: 999,
      backgroundColor: BRAND_COLORS.lime, // lime CTA in both modes; navy text reads on it
      alignItems: 'center',
      justifyContent: 'center',
    },
    actionDone: { backgroundColor: c.accentFill },
    actionText: { color: BRAND_COLORS.navy, fontSize: 14, fontWeight: '900', textAlign: 'center' },
    actionDoneText: { color: c.accent },
    round: {
      flexShrink: 0,
      borderWidth: 1,
      borderColor: c.borderStrong,
      backgroundColor: c.surface,
      alignItems: 'center',
      justifyContent: 'center',
    },
  });
