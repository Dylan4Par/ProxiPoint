import React, { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Check, ChevronDown, Map as MapIcon, MapPin, Search, Settings, SlidersHorizontal, X } from 'lucide-react-native';
import { SportIcon } from './SportIcon';
import { BRAND_COLORS } from '../../lib/brand';
import { DEFAULT_OPENING_FILTERS, GENDER_PILLS, SPORT_PILLS, TIER_PILLS, TIME_WINDOWS, activeFilterCount } from '../../lib/sublinkOpenings';
import { searchRanges, useUnits } from '../../lib/units';
import { useThemedStyles, type ThemeColors } from '../../theme/ThemeContext';
import type { OpeningFilterState } from '../../types/sublink';

interface Props {
  filters: OpeningFilterState;
  setFilters: (patch: Partial<OpeningFilterState>) => void;
  /** "Your area", "Near me" or a city. */
  placeLabel: string;
  onPickLocation: () => void;
  /** How many openings the filters show (Map (N), and the sheet's Show button). */
  count: number;
  onOpenMap: () => void;
  onOpenSettings: () => void;
}

/**
 * SubLink Discover's header, three rows that fit 360–412 dp without overlapping:
 *   1. Area · distance (shrink and cut off with …) | Map (N) · Settings (fixed width).
 *      Under 400 dp it tightens (no pin icon, less padding) so 360 dp fits "Your area · Any distance".
 *   2. Search, full width
 *   3. Filters (gender, tier, timeframe in a bottom sheet, with a count of those set) | sport
 *      icon pills, scrolling sideways
 */
