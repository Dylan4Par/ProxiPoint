import React, { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  FlatList,
  Modal,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Check, ChevronDown, Map as MapIcon, MapPin, Search, Settings, X } from 'lucide-react-native';
import { OpeningListCard } from '../components/sublink/OpeningListCard';
import { URGENT_CARD_WIDTH, UrgentSubCarouselCard } from '../components/sublink/UrgentSubCarouselCard';
import { useNavBarHeight } from '../components/discovery/BottomNavBar';
import {
  GENDER_PILLS,
  SEGMENTS,
  SPORT_PILLS,
  TIER_PILLS,
  TIME_WINDOWS,
  distanceMeters,
  listOpenings,
  openingShareText,
  openingShareUrl,
  urgentOpenings,
} from '../lib/sublinkOpenings';
import { formatDistanceIn, searchRanges, useUnits } from '../lib/units';
import { claimErrorMessage, USES_SAMPLE_DATA } from '../services/sublinkApi';
import { useOpeningsStore } from '../stores/useOpeningsStore';
import { useThemedStyles, type ThemeColors } from '../theme/ThemeContext';
import { BRAND_COLORS } from '../lib/brand';
import type { SportOpening } from '../types/sublink';

interface Props {
  /** Where "near" is measured from: Discover's place (Near me, home, or a picked city). */
  center: { latitude: number; longitude: number };
  /** "Near me" or a city name. */
  placeLabel: string;
  /** Pick a different area (the same city picker the rest of the app uses). */
  onPickLocation: () => void;
  /** Explore Map, zoomed to show these spots. */
  onOpenMap: (fit?: Array<{ latitude: number; longitude: number }>) => void;
  onOpenSettings: () => void;
}

type Menu = 'distance' | 'time' | null;

/**
 * SubLink's Discover: search and filter pills, then URGENT SUBS NEEDED (TONIGHT) as a carousel,
 * then OPEN SUB SPOTS & PICKUP RUNS. Replaces ProxiPoint's feed (DiscoverFeedScreen, kept as is)
 * when FEATURES.sublinkDiscover is on.
 */
