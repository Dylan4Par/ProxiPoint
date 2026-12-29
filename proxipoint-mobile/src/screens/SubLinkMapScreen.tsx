import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, FlatList, PanResponder, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { ChevronDown, ChevronRight } from 'lucide-react-native';
import { SegmentTabs, SportPillRow } from '../components/sublink/TopFilterHeader';
import { DiscoveryMapCanvas } from '../components/discovery/DiscoveryMapCanvas';
import { OpeningCard } from '../components/sublink/OpeningCard';
import { OpeningJoinSheet } from '../components/sublink/OpeningJoinSheet';
import { OpeningMapPins } from '../components/sublink/OpeningMapPins';
import { useOpeningsView } from '../components/sublink/useOpeningsView';
import { LeagueCard, PickupCard } from '../components/sublink/recCards';
import { BRAND_COLORS } from '../lib/brand';
import { isRecMapItem, recForTab, recMapItems, teamOpeningMapItems, type RecMapItem } from '../lib/recListings';
import { TeamOpeningRow, TeamsNeedStrip } from '../components/sublink/TeamOpeningCard';
import { useTeamOpeningsStore, type TeamsFocus } from '../stores/useTeamOpeningsStore';
import { clusterPins, distanceMeters, facilityGroups, type MapPinItem, type PinCluster } from '../lib/sublinkOpenings';
import { formatDistanceIn, useUnits } from '../lib/units';
import { useThemedStyles, type ThemeColors } from '../theme/ThemeContext';
import type { SportOpening } from '../types/sublink';

interface Props {
  /** Where "near" is measured from: Discover's place. */
  center: { latitude: number; longitude: number };
  placeLabel: string;
  /** Discover's Map (N): zoom so all these spots show. New key = new request. */
  fitRequest: { points: Array<{ latitude: number; longitude: number }>; key: number } | null;
  /** A rec card's photo on Discover: open with that listing picked, its place in the middle. */
  selectRequest?: { id: string; facilityId: string; latitude: number; longitude: number; key: number } | null;
  /** Back to Discover's list (no longer shown here: the bottom bar's Discover does it). */
  onShowList?: () => void;
  /** The Teams page's "Teams looking for players" (a league's, or one request first). */
  onOpenTeams?: (focus: TeamsFocus) => void;
}

/** How much of the card list shows: just its header, about one card, or the whole area. */
type SheetMode = 'collapsed' | 'half' | 'full';
/** Collapsed height until the header has been measured. */
const COLLAPSED_GUESS = 54;

/**
 * SubLink's Explore Map: the openings Discover shows (same filters), one pin per facility, and the
 * same photo cards in a list that slides up over the map. Pins that would overlap share one,
 * which shows its sports in turn. Tap a pin: the list shows its openings ("Show all" goes back),
 * and a shared pin zooms in so its places separate. Tap a card: the map moves to its spot.
 * ProxiPoint's Points and posts are hidden here.
 */
