import React, { useEffect, useMemo, useState } from 'react';
import { Alert, FlatList, Share, StyleSheet, Text, View } from 'react-native';
import { DiscoverAppHeader } from '../components/sublink/DiscoverAppHeader';
import { OpeningListCard } from '../components/sublink/OpeningListCard';
import { TopFilterHeader } from '../components/sublink/TopFilterHeader';
import { URGENT_CARD_WIDTH, UrgentSubCarouselCard } from '../components/sublink/UrgentSubCarouselCard';
import { useNavBarHeight } from '../components/discovery/BottomNavBar';
import {
  distanceMeters,
  localDateKey,
  listOpenings,
  openingShareText,
  openingShareUrl,
  urgentOpenings,
} from '../lib/sublinkOpenings';
import { formatDistanceIn, useUnits } from '../lib/units';
import { claimErrorMessage, USES_SAMPLE_DATA } from '../services/sublinkApi';
import { useOpeningsStore } from '../stores/useOpeningsStore';
import { useThemedStyles, type ThemeColors } from '../theme/ThemeContext';
import type { OpeningSegment, SportOpening } from '../types/sublink';

interface Props {
  /** Where "near" is measured from: Discover's place (Near me, home, or a picked city). */
  center: { latitude: number; longitude: number };
  /** "Near me" or a city name. */
  placeLabel: string;
  /** Pick a different area (the same city picker the rest of the app uses). */
  onPickLocation: () => void;
  /** Explore Map, zoomed to show these spots. */
  onOpenMap: (fit?: Array<{ latitude: number; longitude: number }>) => void;
  /** The top bar: alerts bell (with unread count) and your avatar, which opens Profile. */
  unreadAlerts: number;
  onOpenAlerts: () => void;
  avatarUri: string | null;
  displayName: string;
  onOpenProfile: () => void;
}

/** The list's heading for each tab. */
const LIST_TITLE: Record<OpeningSegment, string> = {
  all: 'OPEN SUB SPOTS & PICKUP RUNS',
  sub: 'OPEN SUB SPOTS',
  league: 'FREE-AGENT ROSTERS',
  pickup: 'PICKUP RUNS',
};

/**
 * SubLink's Discover: the top bar (DiscoverAppHeader, stays put), then, scrolling, the filters
 * (TopFilterHeader: sports, tabs, days, area), URGENT SUBS NEEDED (TONIGHT) as a carousel on the
 * All and Sub Spots tabs, then the list. Replaces ProxiPoint's feed (DiscoverFeedScreen, kept as is)
 * when FEATURES.sublinkDiscover is on.
 */