export const TopFilterHeader: React.FC<Props> = ({
  filters,
  setFilters,
  placeLabel,
  onPickLocation,
  count,
  onOpenMap,
  onOpenSettings,
}) => {
  const styles = useThemedStyles(makeStyles);
  const insets = useSafeAreaInsets();
  const units = useUnits();
  const ranges = searchRanges(units);
  const compact = useWindowDimensions().width < 400;
  const [sheet, setSheet] = useState<'distance' | 'filters' | null>(null);
  const setCount = activeFilterCount(filters);
  const distanceLabel =
    filters.maxDistanceMeters == null
      ? 'Any distance'
      : ranges.find((r) => r.meters === filters.maxDistanceMeters)?.label ?? 'Any distance';

  return (
    <View>
      {/* Row 1: area and distance on the left; Map (N) and Settings on the right */}
      <View style={[styles.row1, compact && styles.row1Compact]}>
        <View style={styles.row1Left}>
          <TouchableOpacity
            style={[styles.pill, styles.placePill, compact && styles.pillCompact]}
            onPress={onPickLocation}
            accessibilityRole="button"
            accessibilityLabel={`Area: ${placeLabel}`}
          >
            {compact ? null : <MapPin size={14} color={styles.muted.color} />}
            <Text style={styles.pillText} numberOfLines={1}>
              {placeLabel}
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.pill, styles.distancePill, compact && styles.pillCompact]}
            onPress={() => setSheet('distance')}
            accessibilityRole="button"
            accessibilityLabel={`Distance: ${distanceLabel}`}
          >
            <Text style={styles.pillText} numberOfLines={1}>
              {distanceLabel}
            </Text>
            <ChevronDown size={14} color={styles.muted.color} />
          </TouchableOpacity>
        </View>
        <TouchableOpacity
          style={[styles.mapPill, compact && styles.mapPillCompact]}
          onPress={onOpenMap}
          accessibilityRole="button"
          accessibilityLabel={`Show ${count} on the map`}
        >
          <MapIcon size={15} color={BRAND_COLORS.navy} strokeWidth={2.4} />
          <Text style={styles.mapText}>Map ({count > 99 ? '99+' : count})</Text>
        </TouchableOpacity>
        <TouchableOpacity style={[styles.gear, compact && styles.gearCompact]} onPress={onOpenSettings} accessibilityRole="button" accessibilityLabel="Settings">
          <Settings size={20} color={styles.muted.color} />
        </TouchableOpacity>
      </View>

      {/* Row 2: search */}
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
        />
        {filters.query ? (
          <TouchableOpacity onPress={() => setFilters({ query: '' })} accessibilityLabel="Clear search" hitSlop={8}>
            <X size={18} color={styles.muted.color} />
          </TouchableOpacity>
        ) : null}
      </View>

      {/* Row 3: Filters, then sport icon pills scrolling sideways */}
      <View style={styles.row3}>
        <TouchableOpacity
          style={[styles.filtersPill, setCount > 0 && styles.filtersPillSet]}
          onPress={() => setSheet('filters')}
          accessibilityRole="button"
          accessibilityLabel={setCount ? `Filters, ${setCount} set` : 'Filters'}
        >
          <SlidersHorizontal size={15} color={setCount ? BRAND_COLORS.navy : styles.body.color} strokeWidth={2.2} />
          <Text style={[styles.filtersText, setCount > 0 && styles.filtersTextSet]}>Filters</Text>
          {setCount > 0 ? (
            <View style={styles.countBadge}>
              <Text style={styles.countText}>{setCount}</Text>
            </View>
          ) : null}
        </TouchableOpacity>
        <View style={styles.divider} />
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.sportScroll}
          contentContainerStyle={styles.sportRow}
        >
          {SPORT_PILLS.map((p) => {
            const on = filters.sport === p.id;
            return (
              <TouchableOpacity
                key={p.id}
                style={[p.id === 'all' ? styles.sportAll : styles.sportIcon, on && styles.sportOn]}
                onPress={() => setFilters({ sport: p.id })}
                accessibilityRole="button"
                accessibilityLabel={p.id === 'all' ? 'All sports' : p.label}
                accessibilityState={{ selected: on }}
              >
                {p.id === 'all' ? (
                  <Text style={[styles.sportAllText, on && styles.sportAllTextOn]}>All</Text>
                ) : (
                  <SportIcon
                    sport={p.id}
                    size={26}
                    color={on ? BRAND_COLORS.navy : styles.glyph.color}
                    cut={on ? BRAND_COLORS.lime : styles.glyphCut.color}
                  />
                )}
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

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

      {/* Filters bottom sheet: gender, skill tier, timeframe */}
      <Modal visible={sheet === 'filters'} transparent animationType="slide" onRequestClose={() => setSheet(null)}>
        <View style={styles.sheetWrap}>
          <Pressable style={styles.sheetBackdrop} onPress={() => setSheet(null)} accessibilityLabel="Close filters" />
          <View style={[styles.sheet, { paddingBottom: 16 + insets.bottom }]}>
            <View style={styles.grabber} />
            <View style={styles.sheetHead}>
              <Text style={styles.sheetTitle}>Filters</Text>
              <TouchableOpacity
                onPress={() =>
                  setFilters({
                    gender: DEFAULT_OPENING_FILTERS.gender,
                    tier: DEFAULT_OPENING_FILTERS.tier,
                    timeWindow: DEFAULT_OPENING_FILTERS.timeWindow,
                  })
                }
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

            <Text style={styles.groupLabel}>Timeframe</Text>
            <View style={styles.choiceRow}>
              {TIME_WINDOWS.map((w) => (
                <Choice key={w.id} label={w.label} on={filters.timeWindow === w.id} onPress={() => setFilters({ timeWindow: w.id })} />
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

const PILL_H = 34;
/** Row 3's round sport buttons, and the Filters pill beside them. */
const SPORT_D = 42;

const makeStyles = (c: ThemeColors) =>
  StyleSheet.create({
    muted: { color: c.textMuted },
    faint: { color: c.textFaint },
    body: { color: c.textBody },
    // Sport glyphs: solid shape, with seams cut out in the button's own color.
    glyph: { color: c.textBody },
    glyphCut: { color: c.surface },

    // Row 1
    row1: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 6,
      paddingHorizontal: 16,
    },
    row1Compact: { paddingHorizontal: 14 },
    // Area + distance share what's left after Map and Settings, and cut off with … if tight.
    row1Left: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 6 },
    pill: {
      height: PILL_H,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      paddingHorizontal: 10,
      borderRadius: 999,
      backgroundColor: c.surface,
      borderWidth: 1,
      borderColor: c.border,
      minWidth: 0,
    },
    pillCompact: { paddingHorizontal: 9, gap: 3 },
    // When space runs out, the area name gives way before the distance.
    placePill: { flexShrink: 2 },
    distancePill: { flexShrink: 1 },
    pillText: { flexShrink: 1, color: c.textBody, fontSize: 13, fontWeight: '700' },
    mapPill: {
      flexShrink: 0,
      height: PILL_H,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      paddingHorizontal: 11,
      borderRadius: 999,
      backgroundColor: BRAND_COLORS.lime,
    },
    mapPillCompact: { paddingHorizontal: 10, gap: 4 },
    mapText: { color: BRAND_COLORS.navy, fontSize: 13, fontWeight: '900' },
    gear: { flexShrink: 0, width: 34, height: PILL_H, alignItems: 'center', justifyContent: 'center' },
    gearCompact: { width: 30 },

    // Row 2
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

    // Row 3
    row3: { flexDirection: 'row', alignItems: 'center', marginTop: 10, paddingLeft: 16 },
    filtersPill: {
      flexShrink: 0,
      height: SPORT_D,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      paddingHorizontal: 12,
      borderRadius: 999,
      borderWidth: 1,
      borderColor: c.borderStrong,
      backgroundColor: c.surface,
    },
    filtersPillSet: { backgroundColor: BRAND_COLORS.lime, borderColor: BRAND_COLORS.lime },
    filtersText: { color: c.textBody, fontSize: 13, fontWeight: '800' },
    filtersTextSet: { color: BRAND_COLORS.navy },
    countBadge: {
      minWidth: 18,
      height: 18,
      paddingHorizontal: 5,
      borderRadius: 9,
      backgroundColor: BRAND_COLORS.navy,
      alignItems: 'center',
      justifyContent: 'center',
    },
    countText: { color: BRAND_COLORS.lime, fontSize: 11, fontWeight: '900' },
    divider: { width: 1, height: 22, marginLeft: 8, backgroundColor: c.border },
    sportScroll: { flex: 1 },
    sportRow: { gap: 8, paddingLeft: 8, paddingRight: 16, alignItems: 'center' },
    sportAll: {
      height: SPORT_D,
      minWidth: SPORT_D,
      paddingHorizontal: 12,
      alignItems: 'center',
      borderRadius: 999,
      borderWidth: 1,
      borderColor: c.border,
      backgroundColor: c.surface,
      justifyContent: 'center',
    },
    sportIcon: {
      width: SPORT_D,
      height: SPORT_D,
      borderRadius: SPORT_D / 2,
      borderWidth: 1,
      borderColor: c.border,
      backgroundColor: c.surface,
      alignItems: 'center',
      justifyContent: 'center',
    },
    sportOn: { backgroundColor: BRAND_COLORS.lime, borderColor: BRAND_COLORS.lime },
    sportAllText: { color: c.textBody, fontSize: 13, fontWeight: '800' },
    sportAllTextOn: { color: BRAND_COLORS.navy },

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
