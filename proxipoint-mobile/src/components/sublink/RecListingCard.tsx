import React from 'react';
import { Image, Linking, Pressable, StyleSheet, Text, TouchableOpacity, View, useWindowDimensions } from 'react-native';
import { ExternalLink, MapPin, Navigation } from 'lucide-react-native';
import { SportBall } from './SportBall';
import { openingPhoto } from './sportPhotos';
import { BRAND_COLORS } from '../../lib/brand';
import { directionsUrl } from '../../lib/sublinkOpenings';
import { useThemedStyles, type ThemeColors } from '../../theme/ThemeContext';
import type { Facility, SportSlug } from '../../types/sublink';

interface Props {
  sport: SportSlug;
  /** Top-left label on the photo: "LEAGUE", "FREE AGENTS", "OPEN PLAY". */
  badge: string;
  /** Navy with lime for leagues, lime with navy for open play (as the opening cards). */
  tone: 'league' | 'pickup';
  /** "#Softball · Men's Rec" */
  tag: string;
  title: string;
  /** Facility, or the city when the league didn't name one. */
  where: string;
  /** The grey time block: two short lines. */
  timeTop: string;
  timeBottom: string;
  /** Bottom-left of the photo, e.g. "$500"; empty for none. */
  price: string;
  /** "12 mi", or null. */
  distance: string | null;
  /** The city's page: Sign up (leagues) or Details (open play). */
  url: string | null;
  actionLabel: string;
  facility: Facility | null;
  /** "Registration closes Fri", "Full · waitlist"; `soon` stands out. Null for none. */
  registration?: { text: string; soon: boolean } | null;
  /** On the map: tapping the card shows its spot, and the shown one is outlined. */
  onPress?: () => void;
  /** Tapping the photo (Discover: shows the listing on Explore Map). */
  onPhotoPress?: () => void;
  selected?: boolean;
}

/**
 * A rec department's listing (a league signup or an open play session), shaped like the opening
 * cards. Its button opens the city's own page: these are signed up for there, not claimed here.
 */