export const SubLinkDiscoverScreen: React.FC<Props> = ({
  center,
  placeLabel,
  onPickLocation,
  onOpenMap,
  unreadAlerts,
  onOpenAlerts,
  avatarUri,
  displayName,
  onOpenProfile,
}) => {
  const styles = useThemedStyles(makeStyles);
  const units = useUnits();
  const navHeight = useNavBarHeight();
  const { openings, loading, loadError, filters, claiming, load, setFilters, claim } = useOpeningsStore();
  const [now, setNow] = useState(() => Date.now());
  const [searchOpen, setSearchOpen] = useState(false);
  const showSearch = searchOpen || !!filters.query;

  // Load for this area; reload when the area moves.
  useEffect(() => {
    void load(center);
  }, [center.latitude, center.longitude, load]);

  // Countdowns tick every 30 seconds.
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(timer);
  }, []);

  const urgent = useMemo(() => urgentOpenings(openings, filters, center, now), [openings, filters, center, now]);
  const list = useMemo(() => listOpenings(openings, filters, center, now), [openings, filters, center, now]);
  const mapCount = urgent.length + list.length;
  // The urgent row is for tonight's subs: only on All and Sub Spots, and only for today (or any day).
  const showUrgent =
    (filters.segment === 'all' || filters.segment === 'sub') && (filters.day == null || filters.day === localDateKey(now));


  const onClaim = async (o: SportOpening) => {
    const error = await claim(o.id);
    if (error) Alert.alert("Spot not claimed", claimErrorMessage(error));
  };

  const onShare = (o: SportOpening) => {
    void Share.share({ message: openingShareText(o, now), url: openingShareUrl(o.id), title: o.title });
  };

  const distanceOf = (o: SportOpening) => formatDistanceIn(distanceMeters(center, o.facility), units);

  const header = (
    <View>
      <TopFilterHeader
        filters={filters}
        setFilters={setFilters}
        placeLabel={placeLabel}
        onPickLocation={onPickLocation}
        count={mapCount}
        onOpenMap={() => onOpenMap([...urgent, ...list].map((o) => o.facility))}
        now={now}
        searchOpen={showSearch}
      />

      {USES_SAMPLE_DATA ? <Text style={styles.sampleNote}>Sample openings for now. Live posts arrive with SubLink's server.</Text> : null}
      {loadError ? <Text style={styles.error}>Couldn't load openings. Pull down to try again.</Text> : null}

      {/* URGENT SUBS NEEDED (TONIGHT) */}
      {showUrgent ? <Text style={styles.section}>URGENT SUBS NEEDED (TONIGHT)</Text> : null}
      {!showUrgent ? null : urgent.length ? (
        <FlatList
          data={urgent}
          keyExtractor={(o) => o.id}
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.carousel}
          snapToInterval={URGENT_CARD_WIDTH + 12}
          decelerationRate="fast"
          renderItem={({ item }) => (
            <UrgentSubCarouselCard
              opening={item}
              now={now}
              claiming={!!claiming[item.id]}
              onClaim={() => void onClaim(item)}
              onShare={() => onShare(item)}
            />
          )}
        />
      ) : (
        <Text style={styles.empty}>{loading ? 'Looking for subs needed tonight…' : 'No urgent subs needed nearby right now.'}</Text>
      )}

      <Text style={styles.section}>{LIST_TITLE[filters.segment]}</Text>
    </View>
  );

  return (
    <View style={styles.screen}>
      <DiscoverAppHeader
        searchOpen={showSearch}
        onToggleSearch={() => {
          // Closing search also clears it, so nothing stays hidden behind a closed field.
          if (showSearch) setFilters({ query: '' });
          setSearchOpen(!showSearch);
        }}
        unreadAlerts={unreadAlerts}
        onOpenAlerts={onOpenAlerts}
        avatarUri={avatarUri}
        displayName={displayName}
        onOpenProfile={onOpenProfile}
      />
      <FlatList
        data={list}
        keyExtractor={(o) => o.id}
        ListHeaderComponent={header}
        contentContainerStyle={[styles.content, { paddingBottom: navHeight + 24 }]}
        ItemSeparatorComponent={() => <View style={{ height: 10 }} />}
        refreshing={loading && openings.length > 0}
        onRefresh={() => void load(center)}
        keyboardShouldPersistTaps="handled"
        renderItem={({ item }) => (
          <View style={styles.listItem}>
            <OpeningListCard
              opening={item}
              now={now}
              distance={distanceOf(item)}
              claiming={!!claiming[item.id]}
              onAction={() => void onClaim(item)}
            />
          </View>
        )}
        ListEmptyComponent={
          loading ? null : (
            <Text style={[styles.empty, styles.listItem]}>
              Nothing open for these filters. Try another day, another tab, or Any distance.
            </Text>
          )
        }
      />

    </View>
  );
};

const makeStyles = (c: ThemeColors) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: c.base },
    content: { paddingTop: 4 },
    sampleNote: { marginHorizontal: 16, marginTop: 10, color: c.textFaint, fontSize: 12 },
    error: { marginHorizontal: 16, marginTop: 8, color: c.red, fontSize: 13 },
    section: {
      marginTop: 22,
      marginBottom: 10,
      marginHorizontal: 16,
      color: c.textMuted,
      fontSize: 12,
      fontWeight: '900',
      letterSpacing: 1.2,
    },
    carousel: { gap: 12, paddingHorizontal: 16 },
    empty: { marginHorizontal: 16, color: c.textMuted, fontSize: 14 },
    listItem: { marginHorizontal: 16 },
  });
