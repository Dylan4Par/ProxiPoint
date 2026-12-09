import React, { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Check, ChevronDown, Map as MapIcon, Search, SlidersHorizontal, X } from 'lucide-react-native';
import { SportIcon } from './SportIcon';
import { BRAND_COLORS } from '../../lib/brand';
import { DEFAULT_OPENING_FILTERS, GENDER_PILLS, SEGMENTS, SPORT_PILLS, TIER_PILLS, activeFilterCount, weekStrip } from '../../lib/sublinkOpenings';
import { searchRanges, useUnits } from '../../lib/units';
import { useThemedStyles, type ThemeColors } from '../../theme/ThemeContext';
import type { OpeningFilterState } from '../../types/sublink';

interface Props {
  filters: OpeningFilterState;
  setFilters: (patch: Partial<OpeningFilterState>) => void;
  /** "Your area", "Near me" or a city. */
  placeLabel: string;
  onPickLocation: () => void;
  /** How many openings the filters show (the Map badge, and the sheet's Show button). */
  count: number;
  onOpenMap: () => void;
  /** For the day picker: which day is "today". */
  now: number;
  /** The search field under the filters, opened from the top bar's search button. */
  searchOpen: boolean;
}

/** Shorter names under the sport circles, where the full one won't fit. */
const SHORT_SPORT: Record<string, string> = { all: 'All', ultimate: 'Ultimate' };
const FULL_WEEKDAY: Record<string, string> = {
  Sun: 'Sunday', Mon: 'Monday', Tue: 'Tuesday', Wed: 'Wednesday', Thu: 'Thursday', Fri: 'Friday', Sat: 'Saturday',
};

/**
 * SubLink Discover's filters, top to bottom:
 *   1. Sport circles with names, edge to edge, scrolling sideways
 *   2. Tabs ALL · SUB SPOTS · LEAGUE · PICKUP, underlined
 *   3. The next 7 days (today first); tap one to see only that day, tap it again for any day
 *   4. Area ⌄ · distance ⌄ | Map (count) · Filters (gender and skill tier, with a count of those set)
 * The top bar's search button opens a field under row 4 (it stays open while it has text).
 */
