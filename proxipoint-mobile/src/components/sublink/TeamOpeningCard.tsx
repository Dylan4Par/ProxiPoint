import React, { useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Linking, Modal, Platform, Pressable, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useKeyboardHeight } from '../common/KeyboardAwareScrollView';
import { ChevronRight, Users, X } from 'lucide-react-native';
import { SportBall } from './SportBall';
import { BRAND_COLORS } from '../../lib/brand';
import { askState, leagueLine, needLine, teamsNeedLine, wantedLine, type TeamOpening } from '../../lib/teamOpenings';
import { formatDistanceIn, useUnits } from '../../lib/units';
import { useAuthStore } from '../../stores/useAuthStore';
import { useTeamOpeningsStore } from '../../stores/useTeamOpeningsStore';
import { useThemedStyles, type ThemeColors } from '../../theme/ThemeContext';

const SITE = 'https://sublink.team';

/**
 * A team looking for players (Need Players): who they need, the league, where, and my button:
 * Ask to join, Requested (take it back), Approved (finish joining on sublink.team), or On the team.
 */
export const TeamOpeningCard: React.FC<{ opening: TeamOpening; highlighted?: boolean; onToast?: (text: string) => void }> = ({
  opening: o,
  highlighted,
  onToast,
}) => {
  const styles = useThemedStyles(makeStyles);
  const units = useUnits();
  const ask = useTeamOpeningsStore((s) => s.ask);
  const withdraw = useTeamOpeningsStore((s) => s.withdraw);
  const askToSignIn = useAuthStore((s) => s.askToSignIn);
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const state = askState(o);
  const wanted = wantedLine(o);
  const where = [o.placeName, formatDistanceIn(o.distanceM, units)].filter(Boolean).join(' · ');
  const toast = (t: string) => onToast?.(t);

  const takeBack = async () => {
    setBusy(true);
    try {
      await withdraw(o.id);
      toast('Request taken back');
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={[styles.card, highlighted && styles.cardOn]} testID={`team-opening-${o.id}`}>
      <View style={styles.top}>
        <View style={styles.ball}>
          <SportBall sport={o.sport} size={34} cut={styles.card.backgroundColor as string} />
        </View>
        <View style={styles.flex}>
          <Text style={styles.name} numberOfLines={1}>
            {o.teamName}
          </Text>
          <Text style={styles.league} numberOfLines={2}>
            {leagueLine(o) || o.sportName}
          </Text>
        </View>
      </View>
      <View style={styles.needRow}>
        <Text style={styles.need}>{needLine(o)}</Text>
        {wanted ? <Text style={styles.pill}>{wanted}</Text> : null}
        <Text style={styles.pill}>{`${o.members} on the roster`}</Text>
        {o.adultsOnly ? <Text style={styles.pill}>18+</Text> : null}
      </View>
      {where ? <Text style={styles.where}>{where}</Text> : null}
      {o.note ? <Text style={styles.note}>{`“${o.note}”`}</Text> : null}

      {state === 'ask' ? (
        <TouchableOpacity
          style={styles.primary}
          onPress={() => {
            if (askToSignIn('Sign up to ask to join teams looking for players.')) return;
            setAsking(true);
          }}
          accessibilityRole="button"
          testID={`ask-${o.id}`}
        >
          <Text style={styles.primaryText}>Ask to join</Text>
        </TouchableOpacity>
      ) : state === 'pending' ? (
        <View style={styles.row}>
          <Text style={[styles.status, styles.flex]}>Requested. The captain will answer.</Text>
          <TouchableOpacity onPress={() => void takeBack()} disabled={busy} accessibilityRole="button" hitSlop={8}>
            {busy ? <ActivityIndicator /> : <Text style={styles.link}>Take it back</Text>}
          </TouchableOpacity>
        </View>
      ) : state === 'approved' ? (
        <TouchableOpacity
          style={styles.primary}
          onPress={() => o.joinCode && void Linking.openURL(`${SITE}/join/${o.joinCode}`)}
          accessibilityRole="link"
        >
          <Text style={styles.primaryText}>Approved! Finish joining</Text>
        </TouchableOpacity>
      ) : (
        <Text style={styles.status}>{state === 'on_team' ? 'You’re on this team.' : 'They went with other players this time.'}</Text>
      )}
      {state === 'approved' ? <Text style={styles.hint}>Accept the team’s waiver on sublink.team to finish.</Text> : null}

      {asking ? (
        <AskSheet
          opening={o}
          onClose={() => setAsking(false)}
          onSend={async (note) => {
            await ask(o.id, note);
            setAsking(false);
            toast(`Asked to join ${o.teamName}`);
          }}
        />
      ) : null}
    </View>
  );
};

const AskSheet: React.FC<{ opening: TeamOpening; onClose: () => void; onSend: (note: string) => Promise<void> }> = ({ opening, onClose, onSend }) => {
  const styles = useThemedStyles(makeStyles);
  const insets = useSafeAreaInsets();
  // Lift the sheet above the keyboard so what you type stays in view.
  const kb = useKeyboardHeight();
  const lifted = Platform.OS === 'android' && kb > 0;
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.sheetWrap}>
        <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel="Close" />
        <View style={[styles.sheet, { paddingBottom: lifted ? 16 : 16 + insets.bottom }, lifted ? { marginBottom: kb } : null]}>
          <View style={styles.row}>
            <Text style={[styles.sheetTitle, styles.flex]} numberOfLines={1}>{`Ask to join ${opening.teamName}`}</Text>
            <TouchableOpacity onPress={onClose} accessibilityRole="button" accessibilityLabel="Close" hitSlop={10}>
              <X size={22} color={styles.muted.color} />
            </TouchableOpacity>
          </View>
          <Text style={styles.hint}>
            The captains see your first name and last initial, your level and positions, and your games played. If they approve, you’re on the
            roster.
          </Text>
          <TextInput
            value={note}
            onChangeText={(t) => setNote(t.slice(0, 280))}
            placeholder="A note for the captain (optional), e.g. “I play setter, free Thursdays”"
            placeholderTextColor={styles.muted.color}
            style={styles.input}
            multiline
            maxLength={280}
          />
          {error ? <Text style={styles.error}>{error}</Text> : null}
          <TouchableOpacity
            style={styles.primary}
            disabled={busy}
            onPress={async () => {
              setBusy(true);
              setError(null);
              try {
                await onSend(note.trim());
              } catch (e) {
                setError(e instanceof Error ? e.message : 'Try again.');
                setBusy(false);
              }
            }}
            accessibilityRole="button"
          >
            {busy ? <ActivityIndicator color={BRAND_COLORS.navy} /> : <Text style={styles.primaryText}>Send request</Text>}
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
};