export const SubLinkDiscoverScreen: React.FC<Props> = ({ center, placeLabel, onPickLocation, onOpenMap, onOpenSettings }) => {
  const styles = useThemedStyles(makeStyles);
  const units = useUnits();
  const navHeight = useNavBarHeight();
  const { openings, loading, loadError, filters, claiming, load, setFilters, claim } = useOpeningsStore();
  const [menu, setMenu] = useState<Menu>(null);
  const [now, setNow] = useState(() => Date.now());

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

  const ranges = searchRanges(units);
  const rangeLabel = (m: number | null) =>
    m == null ? 'Any distance' : `Within ${ranges.find((r) => r.meters === m)?.label ?? formatDistanceIn(m, units)}`;
  const timeLabel = TIME_WINDOWS.find((w) => w.id === filters.timeWindow)?.label ?? 'Tonight / 24h';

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
      {/* Place · distance · time, and Settings */}
      <View style={styles.topRow}>
        <TouchableOpacity style={styles.topPill} onPress={onPickLocation} accessibilityRole="button" accessibilityLabel={`Area: ${placeLabel}`}>
          <MapPin size={14} color={styles.pillIcon.color} />
          <Text style={styles.topPillText} numberOfLines={1}>
            {placeLabel}
          </Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.topPill} onPress={() => setMenu('distance')} accessibilityRole="button">
          <Text style={styles.topPillText} numberOfLines={1}>
            {rangeLabel(filters.maxDistanceMeters)}
          </Text>
          <ChevronDown size={14} color={styles.pillIcon.color} />
        </TouchableOpacity>
        <TouchableOpacity style={styles.topPill} onPress={() => setMenu('time')} accessibilityRole="button">
          <Text style={styles.topPillText} numberOfLines={1}>
            {timeLabel}
          </Text>
          <ChevronDown size={14} color={styles.pillIcon.color} />
        </TouchableOpacity>
        <TouchableOpacity onPress={onOpenSettings} style={styles.gear} accessibilityLabel="Settings">
          <Settings size={20} color={styles.pillIcon.color} />
        </TouchableOpacity>
      </View>

      {/* Search */}
      <View style={styles.search}>
        <Search size={18} color={styles.pillIcon.color} />
        <TextInput
          value={filters.query}
          onChangeText={(query) => setFilters({ query })}
          placeholder="Search sports, facilities, leagues, or #tags"
          placeholderTextColor={styles.placeholder.color}
          style={styles.searchInput}
          returnKeyType="search"
          autoCorrect={false}
          autoCapitalize="none"
        />
        {filters.query ? (
          <TouchableOpacity onPress={() => setFilters({ query: '' })} accessibilityLabel="Clear search">
            <X size={18} color={styles.pillIcon.color} />
          </TouchableOpacity>
        ) : null}
      </View>

      {/* Sport · gender · tier pills (scroll sideways), Map (N) pinned at the end */}
      <View style={styles.chipBar}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips} style={styles.chipScroll}>
          {SPORT_PILLS.map((p) => (
            <Chip key={p.id} label={p.label} on={filters.sport === p.id} onPress={() => setFilters({ sport: p.id })} />
          ))}
          <View style={styles.chipGap} />
          {GENDER_PILLS.map((p) => (
            <Chip key={p.id} label={p.label} on={filters.gender === p.id} onPress={() => setFilters({ gender: p.id })} />
          ))}
          <View style={styles.chipGap} />
          {TIER_PILLS.map((p) => (
            <Chip key={p.id} label={p.label} on={filters.tier === p.id} onPress={() => setFilters({ tier: p.id })} />
          ))}
        </ScrollView>
        <TouchableOpacity
          style={styles.mapButton}
          onPress={() => onOpenMap([...urgent, ...list].map((o) => o.facility))}
          accessibilityRole="button"
          accessibilityLabel={`Show ${mapCount} on the map`}
        >
          <MapIcon size={15} color={BRAND_COLORS.navy} />
          <Text style={styles.mapButtonText}>Map ({mapCount > 999 ? '999+' : mapCount})</Text>
        </TouchableOpacity>
      </View>

      {USES_SAMPLE_DATA ? <Text style={styles.sampleNote}>Sample openings for now. Live posts arrive with SubLink's server.</Text> : null}
      {loadError ? <Text style={styles.error}>Couldn't load openings. Pull down to try again.</Text> : null}

      {/* URGENT SUBS NEEDED (TONIGHT) */}
      <Text style={styles.section}>URGENT SUBS NEEDED (TONIGHT)</Text>
      {urgent.length ? (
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

      {/* OPEN SUB SPOTS & PICKUP RUNS + segment bar */}
      <Text style={styles.section}>OPEN SUB SPOTS & PICKUP RUNS</Text>
      <View style={styles.segments}>
        {SEGMENTS.map((s) => {
          const on = filters.segment === s.id;
          return (
            <TouchableOpacity
              key={s.id}
              style={[styles.segment, on && styles.segmentOn]}
              onPress={() => setFilters({ segment: s.id })}
              accessibilityRole="button"
              accessibilityState={{ selected: on }}
            >
              <Text style={[styles.segmentText, on && styles.segmentTextOn]}>{s.label}</Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );

  return (
    <View style={styles.screen}>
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
              Nothing open for these filters. Try a longer time window or Any distance.
            </Text>
          )
        }
      />

      {/* Distance and time menus */}
      <Modal visible={menu !== null} transparent animationType="fade" onRequestClose={() => setMenu(null)}>
        <Pressable style={styles.backdrop} onPress={() => setMenu(null)}>
          <View style={styles.menu}>
            {(menu === 'distance'
              ? ranges.map((r) => ({ key: String(r.meters), label: rangeLabel(r.meters), on: filters.maxDistanceMeters === r.meters, pick: () => setFilters({ maxDistanceMeters: r.meters }) }))
              : TIME_WINDOWS.map((w) => ({ key: w.id, label: w.label, on: filters.timeWindow === w.id, pick: () => setFilters({ timeWindow: w.id }) }))
            ).map((item) => (
              <TouchableOpacity
                key={item.key}
                style={styles.menuRow}
                onPress={() => {
                  item.pick();
                  setMenu(null);
                }}
              >
                <Text style={[styles.menuText, item.on && styles.menuTextOn]}>{item.label}</Text>
                {item.on ? <Check size={18} color={styles.menuTextOn.color} /> : null}
              </TouchableOpacity>
            ))}
          </View>
        </Pressable>
      </Modal>
    </View>
  );
};

const Chip: React.FC<{ label: string; on: boolean; onPress: () => void }> = ({ label, on, onPress }) => {
  const styles = useThemedStyles(makeStyles);
  return (
    <TouchableOpacity
      style={[styles.chip, on && styles.chipOn]}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: on }}
    >
      <Text style={[styles.chipText, on && styles.chipTextOn]}>{label}</Text>
    </TouchableOpacity>
  );
};

const makeStyles = (c: ThemeColors) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: c.base },
    content: { paddingTop: 8 },
    topRow: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 16 },
    topPill: {
      flexShrink: 1,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      height: 32,
      paddingHorizontal: 10,
      borderRadius: 999,
      backgroundColor: c.surface,
      borderWidth: 1,
      borderColor: c.border,
    },
    topPillText: { flexShrink: 1, color: c.textBody, fontSize: 13, fontWeight: '700' },
    pillIcon: { color: c.textMuted },
    gear: { marginLeft: 'auto', padding: 6 },
    search: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      marginHorizontal: 16,
      marginTop: 10,
      height: 44,
      paddingHorizontal: 12,
      borderRadius: 12,
      backgroundColor: c.surface,
      borderWidth: 1,
      borderColor: c.border,
    },
    searchInput: { flex: 1, color: c.text, fontSize: 15 },
    placeholder: { color: c.textFaint },
    chipBar: { flexDirection: 'row', alignItems: 'center', marginTop: 10, paddingRight: 16 },
    chipScroll: { flex: 1 },
    chips: { gap: 6, paddingLeft: 16, paddingRight: 10, alignItems: 'center' },
    chipGap: { width: 1, height: 20, marginHorizontal: 4, backgroundColor: c.borderStrong },
    chip: {
      height: 32,
      paddingHorizontal: 12,
      borderRadius: 999,
      borderWidth: 1,
      borderColor: c.border,
      backgroundColor: c.surface,
      justifyContent: 'center',
    },
    chipOn: { backgroundColor: BRAND_COLORS.lime, borderColor: BRAND_COLORS.lime },
    chipText: { color: c.textSecondary, fontSize: 13, fontWeight: '700' },
    chipTextOn: { color: BRAND_COLORS.navy },
    mapButton: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      height: 32,
      paddingHorizontal: 12,
      borderRadius: 999,
      backgroundColor: BRAND_COLORS.lime,
    },
    mapButtonText: { color: BRAND_COLORS.navy, fontSize: 13, fontWeight: '900' },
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
    segments: {
      flexDirection: 'row',
      marginHorizontal: 16,
      marginBottom: 12,
      padding: 3,
      borderRadius: 999,
      backgroundColor: c.surface,
      borderWidth: 1,
      borderColor: c.border,
    },
    segment: { flex: 1, height: 30, borderRadius: 999, alignItems: 'center', justifyContent: 'center' },
    segmentOn: { backgroundColor: BRAND_COLORS.navy },
    segmentText: { color: c.textSecondary, fontSize: 13, fontWeight: '700' },
    segmentTextOn: { color: BRAND_COLORS.lime, fontWeight: '900' },
    listItem: { marginHorizontal: 16 },
    backdrop: { flex: 1, backgroundColor: 'rgba(1, 21, 48, 0.55)', justifyContent: 'center', padding: 32 },
    menu: { borderRadius: 16, backgroundColor: c.sheet, paddingVertical: 6, borderWidth: 1, borderColor: c.border },
    menuRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 18, height: 48 },
    menuText: { color: c.textBody, fontSize: 15, fontWeight: '600' },
    menuTextOn: { color: c.accent, fontWeight: '800' },
  });