export const TopFilterHeader: React.FC<Props> = ({ filters, setFilters, placeLabel, onPickLocation, count, onOpenMap, now, searchOpen }) => {
  const styles = useThemedStyles(makeStyles);
  const insets = useSafeAreaInsets();
  const units = useUnits();
  const ranges = searchRanges(units);
  const [sheet, setSheet] = useState<'distance' | 'filters' | null>(null);
  const showSearch = searchOpen || !!filters.query;
  const setCount = activeFilterCount(filters);
  const days = weekStrip(now);
  const distanceLabel =
    filters.maxDistanceMeters == null
      ? 'Any distance'
      : ranges.find((r) => r.meters === filters.maxDistanceMeters)?.label ?? 'Any distance';

  return (
    <View>
      {/* 1. Sports */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.sportRow}>
        {SPORT_PILLS.map((p) => {
          const on = filters.sport === p.id;
          const label = SHORT_SPORT[p.id] ?? p.label;
          return (
            <TouchableOpacity
              key={p.id}
              style={styles.sportItem}
              onPress={() => setFilters({ sport: p.id })}
              accessibilityRole="button"
              accessibilityLabel={p.id === 'all' ? 'All sports' : p.label}
              accessibilityState={{ selected: on }}
            >
              <View style={[styles.sportCircle, on && styles.sportCircleOn]}>
                {p.id === 'all' ? (
                  <Text style={[styles.allText, on && styles.allTextOn]}>ALL</Text>
                ) : (
                  <SportIcon
                    sport={p.id}
                    size={30}
                    color={on ? BRAND_COLORS.navy : styles.glyph.color}
                    cut={on ? BRAND_COLORS.lime : styles.glyphCut.color}
                  />
                )}
              </View>
              <Text style={[styles.sportLabel, on && styles.sportLabelOn]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.85}>
                {label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      {/* 2. Tabs */}
      <View style={styles.tabs}>
        {SEGMENTS.map((t) => {
          const on = filters.segment === t.id;
          return (
            <TouchableOpacity
              key={t.id}
              style={styles.tab}
              onPress={() => setFilters({ segment: t.id })}
              accessibilityRole="tab"
              accessibilityState={{ selected: on }}
            >
              <Text style={[styles.tabText, on && styles.tabTextOn]} numberOfLines={1}>
                {t.label.toUpperCase()}
              </Text>
              <View style={[styles.underline, on && styles.underlineOn]} />
            </TouchableOpacity>
          );
        })}
      </View>

      {/* 3. Days */}
      <View style={styles.days}>
        {days.map((d) => {
          const on = filters.day === d.key;
          return (
            <TouchableOpacity
              key={d.key}
              style={styles.day}
              onPress={() => setFilters({ day: on ? null : d.key })}
              accessibilityRole="button"
              accessibilityLabel={`${d.isToday ? 'Today' : FULL_WEEKDAY[d.weekday]} the ${d.date}${on ? ', tap again for any day' : ''}`}
              accessibilityState={{ selected: on }}
            >
              <Text style={[styles.weekday, d.isToday && styles.weekdayToday]}>{d.isToday ? 'TODAY' : d.weekday.toUpperCase()}</Text>
              <View style={[styles.dateCircle, d.isToday && styles.dateToday, on && styles.dateOn]}>
                <Text style={[styles.dateText, on && styles.dateTextOn]}>{d.date}</Text>
              </View>
            </TouchableOpacity>
          );
        })}
      </View>

      {/* 4. Area, distance | Map, Filters */}
      <View style={styles.row4}>
        <View style={styles.dropdowns}>
          <TouchableOpacity
            style={[styles.dropdown, styles.placeDrop]}
            onPress={onPickLocation}
            accessibilityRole="button"
            accessibilityLabel={`Area: ${placeLabel}`}
          >
            <Text style={styles.placeText} numberOfLines={1}>
              {placeLabel}
            </Text>
            <ChevronDown size={16} color={styles.body.color} strokeWidth={2.4} />
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.dropdown, styles.distanceDrop]}
            onPress={() => setSheet('distance')}
            accessibilityRole="button"
            accessibilityLabel={`Distance: ${distanceLabel}`}
          >
            <Text style={styles.distanceText} numberOfLines={1}>
              {distanceLabel}
            </Text>
            <ChevronDown size={15} color={styles.muted.color} />
          </TouchableOpacity>
        </View>
        <TouchableOpacity
          style={[styles.round, styles.mapRound]}
          onPress={onOpenMap}
          accessibilityRole="button"
          accessibilityLabel={`Show ${count} on the map`}
        >
          <MapIcon size={18} color={BRAND_COLORS.navy} strokeWidth={2.4} />
          <View style={styles.badge}>
            <Text style={styles.badgeText}>{count > 99 ? '99+' : count}</Text>
          </View>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.round, setCount > 0 && styles.roundOn]}
          onPress={() => setSheet('filters')}
          accessibilityRole="button"
          accessibilityLabel={setCount ? `Filters, ${setCount} set` : 'Filters'}
        >
          <SlidersHorizontal size={18} color={setCount ? BRAND_COLORS.navy : styles.body.color} strokeWidth={2.3} />
          {setCount > 0 ? (
            <View style={styles.badge}>
              <Text style={styles.badgeText}>{setCount}</Text>
            </View>
          ) : null}
        </TouchableOpacity>
      </View>

      {showSearch ? (
        <View style={styles.search}>
          <Search size={18} color={styles.muted.color} />
          <TextInput
            value={filters.query}
            onChangeText={(query) => setFilters({ query })}
            placeholder="Search sports, facilities, leagues, or #tags"
            placeholderTextColor={styles.faint.color}
            style={styles.searchInput}
            returnKeyType="search"
            autoCorrect={false}
            autoCapitalize="none"
            autoFocus={!filters.query}
          />
          {filters.query ? (
            <TouchableOpacity onPress={() => setFilters({ query: '' })} accessibilityLabel="Clear search" hitSlop={8}>
              <X size={18} color={styles.muted.color} />
            </TouchableOpacity>
          ) : null}
        </View>
      ) : null}

      {/* Distance menu */}
      <Modal visible={sheet === 'distance'} transparent animationType="fade" onRequestClose={() => setSheet(null)}>
        <Pressable style={styles.centerBackdrop} onPress={() => setSheet(null)}>
          <View style={styles.menu}>
            {ranges.map((r) => {
              const on = filters.maxDistanceMeters === r.meters;
              return (
                <TouchableOpacity
                  key={String(r.meters)}
                  style={styles.menuRow}
                  onPress={() => {
                    setFilters({ maxDistanceMeters: r.meters });
                    setSheet(null);
                  }}
                >
                  <Text style={[styles.menuText, on && styles.menuTextOn]}>
                    {r.meters == null ? 'Any distance' : `Within ${r.label}`}
                  </Text>
                  {on ? <Check size={18} color={styles.menuTextOn.color} /> : null}
                </TouchableOpacity>
              );
            })}
          </View>
        </Pressable>
      </Modal>

      {/* Filters bottom sheet: gender and skill tier */}
      <Modal visible={sheet === 'filters'} transparent animationType="slide" onRequestClose={() => setSheet(null)}>
        <View style={styles.sheetWrap}>
          <Pressable style={styles.sheetBackdrop} onPress={() => setSheet(null)} accessibilityLabel="Close filters" />
          <View style={[styles.sheet, { paddingBottom: 16 + insets.bottom }]}>
            <View style={styles.grabber} />
            <View style={styles.sheetHead}>
              <Text style={styles.sheetTitle}>Filters</Text>
              <TouchableOpacity
                onPress={() => setFilters({ gender: DEFAULT_OPENING_FILTERS.gender, tier: DEFAULT_OPENING_FILTERS.tier })}
                disabled={setCount === 0}
                accessibilityRole="button"
              >
                <Text style={[styles.reset, setCount === 0 && styles.resetOff]}>Reset</Text>
              </TouchableOpacity>
            </View>

            <Text style={styles.groupLabel}>Gender</Text>
            <View style={styles.choiceRow}>
              {GENDER_PILLS.map((p) => (
                <Choice key={p.id} label={p.label} on={filters.gender === p.id} onPress={() => setFilters({ gender: p.id })} />
              ))}
            </View>

            <Text style={styles.groupLabel}>Skill tier</Text>
            <View style={styles.choiceRow}>
              {TIER_PILLS.map((p) => (
                <Choice
                  key={p.id}
                  label={p.id === 'all' ? 'All' : p.label}
                  on={filters.tier === p.id}
                  onPress={() => setFilters({ tier: p.id })}
                />
              ))}
            </View>

            <TouchableOpacity style={styles.done} onPress={() => setSheet(null)} accessibilityRole="button">
              <Text style={styles.doneText}>{count === 1 ? 'Show 1 opening' : `Show ${count} openings`}</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
};

const Choice: React.FC<{ label: string; on: boolean; onPress: () => void }> = ({ label, on, onPress }) => {
  const styles = useThemedStyles(makeStyles);
  return (
    <TouchableOpacity
      style={[styles.choice, on && styles.choiceOn]}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: on }}
    >
      <Text style={[styles.choiceText, on && styles.choiceTextOn]}>{label}</Text>
    </TouchableOpacity>
  );
};