/** A compact row for a team looking for players (Discover and the map); opens the Teams page. */
export const TeamOpeningRow: React.FC<{ opening: TeamOpening; distance?: string | null; onPress: () => void }> = ({ opening: o, distance, onPress }) => {
  const styles = useThemedStyles(makeStyles);
  return (
    <TouchableOpacity
      style={styles.rowCard}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${o.teamName}, ${needLine(o)}`}
      testID={`team-opening-row-${o.id}`}
    >
      <SportBall sport={o.sport} size={30} cut={styles.card.backgroundColor as string} />
      <View style={styles.flex}>
        <Text style={styles.rowName} numberOfLines={1}>
          {o.teamName}
        </Text>
        <Text style={styles.rowLine} numberOfLines={1}>
          {[needLine(o), leagueLine(o) || o.placeName, distance].filter(Boolean).join(' · ')}
        </Text>
      </View>
      <ChevronRight size={18} color={styles.muted.color} />
    </TouchableOpacity>
  );
};

/** Under a league card on Discover and the map: "2 teams need players ›" (opens the Teams page). */
export const TeamsNeedStrip: React.FC<{ count: number; onPress: () => void }> = ({ count, onPress }) => {
  const styles = useThemedStyles(makeStyles);
  return (
    <TouchableOpacity style={styles.strip} onPress={onPress} accessibilityRole="button" testID="teams-need-strip">
      <Users size={16} color={BRAND_COLORS.navy} strokeWidth={2.4} />
      <Text style={styles.stripText}>{teamsNeedLine(count)}</Text>
      <Text style={styles.stripLink}>See teams</Text>
      <ChevronRight size={16} color={BRAND_COLORS.navy} strokeWidth={2.6} />
    </TouchableOpacity>
  );
};

const makeStyles = (c: ThemeColors) =>
  StyleSheet.create({
    flex: { flex: 1, minWidth: 0 },
    muted: { color: c.textMuted },
    row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
    card: { borderRadius: 18, backgroundColor: c.surface, borderWidth: 1, borderColor: c.border, padding: 14 },
    cardOn: { borderColor: c.accent, borderWidth: 2 },
    top: { flexDirection: 'row', alignItems: 'center', gap: 12 },
    ball: { width: 44, height: 44, borderRadius: 22, backgroundColor: c.base, alignItems: 'center', justifyContent: 'center' },
    name: { color: c.text, fontSize: 17, fontWeight: '900' },
    league: { color: c.textSecondary, fontSize: 13.5, marginTop: 1 },
    needRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6, marginTop: 10 },
    need: {
      color: BRAND_COLORS.navy,
      backgroundColor: BRAND_COLORS.lime,
      fontSize: 13,
      fontWeight: '900',
      paddingHorizontal: 10,
      paddingVertical: 4,
      borderRadius: 999,
      overflow: 'hidden',
    },
    pill: {
      color: c.textBody,
      fontSize: 12.5,
      paddingHorizontal: 9,
      paddingVertical: 4,
      borderRadius: 8,
      backgroundColor: c.surfaceDim,
      borderWidth: 1,
      borderColor: c.border,
      overflow: 'hidden',
    },
    where: { color: c.textSecondary, fontSize: 13.5, marginTop: 8 },
    note: { color: c.textBody, fontSize: 14, marginTop: 6, fontStyle: 'italic' },
    primary: { marginTop: 12, height: 44, borderRadius: 22, backgroundColor: BRAND_COLORS.lime, alignItems: 'center', justifyContent: 'center' },
    primaryText: { color: BRAND_COLORS.navy, fontSize: 15, fontWeight: '900' },
    status: { color: c.textSecondary, fontSize: 14, fontWeight: '700', marginTop: 12 },
    link: { color: c.accent, fontSize: 14, fontWeight: '800', marginTop: 12 },
    hint: { color: c.textMuted, fontSize: 12.5, marginTop: 6, lineHeight: 17 },
    error: { color: c.danger, fontSize: 13.5, marginTop: 8 },
    sheetWrap: { flex: 1, justifyContent: 'flex-end' },
    // Edge to edge, written out (absoluteFillObject was removed in newer React Native).
    backdrop: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: 'rgba(0,0,0,0.45)' },
    sheet: { backgroundColor: c.sheet, borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingHorizontal: 18, paddingTop: 16 },
    sheetTitle: { color: c.text, fontSize: 19, fontWeight: '900' },
    input: {
      minHeight: 70,
      marginTop: 12,
      padding: 12,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: c.borderStrong,
      color: c.text,
      fontSize: 15,
      textAlignVertical: 'top',
    },
    strip: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      marginTop: -6,
      paddingHorizontal: 14,
      paddingTop: 14,
      paddingBottom: 8,
      borderBottomLeftRadius: 18,
      borderBottomRightRadius: 18,
      backgroundColor: BRAND_COLORS.lime,
      zIndex: -1,
    },
    rowCard: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      padding: 12,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: BRAND_COLORS.lime,
      backgroundColor: c.surface,
    },
    rowName: { color: c.text, fontSize: 15.5, fontWeight: '900' },
    rowLine: { color: c.textSecondary, fontSize: 13, marginTop: 2 },
    stripText: { flex: 1, color: BRAND_COLORS.navy, fontSize: 13.5, fontWeight: '900' },
    stripLink: { color: BRAND_COLORS.navy, fontSize: 13, fontWeight: '800' },
  });
