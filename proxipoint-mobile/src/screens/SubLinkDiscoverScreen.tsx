import React, { useMemo, useState } from 'react';
import { FlatList, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { DiscoverAppHeader } from '../components/sublink/DiscoverAppHeader';
import { OpeningCard } from '../components/sublink/OpeningCard';
import { OpeningJoinSheet } from '../components/sublink/OpeningJoinSheet';
import { RecListingCard } from '../components/sublink/RecListingCard';
import { TopFilterHeader } from '../components/sublink/TopFilterHeader';
import { URGENT_CARD_WIDTH, UrgentSubCarouselCard } from '../components/sublink/UrgentSubCarouselCard';
import { useOpeningsView } from '../components/sublink/useOpeningsView';
import { useNavBarHeight } from '../components/discovery/BottomNavBar';
import { clock24, leagueBadge, leagueFee, leagueTag, leagueWhere, seasonDates, visibleLeagues, visibleRecPickups } from '../lib/recListings';
import { clockLabel, dayLabel, distanceMeters, localDateKey, sportName } from '../lib/sublinkOpenings';
import { formatDistanceIn, useUnits } from '../lib/units';
import { useThemedStyles, type ThemeColors } from '../theme/ThemeContext';
import type { Facility, OpeningSegment } from '../types/sublink';

interface Props {
  /** Where "near" is measured from: Discover's place (Near me, home, or a picked city). */
  center: { latitude: number; longitude: number };
  /** "Near me" or a city name. */
  placeLabel: string;
  /** Pick a different area (the same city picker the rest of the app uses). */
  onPickLocation: () => void;
  /** Explore Map, zoomed to show these spots. */
  onOpenMap: (fit?: Array<{ latitude: number; longitude: number }>) => void;
  /** The top bar: alerts bell (with unread count) and Settings. */
  unreadAlerts: number;
  onOpenAlerts: () => void;
  onOpenSettings: () => void;
}

/** Rec listings shown before "Show more". */
const REC_PAGE = 15;
const WEEKDAY_SHORT = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];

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
  onOpenSettings,
}) => {
  const styles = useThemedStyles(makeStyles);
  const navHeight = useNavBarHeight();
  const { openings, leagues, recPickups, loading, loadError, filters, claiming, saved, load, setFilters, toggleSave, now, urgent, list, onShare, distanceOf, joining, openJoin, closeJoin, join } =
    useOpeningsView(center);
  const units = useUnits();
  const recDistance = (f: Facility | null) => (f ? formatDistanceIn(distanceMeters(center, f), units) : null);
  // Rec departments' leagues (League tab) and open play (Pickup tab): signed up for on the city's page.
  const shownLeagues = useMemo(
    () => (filters.segment === 'league' || filters.segment === 'all' ? visibleLeagues(leagues, filters, center) : []),
    [leagues, filters, center],
  );
  const shownPickups = useMemo(
    () => (filters.segment === 'pickup' || filters.segment === 'all' ? visibleRecPickups(recPickups, filters, center, now) : []),
    [recPickups, filters, center, now],
  );
  // How many of each list show before "Show more" (All shows a few of each).
  const page = filters.segment === 'all' ? 5 : REC_PAGE;
  const [leaguesShown, setLeaguesShown] = useState<number | null>(null);
  const [pickupsShown, setPickupsShown] = useState<number | null>(null);
  const leagueLimit = leaguesShown ?? page;
  const pickupLimit = pickupsShown ?? page;
  const [searchOpen, setSearchOpen] = useState(false);
  const showSearch = searchOpen || !!filters.query;

  const mapCount = urgent.length + list.length;
  // The urgent row is for tonight's subs: only on All and Sub Spots, and only for today (or any day).
  const showUrgent =
    (filters.segment === 'all' || filters.segment === 'sub') && (filters.day == null || filters.day === localDateKey(now));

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
              onClaim={() => openJoin(item)}
              onShare={() => onShare(item)}
            />
          )}
        />
      ) : (
        <Text style={styles.empty}>{loading ? 'Looking for subs needed tonight…' : 'No urgent subs needed nearby right now.'}</Text>
      )}

      {/* Rec centers' open play (Pickup and All tabs): the city's page has the details. */}
      {shownPickups.length ? (
        <>
          <Text style={styles.section}>REC CENTER OPEN PLAY</Text>
          <Text style={styles.sectionNote}>Drop-in sessions run by city rec centers. Check the city's page before you go.</Text>
          {shownPickups.slice(0, pickupLimit).map((p) => (
            <View key={p.id} style={[styles.listItem, styles.recItem]}>
              <RecListingCard
                sport={p.sport}
                badge="OPEN PLAY"
                tone="pickup"
                tag={`#${sportName(p.sport).replace(/\s+/g, '')}`}
                title={p.title}
                where={p.facility.name}
                timeTop={dayLabel(p.starts_at, now)}
                timeBottom={clockLabel(p.starts_at)}
                price=""
                distance={recDistance(p.facility)}
                url={p.source_url}
                actionLabel="Details"
                facility={p.facility}
              />
            </View>
          ))}
          <ShowMore total={shownPickups.length} limit={pickupLimit} onMore={() => setPickupsShown(pickupLimit + REC_PAGE)} styles={styles} />
        </>
      ) : null}

      {/* Rec departments' leagues (League and All tabs): signed up for on the city's page. */}
      {shownLeagues.length ? (
        <>
          <Text style={styles.section}>LEAGUE SIGNUPS</Text>
          <Text style={styles.sectionNote}>From city rec departments. Sign up on the city's site.</Text>
          {shownLeagues.slice(0, leagueLimit).map((l) => (
            <View key={l.id} style={[styles.listItem, styles.recItem]}>
              <RecListingCard
                sport={l.sport}
                badge={leagueBadge(l)}
                tone="league"
                tag={leagueTag(l)}
                title={l.league_name}
                where={[leagueWhere(l), seasonDates(l)].filter(Boolean).join(' · ')}
                timeTop={WEEKDAY_SHORT[l.day_of_week] ?? ''}
                timeBottom={clock24(l.start_time)}
                price={leagueFee(l).replace(/ (per team|free agent)$/, '')}
                distance={recDistance(l.facility)}
                url={l.source_url}
                actionLabel="Sign up"
                facility={l.facility}
              />
            </View>
          ))}
          <ShowMore total={shownLeagues.length} limit={leagueLimit} onMore={() => setLeaguesShown(leagueLimit + REC_PAGE)} styles={styles} />
        </>
      ) : null}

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
        onOpenSettings={onOpenSettings}
      />
      <FlatList
        data={list}
        keyExtractor={(o) => o.id}
        ListHeaderComponent={header}
        contentContainerStyle={[styles.content, { paddingBottom: navHeight + 24 }]}
        ItemSeparatorComponent={() => <View style={{ height: 12 }} />}
        refreshing={loading && openings.length > 0}
        onRefresh={() => void load(center)}
        keyboardShouldPersistTaps="handled"
        renderItem={({ item }) => (
          <View style={styles.listItem}>
            <OpeningCard
              opening={item}
              now={now}
              distance={distanceOf(item)}
              claiming={!!claiming[item.id]}
              onAction={() => openJoin(item)}
              onShare={() => onShare(item)}
            />
          </View>
        )}
        ListEmptyComponent={
          loading ? null : (
            <Text style={[styles.empty, styles.listItem]}>
              {filters.segment === 'league' && shownLeagues.length
                ? 'No free-agent rosters posted near you yet.'
                : filters.segment === 'pickup' && shownPickups.length
                  ? 'No pickup runs posted near you yet.'
                  : filters.segment === 'all' && (shownLeagues.length || shownPickups.length)
                    ? 'No sub spots or pickup runs posted near you yet.'
                    : openings.length === 0 && !loadError
                    ? 'No openings posted near you yet. When captains and leagues post subs, roster spots and pickup runs, they show up here.'
                    : 'Nothing open for these filters. Try another day, another tab, or Any distance.'}
            </Text>
          )
        }
      />

      {joining ? (
        <OpeningJoinSheet
          key={joining.id}
          opening={joining}
          now={now}
          claiming={!!claiming[joining.id]}
          saved={!!saved[joining.id]}
          onToggleSave={() => toggleSave(joining.id)}
          onShare={() => onShare(joining)}
          onJoin={(waiverVersion) => join(joining, waiverVersion)}
          onClose={closeJoin}
        />
      ) : null}
    </View>
  );
};

/** "Show 15 more of 22" under a rec list, when there are more. */
const ShowMore: React.FC<{ total: number; limit: number; onMore: () => void; styles: ReturnType<typeof makeStyles> }> = ({ total, limit, onMore, styles }) =>
  total > limit ? (
    <TouchableOpacity style={styles.more} onPress={onMore} accessibilityRole="button">
      <Text style={styles.moreText}>
        Show {Math.min(REC_PAGE, total - limit)} more of {total - limit}
      </Text>
    </TouchableOpacity>
  ) : null;

const makeStyles = (c: ThemeColors) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: c.base },
    content: { paddingTop: 4 },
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
    recItem: { marginBottom: 12 },
    sectionNote: { marginHorizontal: 16, marginTop: -4, marginBottom: 10, color: c.textMuted, fontSize: 12.5 },
    more: { alignSelf: 'center', marginBottom: 6, paddingHorizontal: 16, paddingVertical: 10, borderRadius: 999, borderWidth: 1, borderColor: c.border },
    moreText: { color: c.textBody, fontSize: 13, fontWeight: '800' },
  });