/** The sport circles. */
const SPORT_D = 54;
/** Map and Filters buttons. */
const ROUND = 38;
const DATE_D = 36;

const makeStyles = (c: ThemeColors) =>
  StyleSheet.create({
    muted: { color: c.textMuted },
    faint: { color: c.textFaint },
    body: { color: c.textBody },
    // Sport glyphs: solid shape, with seams cut out in the circle's own color.
    glyph: { color: c.textBody },
    glyphCut: { color: c.surface },

    // 1. Sports
    sportRow: { gap: 6, paddingHorizontal: 12, paddingTop: 4 },
    sportItem: { width: 66, alignItems: 'center', gap: 5 },
    sportCircle: {
      width: SPORT_D,
      height: SPORT_D,
      borderRadius: SPORT_D / 2,
      borderWidth: 1,
      borderColor: c.border,
      backgroundColor: c.surface,
      alignItems: 'center',
      justifyContent: 'center',
    },
    sportCircleOn: { backgroundColor: BRAND_COLORS.lime, borderColor: BRAND_COLORS.lime },
    allText: { color: c.textBody, fontSize: 13, fontWeight: '900', letterSpacing: 0.5 },
    allTextOn: { color: BRAND_COLORS.navy },
    sportLabel: { maxWidth: 66, color: c.textMuted, fontSize: 11, fontWeight: '700' },
    sportLabelOn: { color: c.text, fontWeight: '900' },

    // 2. Tabs
    tabs: { flexDirection: 'row', marginTop: 14, paddingHorizontal: 8, borderBottomWidth: 1, borderBottomColor: c.border },
    tab: { flex: 1, alignItems: 'center', paddingTop: 6 },
    tabText: { color: c.textMuted, fontSize: 13, fontWeight: '800', letterSpacing: 0.6, paddingBottom: 9 },
    tabTextOn: { color: c.text, fontWeight: '900' },
    underline: { alignSelf: 'stretch', marginHorizontal: 6, height: 3, borderTopLeftRadius: 3, borderTopRightRadius: 3, marginBottom: -1 },
    underlineOn: { backgroundColor: c.accent },

    // 3. Days
    days: { flexDirection: 'row', paddingHorizontal: 10, marginTop: 12 },
    day: { flex: 1, alignItems: 'center', gap: 5 },
    weekday: { color: c.textMuted, fontSize: 11, fontWeight: '800', letterSpacing: 0.4 },
    weekdayToday: { color: c.accent, fontWeight: '900' },
    dateCircle: {
      width: DATE_D,
      height: DATE_D,
      borderRadius: DATE_D / 2,
      alignItems: 'center',
      justifyContent: 'center',
      borderWidth: 1.5,
      borderColor: 'transparent',
    },
    dateToday: { borderColor: c.accent },
    dateOn: { backgroundColor: BRAND_COLORS.lime, borderColor: BRAND_COLORS.lime },
    dateText: { color: c.text, fontSize: 16, fontWeight: '800' },
    dateTextOn: { color: BRAND_COLORS.navy, fontWeight: '900' },

    // 4. Area, distance, buttons
    row4: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 16, marginTop: 14 },
    dropdowns: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 12 },
    dropdown: { flexDirection: 'row', alignItems: 'center', gap: 3, minWidth: 0, height: ROUND },
    // When space runs out, the area name gives way before the distance.
    placeDrop: { flexShrink: 2 },
    distanceDrop: { flexShrink: 1 },
    placeText: { flexShrink: 1, color: c.text, fontSize: 15, fontWeight: '900' },
    distanceText: { flexShrink: 1, color: c.textBody, fontSize: 14, fontWeight: '700' },
    round: {
      flexShrink: 0,
      width: ROUND,
      height: ROUND,
      borderRadius: ROUND / 2,
      borderWidth: 1,
      borderColor: c.border,
      backgroundColor: c.surface,
      alignItems: 'center',
      justifyContent: 'center',
    },
    roundOn: { backgroundColor: BRAND_COLORS.lime, borderColor: BRAND_COLORS.lime },
    mapRound: { backgroundColor: BRAND_COLORS.lime, borderColor: BRAND_COLORS.lime },
    badge: {
      position: 'absolute',
      top: -5,
      right: -6,
      minWidth: 19,
      height: 19,
      paddingHorizontal: 4,
      borderRadius: 10,
      backgroundColor: BRAND_COLORS.navy,
      borderWidth: 1.5,
      borderColor: c.base,
      alignItems: 'center',
      justifyContent: 'center',
    },
    badgeText: { color: BRAND_COLORS.lime, fontSize: 10, fontWeight: '900' },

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
    searchInput: { flex: 1, minWidth: 0, color: c.text, fontSize: 15, paddingVertical: 0 },

    // Distance menu
    centerBackdrop: { flex: 1, backgroundColor: 'rgba(1, 21, 48, 0.55)', justifyContent: 'center', padding: 32 },
    menu: { borderRadius: 16, backgroundColor: c.sheet, paddingVertical: 6, borderWidth: 1, borderColor: c.border },
    menuRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 18, height: 48 },
    menuText: { color: c.textBody, fontSize: 15, fontWeight: '600' },
    menuTextOn: { color: c.accent, fontWeight: '800' },

    // Filters sheet
    sheetWrap: { flex: 1, justifyContent: 'flex-end' },
    // Fills the sheet's wrapper (absoluteFillObject was removed in newer React Native).
    sheetBackdrop: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: 'rgba(1, 21, 48, 0.55)' },
    sheet: {
      backgroundColor: c.sheet,
      borderTopLeftRadius: 20,
      borderTopRightRadius: 20,
      paddingHorizontal: 20,
      paddingTop: 8,
      borderWidth: 1,
      borderColor: c.border,
    },
    grabber: { alignSelf: 'center', width: 40, height: 4, borderRadius: 2, backgroundColor: c.borderStrong, marginBottom: 10 },
    sheetHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 },
    sheetTitle: { color: c.text, fontSize: 18, fontWeight: '900' },
    reset: { color: c.accent, fontSize: 14, fontWeight: '800' },
    resetOff: { color: c.textFaint },
    groupLabel: { color: c.textMuted, fontSize: 12, fontWeight: '900', letterSpacing: 1, marginTop: 16, marginBottom: 8, textTransform: 'uppercase' },
    choiceRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
    choice: {
      height: 36,
      paddingHorizontal: 14,
      borderRadius: 999,
      borderWidth: 1,
      borderColor: c.border,
      backgroundColor: c.surface,
      justifyContent: 'center',
    },
    choiceOn: { backgroundColor: BRAND_COLORS.lime, borderColor: BRAND_COLORS.lime },
    choiceText: { color: c.textBody, fontSize: 14, fontWeight: '700' },
    choiceTextOn: { color: BRAND_COLORS.navy, fontWeight: '900' },
    done: {
      marginTop: 22,
      height: 48,
      borderRadius: 14,
      backgroundColor: BRAND_COLORS.lime,
      alignItems: 'center',
      justifyContent: 'center',
    },
    doneText: { color: BRAND_COLORS.navy, fontSize: 16, fontWeight: '900' },
  });
