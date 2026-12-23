import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  ScrollView,
  Share,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CalendarClock, Globe, Lock, MapPin, Minus, Plus, X } from 'lucide-react-native';
import { SportBall } from './SportBall';
import { WhenChip } from '../discovery/WhenChip';
import { useKeyboardHeight } from '../common/KeyboardAwareScrollView';
import { BRAND_COLORS, COMMUNITIES_ON } from '../../lib/brand';
import { useChannels } from '../../lib/channels';
import {
  EVENT_GENDERS,
  EVENT_KINDS,
  EVENT_LEVELS,
  MAX_SPOTS,
  TITLE_HINT,
  VISIBILITY_NOTE,
  dateChipLabel,
  draftProblem,
  eventRequest,
  inviteMessage,
  newDraft,
  withDatePart,
  type EventDraft,
} from '../../lib/createEvent';
import { SPORT_PILLS, clockLabel } from '../../lib/sublinkOpenings';
import { fetchMyTeams, fetchOpening, postEvent, PostEventError, searchPlaces, type PlaceResult } from '../../services/sublinkApi';
import { useAuthStore } from '../../stores/useAuthStore';
import { useOpeningsStore } from '../../stores/useOpeningsStore';
import { useTheme, useThemedStyles, type ThemeColors } from '../../theme/ThemeContext';

const SPORTS = SPORT_PILLS.filter((p) => p.id !== 'all') as Array<{ id: Exclude<(typeof SPORT_PILLS)[number]['id'], 'all'>; label: string }>;

async function token(): Promise<string | null> {
  try {
    return await useAuthStore.getState().accessToken();
  } catch {
    return null;
  }
}

/**
 * SubLink's Create Event (the + menu's Add Event): Public or Invite-Only, then the event type,
 * title, sport, level and gender, the facility (search, or "Here" for where you are), when
 * (Now or a date and time), spots and cost, the waiver, and an optional team or community.
 * POST EVENT posts it (POST /api/v1/sublink/openings). An Invite-Only event opens the share sheet
 * with its link; a public one shows up on Discover and the map.
 */
