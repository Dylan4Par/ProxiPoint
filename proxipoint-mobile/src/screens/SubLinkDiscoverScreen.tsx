import React, { useEffect, useMemo, useState } from 'react';
import { FlatList, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { DiscoverAppHeader } from '../components/sublink/DiscoverAppHeader';
import { OpeningCard } from '../components/sublink/OpeningCard';
import { OpeningJoinSheet } from '../components/sublink/OpeningJoinSheet';
import { LeagueCard, PickupCard } from '../components/sublink/recCards';
import { TeamOpeningRow, TeamsNeedStrip } from '../components/sublink/TeamOpeningCard';
import { visibleTeamOpenings } from '../lib/teamOpenings';
import { useTeamOpeningsStore, type TeamsFocus } from '../stores/useTeamOpeningsStore';
import { TopFilterHeader } from '../components/sublink/TopFilterHeader';
import { URGENT_CARD_WIDTH, UrgentSubCarouselCard } from '../components/sublink/UrgentSubCarouselCard';
import { useOpeningsView } from '../components/sublink/useOpeningsView';
import { useNavBarHeight } from '../components/discovery/BottomNavBar';
import { recForTab } from '../lib/recListings';
import { distanceMeters, localDateKey } from '../lib/sublinkOpenings';
import { formatDistanceIn, useUnits } from '../lib/units';
import { useThemedStyles, type ThemeColors } from '../theme/ThemeContext';
import type { Facility, OpeningSegment } from '../types/sublink';

interface Props {
  /** Where "near" is measured from: Discover's place (Near me, home, or a picked city). */
  center: { latitude: number; longitude: number };
  /** "Near me" or a city name. */
  placeLabel: string;
  /** The area's own name for the top bar pill (the city you're in when it's Near me). */
  areaName: string;
  /** Pick a different area (the same city picker the rest of the app uses). */
  onPickLocation: () => void;
  /** Explore Map, zoomed to show these spots. */
  onOpenMap: (fit?: Array<{ latitude: number; longitude: number }>) => void;
  /** Explore Map with this rec listing picked (its place in the middle, its card first). */
  onShowOnMap: (listing: { id: string; facility: Facility }) => void;
  /** The Teams page's "Teams looking for players", for one league or one request (or all). */
  onOpenTeams: (focus: TeamsFocus) => void;
  /** The top bar: alerts bell (with unread count) and Settings. */
  unreadAlerts: number;
  onOpenAlerts: () => void;
  onOpenSettings: () => void;
}

/** Rec listings shown before "Show more". */
const REC_PAGE = 15;

/** The list's heading for each tab. */
const LIST_TITLE: Record<OpeningSegment, string> = {
  all: 'OPEN SUB SPOTS & PICKUP RUNS',
  sub: 'OPEN SUB SPOTS',
  league: 'FREE-AGENT ROSTERS',
  pickup: 'PICKUP RUNS',
  tournament: 'TOURNAMENTS',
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
  areaName,
  onPickLocation,
  onOpenMap,
  onShowOnMap,
  onOpenTeams,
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
  // Rec departments' open play (Pickup, All) and leagues (League, All): signed up for on the city's page.
  const { leagues: shownLeagues, pickups: shownPickups } = useMemo(
    () => recForTab(leagues, recPickups, filters, center, now),
    [leagues, recPickups, filters, center, now],
  );
  // Teams looking for players (Need Players) around Discover's place: the league cards' badges and
  // their own section, both opening the Teams page.
  const teamOpenings = useTeamOpeningsStore((st) => st.openings);
  useEffect(() => {
    void useTeamOpeningsStore.getState().load({ latitude: center.latitude, longitude: center.longitude });
  }, [center.latitude, center.longitude]);
  const shownTeamOpenings = useMemo(
    () => (filters.segment === 'all' || filters.segment === 'league' ? visibleTeamOpenings(teamOpenings, filters) : []),
    [teamOpenings, filters],
  );
  // How many of each list show before "Show more" (All shows a few of each).
  const page = filters.segment === 'all' ? 5 : REC_PAGE;
  const [leaguesShown, setLeaguesShown] = useState<number | null>(null);
  const [pickupsShown, setPickupsShown] = useState<number | null>(null);
  const leagueLimit = leaguesShown ?? page;
  const pickupLimit = pickupsShown ?? page;
  const [searchOpen, setSearchOpen] = useState(false);
  const showSearch = searchOpen || !!filters.query;

  // The map shows the openings and the rec listings that have a place.
  const recPlaces = [...shownPickups.map((p) => p.facility), ...shownLeagues.flatMap((l) => (l.facility ? [l.facility] : []))];
  const mapCount = urgent.length + list.length + recPlaces.length;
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
        onOpenMap={() => onOpenMap([...[...urgent, ...list].map((o) => o.facility), ...recPlaces])}
        now={now}
        searchOpen={showSearch}
      />

      {loadError ? <Text style={styles.error}>Couldn't load openings. Pull down to try again.</Text> : null}

      {/* URGENT SUBS NEEDED (TONIGHT): only when there's at least one (no heading or note otherwise). */}
      {showUrgent && urgent.length ? (
        <>
          <Text style={styles.section}>URGENT SUBS NEEDED (TONIGHT)</Text>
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
        </>
      ) : null}

      {/* Rec centers' open play (Pickup and All tabs): the city's page has the details. */}
      {shownPickups.length ? (
        <>
          <Text style={styles.section}>OPEN PLAY</Text>
          {shownPickups.slice(0, pickupLimit).map((p) => (
            <View key={p.id} style={[styles.listItem, styles.recItem]}>
              <PickupCard
                pickup={p}
                now={now}
                distance={recDistance(p.facility)}
                onPhotoPress={() => onShowOnMap({ id: `pickup-${p.id}`, facility: p.facility })}
              />
            </View>
          ))}
          <ShowMore total={shownPickups.length} limit={pickupLimit} onMore={() => setPickupsShown(pickupLimit + REC_PAGE)} styles={styles} />
        </>
      ) : null}

      {/* Teams looking for players (All and League tabs): asking to join happens on the Teams page. */}
      {shownTeamOpenings.length ? (
        <>
          <Text style={styles.section}>TEAMS LOOKING FOR PLAYERS</Text>
          {shownTeamOpenings.slice(0, 3).map((o) => (
            <View key={o.id} style={[styles.listItem, styles.recItem]}>
              <TeamOpeningRow opening={o} distance={formatDistanceIn(o.distanceM, units)} onPress={() => onOpenTeams({ openingId: o.id })} />
            </View>
          ))}
          {shownTeamOpenings.length > 3 ? (
            <TouchableOpacity onPress={() => onOpenTeams(null)} accessibilityRole="button" style={styles.listItem}>
              <Text style={styles.teamNeedMore}>{`See all ${shownTeamOpenings.length} on the Teams page`}</Text>
            </TouchableOpacity>
          ) : null}
        </>
      ) : null}

      {/* Rec departments' leagues (League and All tabs): signed up for on the city's page. */}
      {shownLeagues.length ? (
        <>
          <Text style={styles.section}>LEAGUE SIGNUPS</Text>
          {shownLeagues.slice(0, leagueLimit).map((l) => (
            <View key={l.id} style={[styles.listItem, styles.recItem]}>
              <LeagueCard
                league={l}
                distance={recDistance(l.facility)}
                // A league without a venue has no spot on the map.
                onPhotoPress={l.facility ? () => onShowOnMap({ id: `league-${l.id}`, facility: l.facility! }) : undefined}
              />
              {l.team_openings ? (
                <TeamsNeedStrip count={l.team_openings} onPress={() => onOpenTeams({ leagueId: l.id, leagueName: l.league_name })} />
              ) : null}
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
        areaName={areaName}
        onPickLocation={onPickLocation}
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
              onPhotoPress={() => openJoin(item)}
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
                    ? filters.segment === 'sub'
                      ? 'No openings posted near you yet. When captains and leagues post subs and roster spots, they show up here.'
                      : 'No openings posted near you yet. When captains and leagues post subs, roster spots and pickup runs, they show up here.'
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
          onJoin={(acceptWaivers) => join(joining, acceptWaivers)}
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
    teamNeedMore: { color: c.accent, fontSize: 14, fontWeight: '800', marginBottom: 12 },
    more: { alignSelf: 'center', marginBottom: 6, paddingHorizontal: 16, paddingVertical: 10, borderRadius: 999, borderWidth: 1, borderColor: c.border },
    moreText: { color: c.textBody, fontSize: 13, fontWeight: '800' },
  });
