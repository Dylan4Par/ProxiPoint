import React, { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CalendarDays, Check, ChevronDown, ChevronLeft, ChevronRight, Map as MapIcon, Search, SlidersHorizontal, X } from 'lucide-react-native';
import { SportBall } from './SportBall';
import { BRAND_COLORS } from '../../lib/brand';
import {
  CALENDAR_MONTHS_AHEAD,
  DEFAULT_OPENING_FILTERS,
  GENDER_PILLS,
  MONTH_NAMES,
  SEGMENTS,
  SPORT_PILLS,
  TIER_PILLS,
  activeFilterCount,
  monthGrid,
  parseDateKey,
  weekStrip,
} from '../../lib/sublinkOpenings';
import { radiusLabel } from '../../lib/playerPrefs';
import { searchRanges, useUnits } from '../../lib/units';
import { usePlayerPrefsStore } from '../../stores/usePlayerPrefsStore';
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
const SHORT_SPORT: Record<string, string> = { all: 'All', ultimate: 'Ultimate', poker: 'Poker', running: 'Running' };
const FULL_WEEKDAY: Record<string, string> = {
  Sun: 'Sunday', Mon: 'Monday', Tue: 'Tuesday', Wed: 'Wednesday', Thu: 'Thursday', Fri: 'Friday', Sat: 'Saturday',
};

/**
 * SubLink Discover's filters, top to bottom:
 *   1. Sport circles with names, edge to edge, scrolling sideways
 *   2. Tabs ALL · SUB SPOTS · LEAGUE · PICKUP, underlined
 *   3. The next 7 days (today first); tap one to see only that day, tap it again for any day
 *   4. "Near me (15 mi)" ⌄ (distance, and a way to change the area) | Calendar (any date, months ahead) · Map (count) · Filters (gender and
 *      skill tier, with a count of those set)
 * The top bar's search button opens a field under row 4 (it stays open while it has text).
 */