export const RecListingCard: React.FC<Props> = ({ sport, badge, tone, tag, title, where, timeTop, timeBottom, price, distance, url, actionLabel, facility, registration, onPress, onPhotoPress, selected }) => {
  const styles = useThemedStyles(makeStyles);
  const narrow = useWindowDimensions().width < 400;
  const photo = openingPhoto({ sport, photo_url: null, title, facility: facility ?? { name: where } });
  const open = (u: string) => void Linking.openURL(u).catch(() => undefined);

  return (
    <Pressable style={[styles.card, selected && styles.cardSelected]} onPress={onPress} disabled={!onPress} accessibilityRole={onPress ? 'button' : undefined}>
      <Pressable
        style={({ pressed }) => [styles.photo, { width: narrow ? 80 : 96 }, pressed && onPhotoPress ? styles.photoPressed : null]}
        onPress={onPhotoPress ?? onPress}
        disabled={!onPhotoPress && !onPress}
        accessibilityRole={onPhotoPress ? 'button' : undefined}
        accessibilityLabel={onPhotoPress ? `${title}. Show on Explore Map` : undefined}
      >
        {photo ? (
          <Image source={photo} style={styles.photoImage} resizeMode="cover" accessibilityIgnoresInvertColors />
        ) : (
          <View style={styles.noPhoto}>
            <SportBall sport={sport} size={44} cut={BRAND_COLORS.navy} />
          </View>
        )}
        <View style={[styles.badge, { backgroundColor: tone === 'league' ? BRAND_COLORS.navy : BRAND_COLORS.lime }]}>
          <Text style={[styles.badgeText, { color: tone === 'league' ? BRAND_COLORS.lime : BRAND_COLORS.navy }]} numberOfLines={1}>
            {badge}
          </Text>
        </View>
        {price ? (
          <View style={styles.price}>
            <Text style={styles.priceText}>{price}</Text>
          </View>
        ) : null}
      </Pressable>

      <View style={styles.body}>
        <View style={styles.row1}>
          <Text style={styles.tag} numberOfLines={1}>
            {tag}
          </Text>
          <View style={styles.spacer} />
          {distance ? (
            <View style={styles.distance}>
              <MapPin size={12} color={styles.distanceText.color} strokeWidth={2.4} />
              <Text style={styles.distanceText}>{distance}</Text>
            </View>
          ) : null}
        </View>
        <Text style={styles.title} numberOfLines={2}>
          {title}
        </Text>
        <Text style={styles.where} numberOfLines={1}>
          {where}
        </Text>
        {registration ? (
          <View style={[styles.registration, registration.soon && styles.registrationSoon]}>
            <Text style={[styles.registrationText, registration.soon && styles.registrationSoonText]} numberOfLines={1}>
              {registration.text}
            </Text>
          </View>
        ) : null}

        <View style={styles.bottom}>
          <View style={styles.time} accessibilityLabel={`${timeTop}, ${timeBottom}`}>
            <Text style={styles.timeText} numberOfLines={1}>
              {timeTop}
            </Text>
            <Text style={styles.timeText} numberOfLines={1}>
              {timeBottom}
            </Text>
          </View>
          <TouchableOpacity
            style={[styles.action, !url && styles.actionOff]}
            onPress={() => url && open(url)}
            disabled={!url}
            accessibilityRole="link"
            accessibilityLabel={url ? `${actionLabel} on the city's site` : 'No sign-up link listed'}
          >
            <Text style={styles.actionText} numberOfLines={1}>
              {actionLabel}
            </Text>
            <ExternalLink size={13} color={BRAND_COLORS.navy} strokeWidth={2.6} />
          </TouchableOpacity>
          {facility ? (
            <TouchableOpacity
              style={styles.round}
              onPress={() => open(directionsUrl(facility))}
              accessibilityRole="link"
              accessibilityLabel={`Directions to ${facility.name}`}
              hitSlop={4}
            >
              <Navigation size={15} color={styles.body2.color} strokeWidth={2.3} />
            </TouchableOpacity>
          ) : null}
        </View>
      </View>
    </Pressable>
  );
};

const makeStyles = (c: ThemeColors) =>
  StyleSheet.create({
    body2: { color: c.textBody },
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
    where: { marginTop: 1, color: c.textSecondary, fontSize: 13 },
    registration: { alignSelf: 'flex-start', maxWidth: '100%', marginTop: 5, paddingHorizontal: 7, paddingVertical: 2, borderRadius: 999, backgroundColor: c.surfaceDim },
    registrationSoon: { backgroundColor: BRAND_COLORS.navy },
    registrationText: { color: c.textBody, fontSize: 11.5, fontWeight: '800' },
    registrationSoonText: { color: BRAND_COLORS.lime },
    bottom: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 8 },
    time: { flexShrink: 0, paddingHorizontal: 7, paddingVertical: 4, borderRadius: 8, backgroundColor: c.surfaceDim },
    timeText: { color: c.textBody, fontSize: 11.5, lineHeight: 15, fontWeight: '800' },
    action: {
      marginLeft: 'auto',
      flexShrink: 1,
      minWidth: 0,
      height: 34,
      paddingHorizontal: 12,
      borderRadius: 999,
      backgroundColor: BRAND_COLORS.lime,
      flexDirection: 'row',
      gap: 5,
      alignItems: 'center',
      justifyContent: 'center',
    },
    actionOff: { opacity: 0.45 },
    actionText: { color: BRAND_COLORS.navy, fontSize: 14, fontWeight: '900', textAlign: 'center' },
    round: {
      flexShrink: 0,
      width: 32,
      height: 32,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: c.borderStrong,
      backgroundColor: c.surface,
      alignItems: 'center',
      justifyContent: 'center',
    },
  });