export const SubLinkMapScreen: React.FC<Props> = ({ center, placeLabel, fitRequest, selectRequest = null, onOpenTeams }) => {
  const styles = useThemedStyles(makeStyles);
  const { claiming, saved, toggleSave, now, all: openings, leagues, recPickups, filters, setFilters, onShare, distanceOf, joining, openJoin, closeJoin, join } =
    useOpeningsView(center);
  // The row under the title: Discover's tabs, or (Sports) its sport circles. Both change the
  // same filters Discover uses, so the two screens always match.
  const [showSports, setShowSports] = useState(false);
  const units = useUnits();
  // The openings plus the rec departments' open play and leagues Discover shows (same tab and
  // filters), each at its place. Rec cards link out to the city's page; they're never claimed.
  // Teams looking for players: a listed league's show as its pin's badge; ones with a league typed
  // in get their own pin. Either opens the Teams page.
  const teamOpenings = useTeamOpeningsStore((st) => st.openings);
  const rec = useMemo(() => {
    const { leagues: l, pickups: p } = recForTab(leagues, recPickups, filters, center, now);
    return [...recMapItems(l, p), ...teamOpeningMapItems(teamOpenings, filters)];
  }, [leagues, recPickups, filters, center, now, teamOpenings]);
  const all = useMemo<Array<SportOpening | RecMapItem>>(() => [...openings, ...rec], [openings, rec]);
  const groups = useMemo(() => facilityGroups<MapPinItem & (SportOpening | RecMapItem)>(all), [all]);
  // What the map shows, so pins that would overlap share one (worked out again as it zooms).
  const [view, setView] = useState<{ bounds: [number, number, number, number]; width: number; height: number } | null>(null);
  const clusters = useMemo(
    () => clusterPins(groups, view?.bounds ?? null, { width: view?.width ?? 0, height: view?.height ?? 0 }),
    [groups, view],
  );
  // Facilities picked from a pin (one or a group) or a card; the list shows their openings.
  // Opened from a rec card's photo: start with its place picked and in the middle of the map.
  const [picked, setPicked] = useState<string[]>(() => (selectRequest ? [selectRequest.facilityId] : []));
  const [focus, setFocus] = useState<{ latitude: number; longitude: number; key: number } | null>(() =>
    selectRequest ? { latitude: selectRequest.latitude, longitude: selectRequest.longitude, key: selectRequest.key } : null,
  );
  // The listing whose photo was tapped goes first in the list.
  const [firstId, setFirstId] = useState<string | null>(selectRequest?.id ?? null);
  const lastSelectKey = useRef(selectRequest?.key ?? 0);
  useEffect(() => {
    if (!selectRequest || selectRequest.key === lastSelectKey.current) return;
    lastSelectKey.current = selectRequest.key;
    setPicked([selectRequest.facilityId]);
    setFirstId(selectRequest.id);
    setFocus({ latitude: selectRequest.latitude, longitude: selectRequest.longitude, key: selectRequest.key });
    setMode('half');
    listRef.current?.scrollToOffset({ offset: 0, animated: false });
  }, [selectRequest]);
  const [localFit, setLocalFit] = useState<{ points: Array<{ latitude: number; longitude: number }>; key: number } | null>(null);
  // Discover's Map (N) or a group pin's zoom, whichever came last.
  const fit = localFit && (!fitRequest || localFit.key > fitRequest.key) ? localFit : fitRequest;
  const [area, setArea] = useState(0);
  const [mode, setMode] = useState<SheetMode>('half');
  // Collapsed shows exactly the header (grabber and title), so no card peeks out below it.
  const [headH, setHeadH] = useState(COLLAPSED_GUESS);
  const listRef = useRef<FlatList<SportOpening | RecMapItem>>(null);

  // Picked facilities that no longer have openings (filters changed) drop out; none left: all.
  const pickedGroups = groups.filter((g) => picked.includes(g.facility.id));
  useEffect(() => {
    // (Not while the listings are still loading: a place picked from Discover would be dropped.)
    if (groups.length && picked.length && pickedGroups.length !== picked.length) setPicked(pickedGroups.map((g) => g.facility.id));
  }, [picked, pickedGroups]);
  const pickedShown = pickedGroups.length ? pickedGroups.flatMap((g) => g.openings) : all;
  const firstIndex = firstId && pickedGroups.length ? pickedShown.findIndex((o) => o.id === firstId) : -1;
  const shown = firstIndex > 0
    ? [pickedShown[firstIndex], ...pickedShown.slice(0, firstIndex), ...pickedShown.slice(firstIndex + 1)]
    : pickedShown;

  // Sheet heights for this area (the nav bar is below it, not over it).
  const heights: Record<SheetMode, number> = {
    collapsed: headH,
    half: Math.max(headH, Math.min(Math.round(area * 0.55), 300)),
    full: Math.max(area - 24, headH),
  };
  const height = useRef(new Animated.Value(heights.half)).current;
  useEffect(() => {
    if (area > 0) Animated.spring(height, { toValue: heights[mode], useNativeDriver: false, bounciness: 2 }).start();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, area, headH]);

  const modeRef = useRef(mode);
  modeRef.current = mode;
  const pan = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dy) > 8 && Math.abs(g.dy) > Math.abs(g.dx),
      onPanResponderRelease: (_, g) => {
        const order: SheetMode[] = ['collapsed', 'half', 'full'];
        const i = order.indexOf(modeRef.current);
        if (g.dy < -30) setMode(order[Math.min(2, i + 1)]);
        else if (g.dy > 30) setMode(order[Math.max(0, i - 1)]);
      },
    }),
  ).current;

  const pickPin = (c: PinCluster<MapPinItem>) => {
    setPicked(c.facilityIds);
    if (mode === 'collapsed') setMode('half');
    listRef.current?.scrollToOffset({ offset: 0, animated: false });
    // A group of places: zoom in so they separate.
    if (c.facilityIds.length > 1) {
      const pts = groups.filter((g) => c.facilityIds.includes(g.facility.id)).map((g) => g.facility);
      setLocalFit({ points: pts.map((f) => ({ latitude: f.latitude, longitude: f.longitude })), key: Date.now() });
    }
  };

  const showOnMap = (o: SportOpening | RecMapItem) => {
    setPicked([o.facility.id]);
    setFocus({ latitude: o.facility.latitude, longitude: o.facility.longitude, key: Date.now() });
    if (mode === 'full') setMode('half');
  };

  const title = pickedGroups.length === 1
    ? pickedGroups[0].facility.name
    : pickedGroups.length > 1
      ? `${shown.length} at ${pickedGroups.length} places`
      : all.length === 1
      ? '1 on the map'
      : `${all.length} on the map`;

  return (
    <View style={styles.screen}>
      <View style={styles.bar}>
        <View style={styles.barText}>
          <Text style={styles.barTitle}>Explore Map</Text>
          <Text style={styles.barSub} numberOfLines={1}>
            {`${all.length} on the map · ${placeLabel} · Synced with Discover`}
          </Text>
        </View>
        <TouchableOpacity
          style={styles.listButton}
          onPress={() => setShowSports((v) => !v)}
          accessibilityRole="button"
          accessibilityState={{ expanded: showSports }}
          accessibilityLabel={showSports ? 'Hide sports, show the tabs' : 'Pick sports'}
          testID="map-sports-toggle"
        >
          <Text style={styles.listText}>Sports</Text>
          {showSports ? (
            <ChevronDown size={17} color={BRAND_COLORS.navy} strokeWidth={2.75} />
          ) : (
            <ChevronRight size={17} color={BRAND_COLORS.navy} strokeWidth={2.75} />
          )}
        </TouchableOpacity>
      </View>
      {showSports ? (
        <SportPillRow filters={filters} setFilters={setFilters} compact />
      ) : (
        <SegmentTabs filters={filters} setFilters={setFilters} compact />
      )}

      <View style={styles.area} onLayout={(e) => setArea(e.nativeEvent.layout.height)}>
        <View style={StyleSheet.absoluteFill}>
          <DiscoveryMapCanvas
            hidePoints
            // About 12 miles across: the towns around you, like Erie to Longmont.
            openViewMiles={12}
            // Leaving for another tab and coming back keeps where you were.
            rememberView="sublink-explore"
            coveredBottom={heights[mode]}
            focusRequest={focus}
            fitRequest={fit}
            onViewChange={(bounds, size) => setView({ bounds, ...size })}
            onMapTouch={() => {
              if (mode === 'full') setMode('half');
            }}
          >
            <OpeningMapPins clusters={clusters} pickedFacilityIds={picked} onPress={pickPin} />
          </DiscoveryMapCanvas>
        </View>

        <Animated.View style={[styles.sheet, { height }]}>
          <View {...pan.panHandlers} onLayout={(e) => setHeadH(Math.ceil(e.nativeEvent.layout.height) + 1)}>
            <TouchableOpacity
              activeOpacity={0.8}
              onPress={() => setMode(mode === 'full' ? 'half' : mode === 'half' ? 'full' : 'half')}
              accessibilityRole="button"
              accessibilityLabel={mode === 'full' ? 'Show more map' : 'Show more cards'}
              style={styles.handleArea}
            >
              <View style={styles.grabber} />
              <View style={styles.headRow}>
                <Text style={styles.headTitle} numberOfLines={1}>
                  {title}
                </Text>
                {pickedGroups.length ? (
                  <TouchableOpacity onPress={() => setPicked([])} accessibilityRole="button" hitSlop={8}>
                    <Text style={styles.showAll}>{`Show all ${all.length}`}</Text>
                  </TouchableOpacity>
                ) : null}
              </View>
            </TouchableOpacity>
          </View>
          <FlatList
            ref={listRef}
            // Lowered: the cards are hidden and out of reach, not just pushed off the bottom.
            style={mode === 'collapsed' ? styles.hidden : undefined}
            pointerEvents={mode === 'collapsed' ? 'none' : 'auto'}
            data={shown}
            keyExtractor={(o) => o.id}
            contentContainerStyle={styles.list}
            ItemSeparatorComponent={() => <View style={{ height: 12 }} />}
            renderItem={({ item }) =>
              isRecMapItem(item) ? (
                item.kind === 'league' ? (
                  <View>
                    <LeagueCard
                      league={item.league}
                      distance={formatDistanceIn(distanceMeters(center, item.facility), units)}
                      onPress={() => showOnMap(item)}
                      selected={picked.length === 1 && item.facility.id === picked[0]}
                    />
                    {item.league.team_openings ? (
                      <TeamsNeedStrip
                        count={item.league.team_openings}
                        onPress={() => onOpenTeams?.({ leagueId: item.league.id, leagueName: item.league.league_name })}
                      />
                    ) : null}
                  </View>
                ) : item.kind === 'team_opening' ? (
                  <TeamOpeningRow opening={item.opening} distance={formatDistanceIn(item.opening.distanceM, units)} onPress={() => onOpenTeams?.({ openingId: item.opening.id })} />
                ) : (
                  <PickupCard
                    pickup={item.pickup}
                    now={now}
                    distance={formatDistanceIn(distanceMeters(center, item.facility), units)}
                    onPress={() => showOnMap(item)}
                    selected={picked.length === 1 && item.facility.id === picked[0]}
                  />
                )
              ) : (
              <OpeningCard
                opening={item}
                now={now}
                distance={distanceOf(item)}
                claiming={!!claiming[item.id]}
                onAction={() => openJoin(item)}
                onShare={() => onShare(item)}
                onPhotoPress={() => openJoin(item)}
                onPress={() => showOnMap(item)}
                selected={picked.length === 1 && item.facility.id === picked[0]}
              />
            )}
            ListEmptyComponent={<Text style={styles.empty}>Nothing open for Discover's filters here. Change them on the list.</Text>}
          />
        </Animated.View>
      </View>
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

const makeStyles = (c: ThemeColors) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: c.base },
    bar: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16, paddingTop: 6, paddingBottom: 10 },
    barText: { flex: 1, minWidth: 0 },
    barTitle: { color: c.text, fontSize: 22, fontWeight: '900' },
    barSub: { color: c.textMuted, fontSize: 12, fontWeight: '700', marginTop: 1 },
    listButton: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      height: 38,
      paddingHorizontal: 14,
      borderRadius: 999,
      backgroundColor: BRAND_COLORS.lime,
    },
    listText: { color: BRAND_COLORS.navy, fontSize: 14, fontWeight: '900' },
    area: { flex: 1 },
    sheet: {
      position: 'absolute',
      left: 0,
      right: 0,
      bottom: 0,
      backgroundColor: c.base,
      borderTopLeftRadius: 20,
      borderTopRightRadius: 20,
      borderTopWidth: 1,
      borderColor: c.border,
      overflow: 'hidden',
      shadowColor: '#000000',
      shadowOpacity: 0.15,
      shadowRadius: 10,
      shadowOffset: { width: 0, height: -2 },
      elevation: 8,
    },
    handleArea: { paddingTop: 8, paddingBottom: 10, paddingHorizontal: 16 },
    grabber: { alignSelf: 'center', width: 40, height: 5, borderRadius: 3, backgroundColor: c.borderStrong, marginBottom: 10 },
    headRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
    headTitle: { flex: 1, color: c.text, fontSize: 16, fontWeight: '900' },
    showAll: { color: c.accent, fontSize: 14, fontWeight: '800' },
    list: { paddingHorizontal: 16, paddingBottom: 16 },
    empty: { color: c.textMuted, fontSize: 14, paddingVertical: 12 },
    hidden: { opacity: 0 },
  });