export const CreateEventSheet: React.FC<{
  visible: boolean;
  /** Where you are (the "Here" button, and what nearby means for the place search). */
  myLocation: { latitude: number; longitude: number };
  onClose: () => void;
}> = ({ visible, myLocation, onClose }) => {
  const styles = useThemedStyles(createStyles);
  const { colors: c } = useTheme();
  const insets = useSafeAreaInsets();
  const keyboard = useKeyboardHeight();
  const addOpening = useOpeningsStore((s) => s.addOpening);
  const channels = useChannels();
  const communities = useMemo(() => (COMMUNITIES_ON ? channels.filter((ch) => ch.joined) : []), [channels]);

  const [d, setD] = useState<EventDraft>(() => newDraft(new Date()));
  const set = (patch: Partial<EventDraft>) => setD((cur) => ({ ...cur, ...patch }));
  const [tried, setTried] = useState(false);
  const [posting, setPosting] = useState(false);
  const [postError, setPostError] = useState<string | null>(null);
  const [teams, setTeams] = useState<Array<{ id: string; name: string; hasWaiver: boolean }>>([]);

  // A fresh draft each time it opens, and your teams for the Community / Team row.
  useEffect(() => {
    if (!visible) return;
    setD(newDraft(new Date()));
    setTried(false);
    setPostError(null);
    setPlaceText('');
    setResults([]);
    let live = true;
    void token().then(fetchMyTeams).then((list) => live && setTeams(list)).catch(() => undefined);
    return () => {
      live = false;
    };
  }, [visible]);

  // ---- Facility / Venue: type to search; pick a result, or "Here" for where you are.
  const [placeText, setPlaceText] = useState('');
  const [results, setResults] = useState<PlaceResult[]>([]);
  const [searching, setSearching] = useState(false);
  const searchTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const onPlaceText = (text: string) => {
    setPlaceText(text);
    set({ place: null });
    if (searchTimer.current) clearTimeout(searchTimer.current);
    if (text.trim().length < 3) {
      setResults([]);
      return;
    }
    searchTimer.current = setTimeout(async () => {
      setSearching(true);
      try {
        setResults((await searchPlaces(text.trim(), await token())).slice(0, 6));
      } catch {
        setResults([]);
      } finally {
        setSearching(false);
      }
    }, 450);
  };
  useEffect(() => () => {
    if (searchTimer.current) clearTimeout(searchTimer.current);
  }, []);
  const pickPlace = (p: PlaceResult) => {
    set({ place: { venueId: p.venueId, name: p.name, address: p.address, lat: p.lat, lng: p.lng } });
    setPlaceText(p.name);
    setResults([]);
  };
  const useHere = () => {
    const name = placeText.trim() || 'My location';
    set({ place: { name, lat: myLocation.latitude, lng: myLocation.longitude } });
    setPlaceText(name);
    setResults([]);
  };

  const now = new Date();
  const problem = draftProblem(d, now);
  const team = teams.find((t) => t.id === d.teamId) ?? null;

  const post = async () => {
    setTried(true);
    setPostError(null);
    if (problem || posting) return;
    setPosting(true);
    try {
      const t = await token();
      const { id, shareUrl } = await postEvent(eventRequest(d, new Date()), t);
      const opening = await fetchOpening(id, t).catch(() => null);
      if (opening) addOpening(opening);
      const title = opening?.title || d.title.trim() || 'SubLink event';
      onClose();
      if (d.visibility === 'invite') {
        await Share.share({ message: inviteMessage(title, shareUrl) }).catch(() => undefined);
      } else {
        Alert.alert('Event posted', `${title} is on Discover and the map.`);
      }
    } catch (error) {
      setPostError(error instanceof PostEventError ? error.message : "Couldn't post the event. Try again.");
    } finally {
      setPosting(false);
    }
  };

  const Chip: React.FC<{ label: string; on: boolean; onPress: () => void; dark?: boolean; icon?: React.ReactNode; testID?: string }> = ({
    label,
    on,
    onPress,
    dark,
    icon,
    testID,
  }) => (
    <TouchableOpacity
      style={[styles.chip, on && (dark ? styles.chipDark : styles.chipOn)]}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: on }}
      testID={testID}
    >
      {icon}
      <Text style={[styles.chipText, on && (dark ? styles.chipDarkText : styles.chipOnText)]}>{label}</Text>
    </TouchableOpacity>
  );

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <View style={[styles.page, { paddingTop: insets.top + 8 }]} testID="create-event">
        <View style={styles.header}>
          <Text style={styles.title}>CREATE EVENT</Text>
          <TouchableOpacity onPress={onClose} hitSlop={10} accessibilityRole="button" accessibilityLabel="Close" testID="create-event-close">
            <X size={24} color={c.text} strokeWidth={2.25} />
          </TouchableOpacity>
        </View>

        {/* Public / Invite-Only */}
        <View style={styles.segment}>
          {(['public', 'invite'] as const).map((v) => {
            const on = d.visibility === v;
            const Icon = v === 'public' ? Globe : Lock;
            return (
              <TouchableOpacity
                key={v}
                style={[styles.segmentItem, on && styles.segmentOn]}
                onPress={() => set({ visibility: v })}
                accessibilityRole="button"
                accessibilityState={{ selected: on }}
                testID={`create-event-${v}`}
              >
                <Icon size={18} color={on ? c.accent : c.textMuted} strokeWidth={2.25} />
                <Text style={[styles.segmentText, on && styles.segmentTextOn]}>{v === 'public' ? 'Public' : 'Invite-Only'}</Text>
              </TouchableOpacity>
            );
          })}
        </View>
        <Text style={styles.note}>{VISIBILITY_NOTE[d.visibility]}</Text>

        <ScrollView
          style={styles.scroll}
          contentContainerStyle={[styles.card, { marginBottom: 12 + keyboard }]}
          keyboardShouldPersistTaps="handled"
        >
          <Text style={styles.label}>Event Type</Text>
          <View style={styles.wrap}>
            {EVENT_KINDS.map((k) => (
              <Chip key={k.id} label={k.label} on={d.kind === k.id} dark onPress={() => set({ kind: k.id })} testID={`create-event-kind-${k.id}`} />
            ))}
          </View>

          <Text style={styles.label}>Title{d.kind === 'sub' ? <Text style={styles.optional}> (Optional)</Text> : null}</Text>
          <TextInput
            style={[styles.input, tried && problem === 'Give the event a title.' && styles.inputError]}
            value={d.title}
            onChangeText={(title) => set({ title })}
            placeholder={TITLE_HINT[d.kind]}
            placeholderTextColor={c.textFaint}
            maxLength={80}
            testID="create-event-title"
          />

          <Text style={styles.label}>Sport</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row} keyboardShouldPersistTaps="handled">
            {SPORTS.map((s) => (
              <Chip
                key={s.id}
                label={s.label}
                on={d.sport === s.id}
                onPress={() => set({ sport: s.id })}
                icon={<SportBall sport={s.id} size={18} cut={d.sport === s.id ? BRAND_COLORS.lime : c.surface} />}
                testID={`create-event-sport-${s.id}`}
              />
            ))}
          </ScrollView>

          <View style={styles.twoCol}>
            <View style={styles.col}>
              <Text style={styles.label}>Skill Level</Text>
              <View style={styles.wrap}>
                {EVENT_LEVELS.map((l) => (
                  <Chip key={l.id} label={l.label} on={d.level === l.id} onPress={() => set({ level: l.id })} />
                ))}
              </View>
            </View>
            <View style={styles.col}>
              <Text style={styles.label}>Gender</Text>
              <View style={styles.wrap}>
                {EVENT_GENDERS.map((g) => (
                  <Chip key={g.id} label={g.label} on={d.gender === g.id} onPress={() => set({ gender: g.id })} />
                ))}
              </View>
            </View>
          </View>

          <Text style={styles.label}>Facility / Venue</Text>
          <View style={styles.placeRow}>
            <View style={[styles.input, styles.placeInput, tried && !d.place && styles.inputError]}>
              <MapPin size={18} color={c.textMuted} strokeWidth={2} />
              <TextInput
                style={styles.placeText}
                value={placeText}
                onChangeText={onPlaceText}
                placeholder="Search a gym, park or field"
                placeholderTextColor={c.textFaint}
                testID="create-event-place"
              />
              {searching ? <ActivityIndicator size="small" color={c.textMuted} /> : null}
            </View>
            <TouchableOpacity style={styles.hereBtn} onPress={useHere} accessibilityRole="button" accessibilityLabel="Use where you are" testID="create-event-here">
              <MapPin size={22} color={c.accent} fill={c.accent} strokeWidth={1.5} />
              <Text style={styles.hereText}>Here</Text>
            </TouchableOpacity>
          </View>
          {results.length ? (
            <View style={styles.results}>
              {results.map((p, i) => (
                <TouchableOpacity key={`${p.name}-${i}`} style={[styles.result, i > 0 && styles.resultLine]} onPress={() => pickPlace(p)} testID={`create-event-place-${i}`}>
                  <Text style={styles.resultName} numberOfLines={1}>
                    {p.name}
                  </Text>
                  {p.address ? (
                    <Text style={styles.resultAddr} numberOfLines={1}>
                      {p.address}
                    </Text>
                  ) : null}
                </TouchableOpacity>
              ))}
            </View>
          ) : null}
          {d.place ? (
            <TextInput
              style={[styles.input, styles.areaInput]}
              value={d.area}
              onChangeText={(area) => set({ area })}
              placeholder="Court or field (optional), e.g. Court 2"
              placeholderTextColor={c.textFaint}
              maxLength={60}
              testID="create-event-area"
            />
          ) : null}

          <Text style={styles.label}>When</Text>
          <View style={styles.whenRow}>
            <View style={styles.toggle}>
              {(['now', 'schedule'] as const).map((w) => (
                <TouchableOpacity
                  key={w}
                  style={[styles.toggleItem, d.when === w && styles.toggleOn]}
                  onPress={() => set({ when: w })}
                  accessibilityRole="button"
                  accessibilityState={{ selected: d.when === w }}
                  testID={`create-event-when-${w}`}
                >
                  <Text style={[styles.toggleText, d.when === w && styles.toggleTextOn]}>{w === 'now' ? 'Now' : 'Schedule'}</Text>
                </TouchableOpacity>
              ))}
            </View>
            {d.when === 'schedule' ? (
              <View style={styles.whenChips}>
                <CalendarClock size={18} color={c.textMuted} strokeWidth={2} />
                <WhenChip
                  kind="date"
                  date={d.startsAt}
                  minimumDate={now}
                  display={dateChipLabel(d.startsAt, now)}
                  onCommit={(v) => set({ startsAt: withDatePart(d.startsAt, 'date', v) })}
                  testID="create-event-date"
                  label="Date"
                />
                <WhenChip
                  kind="time"
                  date={d.startsAt}
                  display={clockLabel(d.startsAt.toISOString())}
                  onCommit={(v) => set({ startsAt: withDatePart(d.startsAt, 'time', v) })}
                  testID="create-event-time"
                  label="Time"
                />
              </View>
            ) : (
              <Text style={styles.nowNote}>Starts in about 15 minutes</Text>
            )}
          </View>

          <Text style={styles.label}>Spots & Cost</Text>
          <View style={styles.costRow}>
            <View style={styles.stepper}>
              <Text style={styles.stepperLabel}>Spots Needed</Text>
              <TouchableOpacity
                style={styles.stepBtn}
                onPress={() => set({ spots: Math.max(1, d.spots - 1) })}
                accessibilityRole="button"
                accessibilityLabel="Fewer spots"
                testID="create-event-spots-minus"
              >
                <Minus size={16} color={c.text} strokeWidth={2.5} />
              </TouchableOpacity>
              <Text style={styles.stepValue} testID="create-event-spots">
                {d.spots}
              </Text>
              <TouchableOpacity
                style={styles.stepBtn}
                onPress={() => set({ spots: Math.min(MAX_SPOTS, d.spots + 1) })}
                accessibilityRole="button"
                accessibilityLabel="More spots"
                testID="create-event-spots-plus"
              >
                <Plus size={16} color={c.text} strokeWidth={2.5} />
              </TouchableOpacity>
            </View>
            <View style={styles.toggle}>
              {([false, true] as const).map((paid) => (
                <TouchableOpacity
                  key={String(paid)}
                  style={[styles.toggleItem, d.paid === paid && styles.feeOn]}
                  onPress={() => set({ paid })}
                  accessibilityRole="button"
                  accessibilityState={{ selected: d.paid === paid }}
                  testID={`create-event-${paid ? 'fee' : 'free'}`}
                >
                  <Text style={[styles.toggleText, d.paid === paid && styles.feeOnText]}>{paid ? '$ Fee' : 'Free'}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
          {d.paid ? (
            <View style={[styles.input, styles.feeInput, tried && problem?.startsWith('Enter a fee') && styles.inputError]}>
              <Text style={styles.dollar}>$</Text>
              <TextInput
                style={styles.placeText}
                value={d.feeDollars}
                onChangeText={(feeDollars) => set({ feeDollars })}
                placeholder="Per player, e.g. 10"
                placeholderTextColor={c.textFaint}
                keyboardType="decimal-pad"
                maxLength={6}
                testID="create-event-fee-amount"
              />
            </View>
          ) : null}

          {/* SubLink's waiver is always required (it keeps SubLink and Call Sign Solutions from
              being liable); a picked team's own waiver is added to it. */}
          <View style={styles.waiverRow}>
            <View style={styles.waiverCopy}>
              <Text style={styles.waiverTitle}>Require Waiver Sign-Off</Text>
              <Text style={styles.waiverBody}>
                {team?.hasWaiver
                  ? `Players sign the liability waiver and ${team.name}'s waiver before joining.`
                  : 'Players must sign the liability waiver before joining.'}
              </Text>
            </View>
            <Switch
              value
              disabled
              trackColor={{ true: c.accent, false: c.borderStrong }}
              thumbColor={c.white}
              accessibilityLabel="Waiver sign-off is always on"
            />
          </View>

          {/* Adults only (18+): players 16-17 can take spots once a guardian approves and co-signs. */}
          <View style={styles.waiverRow}>
            <View style={styles.waiverCopy}>
              <Text style={styles.waiverTitle}>Adults Only (18+)</Text>
              <Text style={styles.waiverBody}>
                {d.adultsOnly
                  ? 'Players under 18 won’t see this event.'
                  : 'Players 16–17 can join after a parent or guardian approves and co-signs the waivers; you’ll see “Under 18” and their guardian’s email. Turn this on if your facility is 18+ or needs its own minor waiver you can’t collect.'}
              </Text>
            </View>
            <Switch
              value={!!d.adultsOnly}
              onValueChange={(v) => set({ adultsOnly: v })}
              trackColor={{ true: c.accent, false: c.borderStrong }}
              thumbColor={c.white}
              accessibilityLabel="Adults only, 18 and over"
              testID="create-event-adults-only"
            />
          </View>

          <Text style={styles.label}>
            {COMMUNITIES_ON ? 'Community / Team' : 'Team'} <Text style={styles.optional}>(Optional)</Text>
          </Text>
          <View style={styles.wrap}>
            <Chip label="None" on={!d.teamId && !d.community} onPress={() => set({ teamId: null, community: null })} />
            {teams.map((t) => (
              <Chip key={t.id} label={t.name} on={d.teamId === t.id} onPress={() => set({ teamId: t.id, community: null })} />
            ))}
            {communities.map((ch) => (
              <Chip key={ch.id} label={ch.name} on={d.community === ch.handle} onPress={() => set({ community: ch.handle, teamId: null })} />
            ))}
          </View>
        </ScrollView>

        <View style={[styles.footer, { paddingBottom: insets.bottom + 12 }]}>
          {(tried && problem) || postError ? (
            <Text style={styles.error} testID="create-event-error">
              {postError ?? problem}
            </Text>
          ) : null}
          <TouchableOpacity style={[styles.postBtn, posting && styles.postBusy]} onPress={post} disabled={posting} accessibilityRole="button" testID="create-event-post">
            {posting ? <ActivityIndicator color={c.white} /> : <Text style={styles.postText}>POST EVENT</Text>}
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
};

const createStyles = (c: ThemeColors) =>
  StyleSheet.create({
    page: { flex: 1, backgroundColor: c.surfaceDim, paddingHorizontal: 16 },
    header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 10 },
    title: { color: c.text, fontSize: 22, fontWeight: '900', letterSpacing: 0.3 },
    segment: {
      flexDirection: 'row',
      backgroundColor: c.surface,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: c.border,
      padding: 4,
      gap: 4,
    },
    segmentItem: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingVertical: 11, borderRadius: 10 },
    segmentOn: { backgroundColor: c.accentTint, borderWidth: 1, borderColor: c.accent },
    segmentText: { color: c.textMuted, fontSize: 16, fontWeight: '600' },
    segmentTextOn: { color: c.accent, fontWeight: '800' },
    note: { color: c.textMuted, fontSize: 13, marginTop: 8, marginBottom: 10, marginLeft: 2 },
    scroll: { flex: 1 },
    card: {
      backgroundColor: c.surface,
      borderRadius: 18,
      borderWidth: 1,
      borderColor: c.border,
      padding: 14,
      paddingBottom: 18,
    },
    label: { color: c.text, fontSize: 15, fontWeight: '700', marginTop: 14, marginBottom: 8 },
    optional: { color: c.textMuted, fontWeight: '500' },
    wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
    row: { flexDirection: 'row', gap: 8, paddingRight: 8 },
    chip: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      paddingHorizontal: 14,
      paddingVertical: 8,
      borderRadius: 999,
      borderWidth: 1,
      borderColor: c.borderStrong,
      backgroundColor: c.surface,
    },
    chipOn: { backgroundColor: BRAND_COLORS.lime, borderColor: c.accentDeep },
    chipDark: { backgroundColor: c.text, borderColor: c.text },
    chipText: { color: c.text, fontSize: 14, fontWeight: '600' },
    chipOnText: { color: BRAND_COLORS.navy, fontWeight: '800' },
    chipDarkText: { color: c.sheet, fontWeight: '800' },
    input: {
      borderWidth: 1,
      borderColor: c.borderStrong,
      borderRadius: 12,
      paddingHorizontal: 14,
      paddingVertical: 12,
      color: c.text,
      fontSize: 15,
      backgroundColor: c.surface,
    },
    inputError: { borderColor: c.danger },
    twoCol: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 16 },
    col: { flexGrow: 1, flexBasis: 150 },
    placeRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
    placeInput: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 4 },
    placeText: { flex: 1, color: c.text, fontSize: 15, paddingVertical: 8 },
    hereBtn: { alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 },
    hereText: { color: c.accent, fontSize: 12, fontWeight: '700', marginTop: 2 },
    results: { marginTop: 6, borderWidth: 1, borderColor: c.border, borderRadius: 12, backgroundColor: c.surface },
    result: { paddingHorizontal: 14, paddingVertical: 10 },
    resultLine: { borderTopWidth: 1, borderTopColor: c.border },
    resultName: { color: c.text, fontSize: 14, fontWeight: '700' },
    resultAddr: { color: c.textMuted, fontSize: 12, marginTop: 2 },
    areaInput: { marginTop: 8, paddingVertical: 10 },
    whenRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' },
    toggle: { flexDirection: 'row', backgroundColor: c.surfaceDim, borderRadius: 12, borderWidth: 1, borderColor: c.border, padding: 3 },
    toggleItem: { paddingHorizontal: 16, paddingVertical: 8, borderRadius: 9 },
    toggleOn: { backgroundColor: c.surface, borderWidth: 1, borderColor: c.border },
    toggleText: { color: c.textMuted, fontSize: 14, fontWeight: '600' },
    toggleTextOn: { color: c.text, fontWeight: '800' },
    whenChips: { flexDirection: 'row', alignItems: 'center', gap: 6 },
    nowNote: { color: c.textMuted, fontSize: 13 },
    costRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' },
    stepper: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      borderWidth: 1,
      borderColor: c.borderStrong,
      borderRadius: 12,
      paddingHorizontal: 12,
      paddingVertical: 6,
    },
    stepperLabel: { color: c.text, fontSize: 14, fontWeight: '600', marginRight: 2 },
    stepBtn: {
      width: 30,
      height: 30,
      borderRadius: 8,
      borderWidth: 1,
      borderColor: c.borderStrong,
      backgroundColor: c.surfaceDim,
      alignItems: 'center',
      justifyContent: 'center',
    },
    stepValue: { color: c.text, fontSize: 18, fontWeight: '800', minWidth: 22, textAlign: 'center' },
    feeOn: { backgroundColor: c.accentDeep },
    feeOnText: { color: c.white, fontWeight: '800' },
    feeInput: { marginTop: 8, flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 2 },
    dollar: { color: c.textMuted, fontSize: 16, fontWeight: '700' },
    waiverRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 16 },
    waiverCopy: { flex: 1, gap: 3 },
    waiverTitle: { color: c.text, fontSize: 15, fontWeight: '700' },
    waiverBody: { color: c.textMuted, fontSize: 13, lineHeight: 18 },
    footer: { paddingTop: 10, borderTopWidth: 1, borderTopColor: c.border, backgroundColor: c.surfaceDim, marginHorizontal: -16, paddingHorizontal: 16 },
    error: { color: c.danger, fontSize: 13, fontWeight: '600', marginBottom: 8, textAlign: 'center' },
    postBtn: { backgroundColor: c.accentDeep, borderRadius: 14, paddingVertical: 15, alignItems: 'center' },
    postBusy: { opacity: 0.7 },
    postText: { color: c.white, fontSize: 17, fontWeight: '900', letterSpacing: 0.5 },
  });
