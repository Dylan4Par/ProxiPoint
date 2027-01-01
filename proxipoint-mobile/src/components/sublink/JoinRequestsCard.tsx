import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Linking, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { ArrowUpRight } from 'lucide-react-native';
import { BRAND_COLORS } from '../../lib/brand';
import { askerLine, askStatusLabel, needLine, leagueLine, type JoinAsk, type TeamOpening } from '../../lib/teamOpenings';
import { decideJoinAsk, fetchNeedPlayers } from '../../services/sublinkApi';
import { useAuthStore } from '../../stores/useAuthStore';
import { useTeamOpeningsStore } from '../../stores/useTeamOpeningsStore';
import { useThemedStyles, type ThemeColors } from '../../theme/ThemeContext';

async function token(): Promise<string | null> {
  try {
    return await useAuthStore.getState().accessToken();
  } catch {
    return null;
  }
}

/**
 * The captain's Need Players card in Manage: the posted request (edited on sublink.team, where the
 * league can be picked or typed in) and the players who asked to join, with Approve / Decline.
 */
export const JoinRequestsCard: React.FC<{
  teamId: string;
  sport: string;
  onChanged: () => Promise<void>;
  onToast: (text: string) => void;
}> = ({ teamId, sport, onChanged, onToast }) => {
  const styles = useThemedStyles(makeStyles);
  const [opening, setOpening] = useState<TeamOpening | null>(null);
  const [asks, setAsks] = useState<JoinAsk[] | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const out = await fetchNeedPlayers(teamId, await token());
      setOpening(out.opening);
      setAsks(out.requests);
    } catch {
      setAsks([]);
    }
  }, [teamId]);

  useEffect(() => {
    void load();
  }, [load]);

  const decide = async (a: JoinAsk, approve: boolean) => {
    setBusy(a.id);
    try {
      const status = await decideJoinAsk(teamId, a.id, approve, await token());
      onToast(
        status === 'joined'
          ? `${a.name} is on the roster`
          : status === 'approved'
            ? `Approved. ${a.name} finishes the waiver to join.`
            : `Declined ${a.name}`,
      );
      await Promise.all([load(), onChanged(), useTeamOpeningsStore.getState().load()]);
    } catch (e) {
      onToast(e instanceof Error ? e.message : 'Try again.');
    } finally {
      setBusy(null);
    }
  };

  const edit = () => void Linking.openURL(`https://sublink.team/team?id=${encodeURIComponent(teamId)}`).catch(() => undefined);
  if (asks === null) return null;
  const shown = asks.filter((a) => a.status !== 'withdrawn' && a.status !== 'closed');

  return (
    <View style={styles.card} testID="join-requests">
      {opening ? <Text style={styles.title}>Need players for the season</Text> : null}
      {opening ? (
        <>
          <Text style={styles.need}>{needLine(opening)}</Text>
          {leagueLine(opening) || opening.placeName ? (
            <Text style={styles.small}>{[leagueLine(opening), opening.placeName].filter(Boolean).join(' · ')}</Text>
          ) : null}
          <TouchableOpacity onPress={edit} accessibilityRole="link" hitSlop={6}>
            <Text style={styles.link}>Edit or close on sublink.team</Text>
          </TouchableOpacity>
        </>
      ) : (
        // Nothing posted: the ask, with the button to post it on sublink.team (league picked or typed).
        <View style={styles.askRow}>
          <View style={styles.askText}>
            <Text style={styles.title}>Need players for the season?</Text>
            <Text style={styles.small}>Post a public roster opening on the map and feed.</Text>
          </View>
          <TouchableOpacity style={styles.postBtn} onPress={edit} accessibilityRole="link" testID="post-listing">
            <Text style={styles.postText}>Post listing</Text>
            <ArrowUpRight size={15} color={BRAND_COLORS.navy} strokeWidth={2.6} />
          </TouchableOpacity>
        </View>
      )}

      {shown.length ? <Text style={styles.sub}>Asked to join</Text> : null}
      {shown.map((a) => {
        const label = askStatusLabel(a.status);
        return (
          <View key={a.id} style={styles.ask} testID={`join-ask-${a.id}`}>
            <Text style={styles.name}>
              {a.name}
              {a.handle ? <Text style={styles.small}>{`  @${a.handle}`}</Text> : null}
            </Text>
            <Text style={styles.small}>{askerLine(a, sport)}</Text>
            {a.flags ? <Text style={styles.flag}>{`Flagged by ${a.flags} ${a.flags === 1 ? 'captain' : 'captains'}`}</Text> : null}
            {a.note ? <Text style={styles.note}>{`“${a.note}”`}</Text> : null}
            {a.status === 'pending' ? (
              <View style={styles.row}>
                <TouchableOpacity style={styles.yes} onPress={() => void decide(a, true)} disabled={!!busy} accessibilityRole="button">
                  {busy === a.id ? <ActivityIndicator color={BRAND_COLORS.navy} /> : <Text style={styles.yesText}>Approve</Text>}
                </TouchableOpacity>
                <TouchableOpacity style={styles.no} onPress={() => void decide(a, false)} disabled={!!busy} accessibilityRole="button">
                  <Text style={styles.noText}>Decline</Text>
                </TouchableOpacity>
              </View>
            ) : label ? (
              <Text style={styles.status}>{label}</Text>
            ) : null}
          </View>
        );
      })}
    </View>
  );
};

const makeStyles = (c: ThemeColors) =>
  StyleSheet.create({
    // Lime-tinted, like the other "do this next" cards.
    card: { marginTop: 16, borderRadius: 16, borderWidth: 1, borderColor: 'rgba(164,251,20,0.45)', backgroundColor: 'rgba(164,251,20,0.10)', padding: 14 },
    askRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
    askText: { flex: 1, minWidth: 0 },
    postBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      height: 36,
      paddingHorizontal: 14,
      borderRadius: 18,
      backgroundColor: BRAND_COLORS.lime,
    },
    postText: { color: BRAND_COLORS.navy, fontSize: 14, fontWeight: '900' },
    title: { color: c.text, fontSize: 16, fontWeight: '900' },
    need: { color: c.accent, fontSize: 14.5, fontWeight: '900', marginTop: 6 },
    small: { color: c.textSecondary, fontSize: 13.5, marginTop: 3, fontWeight: '400' },
    link: { color: c.accent, fontSize: 14, fontWeight: '800', marginTop: 8 },
    sub: { color: c.textMuted, fontSize: 12, fontWeight: '900', letterSpacing: 0.8, textTransform: 'uppercase', marginTop: 14 },
    ask: { marginTop: 10, paddingTop: 10, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: c.border },
    name: { color: c.text, fontSize: 15, fontWeight: '800' },
    flag: { color: c.danger, fontSize: 13, fontWeight: '700', marginTop: 3 },
    note: { color: c.textBody, fontSize: 13.5, fontStyle: 'italic', marginTop: 4 },
    row: { flexDirection: 'row', gap: 10, marginTop: 10 },
    yes: { flex: 1, height: 40, borderRadius: 20, backgroundColor: BRAND_COLORS.lime, alignItems: 'center', justifyContent: 'center' },
    yesText: { color: BRAND_COLORS.navy, fontSize: 14.5, fontWeight: '900' },
    no: { flex: 1, height: 40, borderRadius: 20, borderWidth: 1, borderColor: c.borderStrong, alignItems: 'center', justifyContent: 'center' },
    noText: { color: c.text, fontSize: 14.5, fontWeight: '800' },
    status: { color: c.textSecondary, fontSize: 13.5, fontWeight: '700', marginTop: 6 },
  });