export const TopFilterHeader: React.FC<Props> = ({ filters, setFilters, placeLabel, onPickLocation, count, onOpenMap, now, searchOpen }) => {
  const styles = useThemedStyles(makeStyles);
  const insets = useSafeAreaInsets();
  const units = useUnits();
  const ranges = searchRanges(units);
  const [sheet, setSheet] = useState<'distance' | 'filters' | 'calendar' | null>(null);
  const narrow = useWindowDimensions().width < 400;
  const showSearch = searchOpen || !!filters.query;
  const setCount = activeFilterCount(filters);
  const days = weekStrip(now, filters.day);
  // The calendar button lights up when the picked day is past this week (the strip has moved).
  const farDay = !!filters.day && !weekStrip(now).some((d) => d.key === filters.day);
  // Your travel distance (onboarding, Profile) is offered too, when it isn't one of the usual ones.
  const travelM = usePlayerPrefsStore((st) => st.prefs.radiusM);
  const choices =
    ranges.some((r) => r.meters != null && Math.abs(r.meters - travelM) < 400)
      ? ranges
      : [...ranges.filter((r) => r.meters != null && r.meters < travelM), { label: radiusLabel(travelM, units), meters: travelM }, ...ranges.filter((r) => r.meters == null || r.meters > travelM)];
  const distanceLabel =
    filters.maxDistanceMeters == null ? (narrow ? 'any' : 'any distance') : radiusLabel(filters.maxDistanceMeters, units);
  const areaLabel = `${placeLabel} (${distanceLabel})`;

  return (
    <View>
      {/* 1. Sports */}
      <SportPillRow filters={filters} setFilters={setFilters} />

      {/* 2. Tabs */}
      <SegmentTabs filters={filters} setFilters={setFilters} />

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
            onPress={() => setSheet('distance')}
            accessibilityRole="button"
            accessibilityLabel={`Area: ${placeLabel}, ${distanceLabel === 'any' ? 'any distance' : `within ${distanceLabel}`}`}
            testID="discover-area-distance"
          >
            <Text style={styles.placeText} numberOfLines={1}>
              {areaLabel}
            </Text>
            <ChevronDown size={16} color={styles.body.color} strokeWidth={2.4} />
          </TouchableOpacity>
        </View>
        <TouchableOpacity
          style={[styles.round, farDay && styles.roundOn]}
          onPress={() => setSheet('calendar')}
          accessibilityRole="button"
          accessibilityLabel={filters.day ? `Calendar, ${parseDateKey(filters.day).toDateString()} picked` : 'Pick a date'}
        >
          <CalendarDays size={18} color={farDay ? BRAND_COLORS.navy : styles.body.color} strokeWidth={2.2} />
        </TouchableOpacity>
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
            <Text style={styles.menuHead}>{`How far from ${placeLabel === 'Near me' ? 'you' : placeLabel}`}</Text>
            {choices.map((r) => {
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
                    {r.meters == null ? 'Any distance' : `Within ${r.label}${r.meters === travelM ? ' (your travel distance)' : ''}`}
                  </Text>
                  {on ? <Check size={18} color={styles.menuTextOn.color} /> : null}
                </TouchableOpacity>
              );
            })}
            <TouchableOpacity
              style={[styles.menuRow, styles.menuArea]}
              onPress={() => {
                setSheet(null);
                onPickLocation();
              }}
              accessibilityRole="button"
            >
              <Text style={styles.menuAreaText}>Change area…</Text>
            </TouchableOpacity>
          </View>
        </Pressable>
      </Modal>

      {/* Calendar: any date up to a few months out */}
      <CalendarSheet
        visible={sheet === 'calendar'}
        now={now}
        picked={filters.day}
        onPick={(day) => {
          setFilters({ day });
          setSheet(null);
        }}
        onClose={() => setSheet(null)}
      />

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

type RowProps = {
  filters: OpeningFilterState;
  setFilters: (patch: Partial<OpeningFilterState>) => void;
  /** Explore Map: smaller circles with no names, and tabs without the top gap. */
  compact?: boolean;
};

/** The sport circles (All, Volleyball, …). Discover and Explore Map share the pick. */
export const SportPillRow: React.FC<RowProps> = ({ filters, setFilters, compact }) => {
  const styles = useThemedStyles(makeStyles);
  return (
  <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      // A sideways ScrollView grows to fill spare height in a column (it did on Explore Map, leaving
      // a big empty block); keep it to its circles' height.
      style={styles.sportScroll}
      contentContainerStyle={[styles.sportRow, compact && styles.sportRowCompact]}
    >
    {SPORT_PILLS.map((p) => {
      const on = filters.sport === p.id;
      const label = SHORT_SPORT[p.id] ?? p.label;
      return (
        <TouchableOpacity
          key={p.id}
          style={compact ? styles.sportItemCompact : styles.sportItem}
          onPress={() => setFilters({ sport: p.id })}
          accessibilityRole="button"
          accessibilityLabel={p.id === 'all' ? 'All sports' : p.label}
          accessibilityState={{ selected: on }}
        >
          <View style={[styles.sportCircle, compact && styles.sportCircleCompact, on && (p.id === 'all' ? styles.allOn : styles.sportCircleOn)]}>
            {p.id === 'all' ? (
              <Text style={[styles.allText, on && styles.allTextOn]}>ALL</Text>
            ) : (
              <SportBall sport={p.id} size={compact ? 28 : 34} cut={on ? styles.ringFill.color : styles.glyphCut.color} />
            )}
          </View>
          <Text style={[styles.sportLabel, on && styles.sportLabelOn]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.85}>
            {label}
          </Text>
        </TouchableOpacity>
      );
    })}
  </ScrollView>
  );
};

/** The ALL · SUB SPOTS · LEAGUE · PICKUP tabs. Discover and Explore Map share the pick. */
export const SegmentTabs: React.FC<RowProps> = ({ filters, setFilters, compact }) => {
  const styles = useThemedStyles(makeStyles);
  return (
  <ScrollView
    horizontal
    showsHorizontalScrollIndicator={false}
    style={[styles.tabsScroll, compact && styles.tabsCompact]}
    contentContainerStyle={styles.tabs}
  >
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
  </ScrollView>
  );
};

const WEEK_HEAD = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

/** A month at a time; ‹ › to move (this month up to CALENDAR_MONTHS_AHEAD ahead). "Any day" clears. */
const CalendarSheet: React.FC<{
  visible: boolean;
  now: number;
  picked: string | null;
  onPick: (day: string | null) => void;
  onClose: () => void;
}> = ({ visible, now, picked, onPick, onClose }) => {
  const styles = useThemedStyles(makeStyles);
  const insets = useSafeAreaInsets();
  const t = new Date(now);
  const thisMonth = t.getFullYear() * 12 + t.getMonth();
  const startMonth = () => {
    if (!picked) return thisMonth;
    const p = parseDateKey(picked);
    return Math.max(thisMonth, p.getFullYear() * 12 + p.getMonth());
  };
  const [month, setMonth] = useState(startMonth);
  const [wasVisible, setWasVisible] = useState(visible);
  // Each time it opens, show the picked day's month (or this month).
  if (visible !== wasVisible) {
    setWasVisible(visible);
    if (visible) setMonth(startMonth());
  }
  const year = Math.floor(month / 12);
  const m = month % 12;
  const weeks = monthGrid(year, m, now);
  const canBack = month > thisMonth;
  const canNext = month < thisMonth + CALENDAR_MONTHS_AHEAD;
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.sheetWrap}>
        <Pressable style={styles.sheetBackdrop} onPress={onClose} accessibilityLabel="Close calendar" />
        <View style={[styles.sheet, { paddingBottom: 16 + insets.bottom }]}>
          <View style={styles.grabber} />
          <View style={styles.monthHead}>
            <TouchableOpacity
              style={styles.monthArrow}
              onPress={() => canBack && setMonth(month - 1)}
              disabled={!canBack}
              accessibilityRole="button"
              accessibilityLabel="Previous month"
            >
              <ChevronLeft size={22} color={canBack ? styles.body.color : styles.faint.color} />
            </TouchableOpacity>
            <Text style={styles.sheetTitle}>
              {MONTH_NAMES[m]} {year}
            </Text>
            <TouchableOpacity
              style={styles.monthArrow}
              onPress={() => canNext && setMonth(month + 1)}
              disabled={!canNext}
              accessibilityRole="button"
              accessibilityLabel="Next month"
            >
              <ChevronRight size={22} color={canNext ? styles.body.color : styles.faint.color} />
            </TouchableOpacity>
          </View>
          <View style={styles.weekRow}>
            {WEEK_HEAD.map((d, i) => (
              <Text key={i} style={styles.weekHead}>
                {d}
              </Text>
            ))}
          </View>
          {weeks.map((week, wi) => (
            <View key={wi} style={styles.weekRow}>
              {week.map((cell, ci) => {
                if (!cell) return <View key={ci} style={styles.cell} />;
                const on = cell.key === picked;
                return (
                  <TouchableOpacity
                    key={ci}
                    style={styles.cell}
                    onPress={() => onPick(on ? null : cell.key)}
                    disabled={cell.past}
                    accessibilityRole="button"
                    accessibilityLabel={`${MONTH_NAMES[m]} ${cell.date}${cell.isToday ? ', today' : ''}`}
                    accessibilityState={{ selected: on, disabled: cell.past }}
                  >
                    <View style={[styles.cellCircle, cell.isToday && styles.dateToday, on && styles.dateOn]}>
                      <Text style={[styles.cellText, cell.past && styles.cellPast, on && styles.dateTextOn]}>{cell.date}</Text>
                    </View>
                  </TouchableOpacity>
                );
              })}
            </View>
          ))}
          <TouchableOpacity
            style={[styles.anyDay, !picked && styles.anyDayOff]}
            onPress={() => onPick(null)}
            disabled={!picked}
            accessibilityRole="button"
          >
            <Text style={[styles.anyDayText, !picked && styles.anyDayTextOff]}>Any day</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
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
/** Calendar, Map and Filters buttons. */
const ROUND = 36;
const DATE_D = 36;

const makeStyles = (c: ThemeColors) =>
  StyleSheet.create({
    muted: { color: c.textMuted },
    faint: { color: c.textFaint },
    body: { color: c.textBody },
    // The circle behind the sport balls (the soccer ball trims its edge to it).
    glyphCut: { color: c.surface },

    // 1. Sports
    sportRow: { gap: 6, paddingHorizontal: 12, paddingTop: 4 },
    sportItem: { width: 66, alignItems: 'center', gap: 5 },
    sportScroll: { flexGrow: 0, flexShrink: 0 },
    sportRowCompact: { gap: 8, paddingTop: 2, paddingBottom: 8 },
    sportItemCompact: { alignItems: 'center' },
    sportCircleCompact: { width: 44, height: 44, borderRadius: 22 },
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
    // A colored ball keeps its colors when picked: a ring and a light tint instead of a lime fill.
    sportCircleOn: { borderWidth: 2.5, borderColor: c.accent, backgroundColor: c.accentFill },
    ringFill: { color: c.accentFill },
    allOn: { backgroundColor: BRAND_COLORS.lime, borderColor: BRAND_COLORS.lime },
    allText: { color: c.textBody, fontSize: 13, fontWeight: '900', letterSpacing: 0.5 },
    allTextOn: { color: BRAND_COLORS.navy },
    sportLabel: { maxWidth: 66, color: c.textMuted, fontSize: 11, fontWeight: '700' },
    sportLabelOn: { color: c.text, fontWeight: '900' },

    // 2. Tabs
    tabsScroll: { flexGrow: 0, marginTop: 14, borderBottomWidth: 1, borderBottomColor: c.border },
    tabs: { flexGrow: 1, flexDirection: 'row', paddingHorizontal: 8 },
    tabsCompact: { marginTop: 0 },
    tab: { flexGrow: 1, alignItems: 'center', paddingTop: 6, paddingHorizontal: 10 },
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
    row4: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 16, marginTop: 14 },
    dropdowns: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 10, marginRight: 2 },
    dropdown: { flexDirection: 'row', alignItems: 'center', gap: 3, minWidth: 0, height: ROUND },
    // When space runs out, the area name gives way before the distance.
    placeDrop: { flexShrink: 2 },
    placeText: { flexShrink: 1, color: c.text, fontSize: 15, fontWeight: '900' },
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
    menuHead: { color: c.textMuted, fontSize: 12, fontWeight: '800', letterSpacing: 0.6, paddingHorizontal: 18, paddingTop: 8, paddingBottom: 4 },
    menuArea: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: c.border, marginTop: 4 },
    menuAreaText: { color: c.accent, fontSize: 15, fontWeight: '800' },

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
    // Calendar
    monthHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 },
    monthArrow: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
    weekRow: { flexDirection: 'row' },
    weekHead: { flex: 1, textAlign: 'center', color: c.textMuted, fontSize: 12, fontWeight: '800', paddingBottom: 6 },
    cell: { flex: 1, height: 46, alignItems: 'center', justifyContent: 'center' },
    cellCircle: {
      width: 40,
      height: 40,
      borderRadius: 20,
      alignItems: 'center',
      justifyContent: 'center',
      borderWidth: 1.5,
      borderColor: 'transparent',
    },
    cellText: { color: c.text, fontSize: 15, fontWeight: '700' },
    cellPast: { color: c.textFaint, fontWeight: '500' },
    anyDay: {
      marginTop: 14,
      height: 46,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: c.borderStrong,
      alignItems: 'center',
      justifyContent: 'center',
    },
    anyDayOff: { borderColor: c.border },
    anyDayText: { color: c.textBody, fontSize: 15, fontWeight: '800' },
    anyDayTextOff: { color: c.textFaint },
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
