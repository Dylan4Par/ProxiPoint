import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Linking,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ArrowUpRight, CalendarPlus, ChevronRight, CirclePlus, Mail, MapPin, Minus, Plus, RefreshCw, Search, Settings, Share2, UserPlus, Users, X } from 'lucide-react-native';
import { FindPlayersScreen } from '../components/sublink/FindPlayersScreen';
import { TeamOpeningCard } from '../components/sublink/TeamOpeningCard';
import { useTeamOpeningsStore } from '../stores/useTeamOpeningsStore';
import { useSubRequestsStore } from '../stores/useSubRequestsStore';
import { openingShareText, openingShareUrl } from '../lib/sublinkOpenings';
import { OpeningCard } from '../components/sublink/OpeningCard';
import { JoinRequestsCard } from '../components/sublink/JoinRequestsCard';
import { useNavBarHeight } from '../components/discovery/BottomNavBar';
import { SportBall } from '../components/sublink/SportBall';
import { BRAND_COLORS } from '../lib/brand';
import {
  canAnswer,
  gameWhen,
  gameWhere,
  headcountFill,
  headcountLabel,
  isCaptainRole,
  isoDay,
  joinLink,
  nextGames,
  restLabel,
  shortagePrefill,
  shortLabel,
  showFillNudge,
  sortResponses,
  historyLine,
  regularLine,
  type History,
  type MyTeam,
  type Regular,
  type RsvpResponse,
  type TeamGame,
  type TeamsHome,
} from '../lib/teamRsvp';
import {
  addSeason,
  askForRsvps,
  changeRegular,
  fetchRegulars,
  fetchTeamRecords,
  gameWaitlist,
  fetchTeamsHome,
  postTeamSub,
  saveRsvp,
  searchPlaces,
  TeamsError,
  type PlaceResult,
} from '../services/sublinkApi';
import { useAuthStore } from '../stores/useAuthStore';
import { usePushTargetStore } from '../stores/usePushTargetStore';
import { liveOffer, offerClock } from '../lib/waitlist';
import { useThemedStyles, type ThemeColors } from '../theme/ThemeContext';

/** Teams and games are created on the team portal (it signs you in if needed). */
const PORTAL_URL = 'https://sublink.team/me';

async function token(): Promise<string | null> {
  try {
    return await useAuthStore.getState().accessToken();
  } catch {
    return null;
  }
}

/**
 * SubLink's Teams tab (Teams Phase 1, where Community used to be): this week's games with
 * In / Out / Maybe and a headcount, your teams, and for captains a Manage sheet with who's in,
 * "email for RSVPs", filling a shortage with a sub request, the season schedule and the join link.
 */
export const SubLinkTeamsScreen: React.FC = () => {
  const styles = useThemedStyles(makeStyles);
  const navHeight = useNavBarHeight();
  const [home, setHome] = useState<TeamsHome | null>(null);
  const [error, setError] = useState<{ message: string; signin: boolean } | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [openTeam, setOpenTeam] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setHome(await fetchTeamsHome(await token()));
      setError(null);
    } catch (e) {
      const te = e instanceof TeamsError ? e : new TeamsError(String(e));
      setError({ message: te.message, signin: te.code === 'signin' });
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 2600);
    return () => clearTimeout(t);
  }, [toast]);

  const refresh = useCallback(async () => {
    setRefreshing(true);
    await Promise.all([load(), useTeamOpeningsStore.getState().load(), useSubRequestsStore.getState().load()]);
    setRefreshing(false);
  }, [load]);

  // An answer shows at once; the counts come back from the server.
  const answer = useCallback(
    async (g: TeamGame, response: RsvpResponse | null) => {
      setHome((h) => (h ? { ...h, games: h.games.map((x) => (x.id === g.id ? { ...x, myRsvp: response } : x)) } : h));
      try {
        await saveRsvp(g.teamId, g.id, response, await token());
        await load();
      } catch (e) {
        await load();
        // Full (the captain limits In to players needed): offer the waitlist.
        if (e instanceof TeamsError && e.code === 'game_full') {
          Alert.alert('This game is full', e.message, [
            { text: 'Not now', style: 'cancel' },
            { text: 'Join the waitlist', onPress: () => void waitAction(g, 'join') },
          ]);
          return;
        }
        setToast(e instanceof Error ? e.message : 'Try again.');
      }
    },
    [load],
  );

  // A full game's waitlist: join, leave, pass an offer, or take it.
  const waitAction = useCallback(
    async (g: TeamGame, action: 'join' | 'leave' | 'pass' | 'accept') => {
      try {
        await gameWaitlist(g.teamId, g.id, action, await token());
        setToast(
          action === 'join' ? "You're on the waitlist" : action === 'leave' ? 'You left the waitlist' : action === 'pass' ? 'Passed to the next player' : "You're in",
        );
      } catch (e) {
        setToast(e instanceof Error ? e.message : 'Try again.');
      }
      await load();
    },
    [load],
  );

  // A tapped notification about a team game: open that team.
  const pushTarget = usePushTargetStore((st) => st.target);
  useEffect(() => {
    if (pushTarget?.kind !== 'team') return;
    usePushTargetStore.getState().clear();
    setOpenTeam(pushTarget.teamId);
    void load();
  }, [pushTarget, load]);

  // Teams looking for players (Need Players), around Discover's place. Discover and the map send
  // people here with a focus: one league's teams, or one request.
  const openings = useTeamOpeningsStore((st) => st.openings);
  const focus = useTeamOpeningsStore((st) => st.focus);
  const loadOpenings = useTeamOpeningsStore((st) => st.load);
  useEffect(() => {
    void loadOpenings();
  }, [loadOpenings]);
  const myTeamIds = useMemo(() => new Set((home?.teams ?? []).map((t) => t.id)), [home]);
  const shownOpenings = useMemo(() => {
    const others = openings.filter((o) => !myTeamIds.has(o.teamId));
    if (focus && 'leagueId' in focus) return others.filter((o) => o.leagueId === focus.leagueId);
    if (focus && 'openingId' in focus) {
      // The one tapped first, then the rest.
      return [...others.filter((o) => o.id === focus.openingId), ...others.filter((o) => o.id !== focus.openingId)];
    }
    return others;
  }, [openings, focus, myTeamIds]);
  const scrollRef = React.useRef<ScrollView>(null);
  const [openingsY, setOpeningsY] = useState<number | null>(null);
  useEffect(() => {
    if (focus && openingsY !== null) scrollRef.current?.scrollTo({ y: Math.max(0, openingsY - 8), animated: true });
  }, [focus, openingsY]);

  // A tapped notification about a team looking for players: show it here.
  useEffect(() => {
    if (pushTarget?.kind !== 'team_opening') return;
    usePushTargetStore.getState().clear();
    useTeamOpeningsStore.getState().setFocus({ openingId: pushTarget.openingId });
    void loadOpenings();
  }, [pushTarget, loadOpenings]);

  // Sub requests for me (from notifications): listed first. Opening this page counts them as seen.
  const subRequests = useSubRequestsStore((st) => st.requests);
  useEffect(() => {
    void useSubRequestsStore.getState().load();
  }, []);
  useEffect(() => {
    useSubRequestsStore.getState().markSeen();
  }, [subRequests]);
  const nowMs = Date.now();

  const teamsById = useMemo(() => new Map((home?.teams ?? []).map((t) => [t.id, t])), [home]);
  const thisWeek = useMemo(() => nextGames(home?.games ?? []), [home]);
  const team = openTeam ? teamsById.get(openTeam) ?? null : null;

  return (
    <View style={styles.screen} testID="sublink-teams">
      <View style={styles.bar}>
        <Text style={styles.barTitle}>Teams</Text>
        <TouchableOpacity style={styles.barButton} onPress={() => void refresh()} accessibilityRole="button" accessibilityLabel="Refresh">
          <RefreshCw size={20} color={styles.muted.color} />
        </TouchableOpacity>
      </View>

      <ScrollView
        ref={scrollRef}
        contentContainerStyle={[styles.content, { paddingBottom: navHeight + 24 }]}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void refresh()} />}
      >
        {!home && !error ? <ActivityIndicator style={styles.loading} color={BRAND_COLORS.lime} /> : null}

        {error ? (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>{error.signin ? 'Sign in to see your teams' : "Couldn't load your teams"}</Text>
            <Text style={styles.body}>
              {error.signin ? 'Sign in on the Profile tab, then come back here.' : error.message}
            </Text>
            {!error.signin ? <Button label="Try again" onPress={() => void refresh()} /> : null}
          </View>
        ) : null}

        {home && home.teams.length === 0 ? (
          <View style={styles.card}>
            <Users size={28} color={BRAND_COLORS.lime} />
            <Text style={[styles.cardTitle, styles.gapTop]}>No teams yet</Text>
            <Text style={styles.body}>
              Captains start a team on sublink.team and share its join link. Players join from the link, then RSVP to games here.
            </Text>
            <Button label="Start or join a team" onPress={() => void Linking.openURL(PORTAL_URL).catch(() => undefined)} />
          </View>
        ) : null}

        {subRequests.length > 0 ? (
          <View testID="sub-requests">
            <Text style={styles.section}>Sub requests for you</Text>
            {subRequests.map((o) => (
              <View key={o.id} style={styles.subRequest}>
                <OpeningCard
                  opening={o}
                  now={nowMs}
                  distance={null}
                  claiming={false}
                  // The join screen (waivers, take the spot) lives on Discover.
                  onAction={() => usePushTargetStore.getState().open({ kind: 'opening', id: o.id })}
                  onPress={() => usePushTargetStore.getState().open({ kind: 'opening', id: o.id })}
                  onShare={() => void Share.share({ message: openingShareText(o, nowMs), url: openingShareUrl(o.id), title: o.title })}
                />
              </View>
            ))}
          </View>
        ) : null}

        {home && thisWeek.length > 0 ? (
          <>
            <Text style={styles.section}>Next games</Text>
            {thisWeek.map((g) => {
              const t = teamsById.get(g.teamId);
              return (
                <WeeklyRsvpCard
                  key={g.id}
                  game={g}
                  team={t}
                  onAnswer={(r) => void answer(g, r)}
                  onWait={(a) => void waitAction(g, a)}
                  onManage={t && isCaptainRole(t.myRole) ? () => setOpenTeam(t.id) : undefined}
                />
              );
            })}
          </>
        ) : null}

        {home && home.teams.length > 0 ? (
          <>
            <Text style={styles.section}>My teams</Text>
            {home.teams.map((t) => (
              <TouchableOpacity
                key={t.id}
                style={[styles.card, styles.teamRow]}
                onPress={() => setOpenTeam(t.id)}
                accessibilityRole="button"
                accessibilityLabel={`${t.name}, ${t.sportName}`}
              >
                <SportBall sport={t.sport} size={34} cut={styles.cut.color} />
                <View style={styles.flex}>
                  <Text style={styles.teamName}>{t.name}</Text>
                  <Text style={styles.small}>
                    {[t.sportName, t.division, t.night].filter(Boolean).join(' · ')} · {t.memberCount}{' '}
                    {t.memberCount === 1 ? 'player' : 'players'}
                  </Text>
                </View>
                {isCaptainRole(t.myRole) ? <Text style={styles.roleBadge}>Captain</Text> : null}
                <ChevronRight size={18} color={styles.muted.color} />
              </TouchableOpacity>
            ))}
            <TouchableOpacity onPress={() => void Linking.openURL(PORTAL_URL).catch(() => undefined)} accessibilityRole="link">
              <Text style={styles.link}>Start another team on sublink.team</Text>
            </TouchableOpacity>
          </>
        ) : null}

        {shownOpenings.length > 0 || (focus && 'leagueId' in focus) ? (
          <View onLayout={(e) => setOpeningsY(e.nativeEvent.layout.y)} testID="teams-looking">
            <View style={styles.row}>
              <Text style={[styles.section, styles.flex]}>Teams looking for players</Text>
              {focus ? (
                <TouchableOpacity onPress={() => useTeamOpeningsStore.getState().setFocus(null)} accessibilityRole="button" hitSlop={8}>
                  <Text style={styles.link}>Show all</Text>
                </TouchableOpacity>
              ) : null}
            </View>
            {focus && 'leagueId' in focus ? <Text style={styles.small}>{focus.leagueName}</Text> : null}
            {shownOpenings.length === 0 ? (
              <Text style={styles.body}>No teams in this league are looking for players right now.</Text>
            ) : null}
            {shownOpenings.map((o) => (
              <View key={o.id} style={styles.gapTop}>
                <TeamOpeningCard opening={o} highlighted={!!focus && 'openingId' in focus && focus.openingId === o.id} onToast={setToast} />
              </View>
            ))}
          </View>
        ) : null}
      </ScrollView>

      {team ? (
        <TeamSheet
          team={team}
          games={(home?.games ?? []).filter((g) => g.teamId === team.id)}
          onClose={() => setOpenTeam(null)}
          onAnswer={(g, r) => void answer(g, r)}
          onWait={(g, a) => void waitAction(g, a)}
          onChanged={load}
          onToast={setToast}
        />
      ) : null}

      {toast ? (
        <View style={[styles.toast, { bottom: navHeight + 16 }]} pointerEvents="none" accessibilityLiveRegion="polite">
          <Text style={styles.toastText}>{toast}</Text>
        </View>
      ) : null}
    </View>
  );
};

// ---- This week's card -------------------------------------------------------------------------

/** One game: In / Out / Maybe, then the headcount bar. Captains see the shortage and Manage. */
const WeeklyRsvpCard: React.FC<{
  game: TeamGame;
  team?: MyTeam;
  onAnswer: (r: RsvpResponse | null) => void;
  onWait: (a: WaitAction) => void;
  onManage?: () => void;
}> = ({ game, team, onAnswer, onWait, onManage }) => {
  const styles = useThemedStyles(makeStyles);
  const r = game.rsvp;
  const fill = r ? headcountFill(r) : null;
  const short = r && onManage ? shortLabel(r) : null;
  return (
    <View style={styles.card} testID={`rsvp-card-${game.id}`}>
      <View style={styles.row}>
        {team ? <SportBall sport={team.sport} size={26} cut={styles.cut.color} /> : null}
        <Text style={[styles.teamName, styles.flex]} numberOfLines={1}>
          {team?.name ?? game.teamName}
        </Text>
        {onManage ? (
          <TouchableOpacity onPress={onManage} accessibilityRole="button" accessibilityLabel="Manage this team" hitSlop={8}>
            <Text style={styles.link}>Manage</Text>
          </TouchableOpacity>
        ) : null}
      </View>
      <Text style={styles.when}>{gameWhen(game.startsAt)}</Text>
      {gameWhere(game) ? <Text style={styles.small}>{gameWhere(game)}</Text> : null}
      {canAnswer(game) ? <GameAnswer game={game} onAnswer={onAnswer} onWait={onWait} /> : null}
      {r ? (
        <View style={styles.gapTop}>
          {fill !== null ? (
            <View style={styles.track} accessibilityLabel={headcountLabel(r)}>
              <View style={[styles.trackFill, { width: `${Math.round(fill * 100)}%` }, fill >= 1 && styles.trackFull]} />
            </View>
          ) : null}
          <Text style={styles.count}>
            <Text style={styles.countStrong}>{headcountLabel(r)}</Text>
            {restLabel(r) ? `  ·  ${restLabel(r)}` : ''}
          </Text>
          {short ? <Text style={styles.shortBadge}>{short}</Text> : null}
        </View>
      ) : null}
    </View>
  );
};

type WaitAction = 'join' | 'leave' | 'pass' | 'accept';

/** In / Out / Maybe, or on a full game the waitlist, or a place offered to me with its clock. */
const GameAnswer: React.FC<{ game: TeamGame; onAnswer: (r: RsvpResponse | null) => void; onWait: (a: WaitAction) => void }> = ({
  game,
  onAnswer,
  onWait,
}) => {
  const styles = useThemedStyles(makeStyles);
  const [now, setNow] = useState(Date.now());
  const offer = liveOffer(game.waitlist, now);
  useEffect(() => {
    if (!offer) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [offer]);
  if (offer) {
    return (
      <View style={styles.offerBox} accessibilityLiveRegion="polite">
        <Text style={styles.offerTitle}>A place opened up. It's yours for {offerClock(offer, now)}</Text>
        <View style={styles.toolRow}>
          <TouchableOpacity style={styles.inBtn} onPress={() => onWait('accept')} accessibilityRole="button">
            <Text style={styles.inBtnText}>I'm in</Text>
          </TouchableOpacity>
          <Tool Icon={X} label="Pass" onPress={() => onWait('pass')} />
        </View>
      </View>
    );
  }
  if (game.full && game.myRsvp !== 'in') {
    const pos = game.waitlist?.position ?? 0;
    return (
      <View style={styles.toolRow}>
        <Text style={styles.fullBadge}>Full</Text>
        {pos ? (
          <>
            <Text style={[styles.body, styles.flex]}>{pos === 1 ? "You're next on the waitlist." : `You're number ${pos} on the waitlist.`}</Text>
            <Tool Icon={X} label="Leave" onPress={() => onWait('leave')} />
          </>
        ) : (
          <Tool Icon={UserPlus} label="Join the waitlist" onPress={() => onWait('join')} />
        )}
      </View>
    );
  }
  return <RsvpButtons value={game.myRsvp} onChange={onAnswer} />;
};

const RsvpButtons: React.FC<{ value: RsvpResponse | null; onChange: (r: RsvpResponse | null) => void }> = ({ value, onChange }) => {
  const styles = useThemedStyles(makeStyles);
  const options: Array<[RsvpResponse, string]> = [
    ['in', 'In'],
    ['out', 'Out'],
    ['maybe', 'Maybe'],
  ];
  return (
    <View style={styles.seg} accessibilityRole="radiogroup" accessibilityLabel="Are you in?">
      {options.map(([id, label]) => {
        const on = value === id;
        return (
          <TouchableOpacity
            key={id}
            style={[styles.segBtn, on && (id === 'out' ? styles.segOut : styles.segOn)]}
            onPress={() => onChange(on ? null : id)}
            accessibilityRole="radio"
            accessibilityState={{ selected: on }}
            testID={`rsvp-${id}`}
          >
            <Text style={[styles.segText, on && styles.segTextOn]}>{label}</Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
};

// ---- A team: its games, and the captain's tools -----------------------------------------------

const TeamSheet: React.FC<{
  team: MyTeam;
  games: TeamGame[];
  onClose: () => void;
  onAnswer: (g: TeamGame, r: RsvpResponse | null) => void;
  onWait: (g: TeamGame, a: WaitAction) => void;
  onChanged: () => Promise<void>;
  onToast: (text: string) => void;
}> = ({ team, games, onClose, onAnswer, onWait, onChanged, onToast }) => {
  const styles = useThemedStyles(makeStyles);
  const cap = isCaptainRole(team.myRole);
  // Records (facts, never a score) and, for captains, regular subs.
  const [records, setRecords] = useState<Array<{ userId: string; name: string; role?: string; isMe: boolean; history?: History }>>([]);
  const [regs, setRegs] = useState<{ regulars: Regular[]; pastSubs: Regular[] } | null>(null);
  useEffect(() => {
    void (async () => {
      const tok = await token();
      setRecords(await fetchTeamRecords(team.id, tok).catch(() => []));
      if (cap) setRegs(await fetchRegulars(team.id, tok).catch(() => null));
    })();
  }, [team.id, cap]);
  const mine = records.find((m) => m.isMe)?.history;
  const regular = async (r: Regular, add: boolean) => {
    try {
      setRegs(await changeRegular(team.id, r.userId, add, await token()));
      onToast(add ? `${r.name} is a regular` : `${r.name} removed`);
    } catch (e) {
      onToast(e instanceof Error ? e.message : 'Try again.');
    }
  };
  const [fillFor, setFillFor] = useState<TeamGame | null>(null);
  const [season, setSeason] = useState(false);
  const [finding, setFinding] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const link = joinLink(team);
  const openTeamPage = () => void Linking.openURL(`https://sublink.team/team?id=${encodeURIComponent(team.id)}`).catch(() => undefined);
  const upcoming = games.filter((g) => !g.cancelled).sort((a, b) => a.startsAt.localeCompare(b.startsAt));

  const ask = async (g: TeamGame) => {
    setBusy(g.id);
    try {
      const sent = await askForRsvps(team.id, g.id, await token());
      onToast(`Emailed ${sent} ${sent === 1 ? 'player' : 'players'}`);
      await onChanged();
    } catch (e) {
      onToast(e instanceof Error ? e.message : 'Try again.');
    } finally {
      setBusy(null);
    }
  };

  return (
    <SheetFrame title={team.name} onClose={onClose}>
      <ScrollView style={styles.sheetScroll} contentContainerStyle={styles.sheetBody}>
        <Text style={styles.small}>
          {[team.sportName, team.division, team.night, team.location].filter(Boolean).join(' · ')}
          {team.playersNeeded ? ` · needs ${team.playersNeeded}${team.womenNeeded ? ` (${team.womenNeeded} women)` : ''}` : ''}
        </Text>

        {cap ? (
          // Two by two: find players, the full team page, the season, the join link.
          <View style={styles.toolGrid}>
            <GridTool Icon={Users} label="Find players" onPress={() => setFinding(true)} />
            <GridTool Icon={Settings} label="Manage team" external onPress={openTeamPage} />
            <GridTool Icon={CalendarPlus} label="Season schedule" onPress={() => setSeason(true)} />
            {link ? (
              <GridTool
                Icon={Share2}
                label="Share join link"
                onPress={() => void Share.share({ message: `Join ${team.name} on SubLink: ${link}` }).catch(() => undefined)}
              />
            ) : null}
          </View>
        ) : null}

        {cap ? <JoinRequestsCard teamId={team.id} sport={team.sport} onChanged={onChanged} onToast={onToast} /> : null}

        <Text style={styles.sheetSection}>Schedule & Games</Text>
        {upcoming.length === 0 ? (
          <Text style={styles.body}>{cap ? 'No upcoming games. Add your season with Season schedule.' : 'No upcoming games yet.'}</Text>
        ) : null}

        {upcoming.map((g) => {
          const r = g.rsvp;
          const short = r && cap ? shortLabel(r) : null;
          return (
            <View key={g.id} style={styles.gameBlock}>
              <Text style={styles.when}>{gameWhen(g.startsAt)}</Text>
              {gameWhere(g) ? <Text style={styles.small}>{gameWhere(g)}</Text> : null}
              {canAnswer(g) ? <GameAnswer game={g} onAnswer={(x) => onAnswer(g, x)} onWait={(a) => onWait(g, a)} /> : null}
              {r ? (
                <Text style={[styles.count, styles.gapTopSm]}>
                  <Text style={styles.countStrong}>{headcountLabel(r)}</Text>
                  {restLabel(r) ? `  ·  ${restLabel(r)}` : ''}
                  {cap && r.womenNeeded != null ? `  ·  ${r.womenIn ?? 0} of ${r.womenNeeded} women` : ''}
                </Text>
              ) : null}
              {short ? <Text style={styles.shortBadge}>{short}</Text> : null}
              {g.sub ? (
                <Text style={styles.small}>
                  Sub request: {g.sub.spotsFilled} of {g.sub.spotsTotal} filled{g.sub.status === 'open' ? ' (open)' : ''}
                </Text>
              ) : null}

              {cap && canAnswer(g) ? (
                <View style={styles.toolRow}>
                  {showFillNudge(g) ? (
                    <TouchableOpacity style={styles.fillBtn} onPress={() => setFillFor(g)} accessibilityRole="button" testID={`fill-${g.id}`}>
                      <UserPlus size={16} color="#FFFFFF" />
                      <Text style={styles.fillText}>
                        Fill {shortagePrefill(r).spots} {shortagePrefill(r).spots === 1 ? 'spot' : 'spots'}
                      </Text>
                    </TouchableOpacity>
                  ) : !g.sub || g.sub.status !== 'open' ? (
                    <Tool Icon={UserPlus} label="Need a sub" onPress={() => setFillFor(g)} />
                  ) : null}
                  {r && r.unanswered > 0 ? (
                    <Tool
                      Icon={Mail}
                      label={busy === g.id ? 'Sending…' : r.askedAt ? 'Ask again' : 'Email for RSVPs'}
                      onPress={() => void ask(g)}
                    />
                  ) : null}
                </View>
              ) : null}

              {cap && r?.responses?.length ? (
                <View style={styles.who}>
                  {sortResponses(r.responses).map((m) => (
                    <View key={m.userId} style={styles.whoRow}>
                      <View style={[styles.dot, m.response === 'in' ? styles.dotIn : m.response === 'maybe' ? styles.dotMaybe : m.response === 'out' ? styles.dotOut : null]} />
                      <Text style={[styles.body, styles.flex]} numberOfLines={1}>
                        {m.name}
                      </Text>
                      <Text style={styles.small}>{m.response === 'in' ? 'In' : m.response === 'out' ? 'Out' : m.response === 'maybe' ? 'Maybe' : 'No answer'}</Text>
                    </View>
                  ))}
                </View>
              ) : null}
            </View>
          );
        })}

        {mine ? (
          <View style={styles.sheetBlock}>
            <Text style={styles.sheetSectionTop}>Your record on this team</Text>
            <Text style={styles.body}>{historyLine(mine)}</Text>
            <Text style={styles.small}>Facts only, no score. Captains of this team see it.</Text>
          </View>
        ) : null}

        {cap && records.length ? (
          <View style={styles.sheetBlock}>
            <Text style={styles.sheetSectionTop}>Players' records</Text>
            {records.map((m) => (
              <View key={m.userId} style={styles.whoRow}>
                <Text style={[styles.body, styles.flex]} numberOfLines={1}>
                  {m.name}
                  {isCaptainRole(m.role) ? <Text style={styles.roleTag}>{m.role === 'co_captain' ? ' (Co-captain)' : ' (Captain)'}</Text> : null}
                </Text>
                <Text style={styles.small}>{historyLine(m.history)}</Text>
              </View>
            ))}
            <ExternalLink label="Mark attendance & no-shows on sublink.team" onPress={openTeamPage} />
          </View>
        ) : null}

        {cap && regs ? (
          <View style={styles.sheetBlock}>
            <Text style={styles.sheetSectionTop}>Regular subs</Text>
            <Text style={styles.small}>They see your sub requests first when you give them a head start, and get a notification.</Text>
            {regs.regulars.length === 0 ? (
              <Text style={[styles.body, styles.gapTopSm]}>No regulars yet. Tap Find players above to invite local subs.</Text>
            ) : null}
            {regs.regulars.map((r) => (
              <View key={r.userId} style={styles.whoRow}>
                <View style={styles.flex}>
                  <Text style={styles.body}>{r.name}</Text>
                  <Text style={styles.small}>{regularLine(r)}</Text>
                </View>
                <TouchableOpacity onPress={() => void regular(r, false)} accessibilityRole="button" hitSlop={8}>
                  <Text style={styles.link}>Remove</Text>
                </TouchableOpacity>
              </View>
            ))}
            {regs.pastSubs.length ? <Text style={[styles.small, styles.gapTopSm]}>Subbed for you before</Text> : null}
            {regs.pastSubs.map((r) => (
              <View key={r.userId} style={styles.whoRow}>
                <View style={styles.flex}>
                  <Text style={styles.body}>{r.name}</Text>
                  <Text style={styles.small}>{regularLine(r)}</Text>
                </View>
                <Tool Icon={Plus} label="Add" onPress={() => void regular(r, true)} />
              </View>
            ))}
            <TouchableOpacity style={styles.inviteBtn} onPress={() => setFinding(true)} accessibilityRole="button" testID="invite-regular">
              <CirclePlus size={16} color={styles.ink.color} />
              <Text style={styles.toolText}>Invite regular sub</Text>
            </TouchableOpacity>
          </View>
        ) : null}

        {/* Everything else lives on the team's page on sublink.team. */}
        <TouchableOpacity style={styles.portalCard} onPress={openTeamPage} accessibilityRole="link" testID="team-portal-card">
          <View style={styles.row}>
            <Text style={[styles.portalTitle, styles.flex]}>{cap ? 'Full team management at sublink.team' : 'Team page on sublink.team'}</Text>
            <ArrowUpRight size={18} color={styles.ink.color} strokeWidth={2.4} />
          </View>
          <Text style={styles.small}>
            {cap
              ? 'Manage roster, digital waivers, dues, attendance, no-shows, and check-in QR codes.'
              : 'The roster, waivers and check-in for this team.'}
          </Text>
        </TouchableOpacity>
      </ScrollView>

      {fillFor ? (
        <FillSheet
          team={team}
          game={fillFor}
          regulars={regs?.regulars.length ?? 0}
          onClose={() => setFillFor(null)}
          onDone={async () => {
            setFillFor(null);
            onToast('Sub request posted');
            await onChanged();
          }}
        />
      ) : null}
      {finding ? (
        <FindPlayersScreen
          team={team}
          games={games}
          onClose={() => {
            setFinding(false);
            void (async () => setRegs(await fetchRegulars(team.id, await token()).catch(() => regs)))();
          }}
          onToast={onToast}
        />
      ) : null}
      {season ? (
        <SeasonSheet
          team={team}
          onClose={() => setSeason(false)}
          onDone={async (added, skipped) => {
            setSeason(false);
            onToast(`${added} ${added === 1 ? 'game' : 'games'} added${skipped ? ` (${skipped} already there)` : ''}`);
            await onChanged();
          }}
        />
      ) : null}
    </SheetFrame>
  );
};

// ---- Fill a shortage --------------------------------------------------------------------------

/** "Need a sub" from the app, prefilled from the RSVPs. Where: the game's place, found by search. */
const FillSheet: React.FC<{ team: MyTeam; game: TeamGame; regulars: number; onClose: () => void; onDone: () => Promise<void> }> = ({
  team,
  game,
  regulars,
  onClose,
  onDone,
}) => {
  const [headStart, setHeadStart] = useState<'0' | '15' | '30' | '60'>(regulars ? '15' : '0');
  const styles = useThemedStyles(makeStyles);
  const pre = shortagePrefill(game.rsvp);
  const [spots, setSpots] = useState(pre.spots);
  const [gender, setGender] = useState<'any' | 'female' | 'male'>(pre.gender);
  const [level, setLevel] = useState<'rec' | 'intermediate' | 'comp'>('rec');
  const [note, setNote] = useState('');
  const [query, setQuery] = useState(game.location ?? team.location ?? '');
  const [results, setResults] = useState<PlaceResult[]>([]);
  const [place, setPlace] = useState<PlaceResult | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const q = query.trim();
    if (q.length < 3 || (place && place.name === q)) {
      setResults([]);
      return;
    }
    let live = true;
    const t = setTimeout(async () => {
      const found = await searchPlaces(q, await token()).catch(() => []);
      if (!live) return;
      setResults(found.slice(0, 5));
      // The game's own place usually comes first: pick it so the captain can just post.
      if (!place && found.length && q === (game.location ?? team.location ?? '')) setPlace(found[0]);
    }, 350);
    return () => {
      live = false;
      clearTimeout(t);
    };
  }, [query, place, game.location, team.location]);

  const post = async () => {
    if (!place) {
      setErr('Pick where the game is, so players nearby see it.');
      return;
    }
    setSaving(true);
    setErr(null);
    try {
      await postTeamSub(team.id, game.id, { spots, gender, level, note: note.trim(), place, headStartMin: +headStart }, await token());
      await onDone();
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Try again.');
      setSaving(false);
    }
  };

  return (
    <SheetFrame title="Need a sub" onClose={onClose}>
      <ScrollView style={styles.sheetScroll} contentContainerStyle={styles.sheetBody} keyboardShouldPersistTaps="handled">
        <Text style={styles.small}>
          {team.name} · {gameWhen(game.startsAt)}
        </Text>
        <Text style={[styles.label, styles.gapTop]}>How many subs</Text>
        <Stepper value={spots} min={1} max={10} onChange={setSpots} />
        <Text style={[styles.label, styles.gapTop]}>Who</Text>
        <Chips
          value={gender}
          options={[
            ['any', 'Anyone'],
            ['female', 'A woman'],
            ['male', 'A man'],
          ]}
          onChange={setGender}
        />
        <Text style={[styles.label, styles.gapTop]}>Level</Text>
        <Chips
          value={level}
          options={[
            ['rec', 'Rec'],
            ['intermediate', 'Intermediate'],
            ['comp', 'Competitive'],
          ]}
          onChange={setLevel}
        />
        <Text style={[styles.label, styles.gapTop]}>Where</Text>
        <View style={styles.inputRow}>
          <MapPin size={16} color={styles.muted.color} />
          <TextInput
            style={styles.inputFlex}
            value={query}
            onChangeText={(t) => {
              setQuery(t);
              setPlace(null);
            }}
            placeholder="Search a place"
            placeholderTextColor={styles.faint.color}
          />
        </View>
        {place ? <Text style={styles.picked}>✓ {place.name}{place.address ? ` · ${place.address}` : ''}</Text> : null}
        {!place
          ? results.map((p) => (
              <TouchableOpacity
                key={`${p.source}-${p.venueId ?? `${p.lat},${p.lng}`}`}
                style={styles.result}
                onPress={() => {
                  setPlace(p);
                  setQuery(p.name);
                }}
              >
                <Text style={styles.body}>{p.name}</Text>
                {p.address ? <Text style={styles.small}>{p.address}</Text> : null}
              </TouchableOpacity>
            ))
          : null}
        {regulars ? (
          <>
            <Text style={[styles.label, styles.gapTop]}>{`Head start for your ${regulars} ${regulars === 1 ? 'regular' : 'regulars'}`}</Text>
            <Chips
              value={headStart}
              options={[
                ['0', 'Off'],
                ['15', '15 min'],
                ['30', '30 min'],
                ['60', '60 min'],
              ]}
              onChange={setHeadStart}
            />
          </>
        ) : null}
        <Text style={[styles.label, styles.gapTop]}>
          Note <Text style={styles.small}>(optional, everyone sees it)</Text>
        </Text>
        <TextInput
          style={styles.input}
          value={note}
          onChangeText={setNote}
          maxLength={500}
          placeholder="Co-ed rec, need a setter"
          placeholderTextColor={styles.faint.color}
        />
        {err ? <Text style={styles.err}>{err}</Text> : null}
        <Button label={saving ? 'Posting…' : 'Post sub request'} onPress={() => void post()} disabled={saving} />
        <Text style={[styles.small, styles.gapTopSm]}>
          {headStart !== '0' && regulars
            ? `Your regulars get a notification and see it first. After ${headStart} minutes it shows on Discover and the map.`
            : "It shows on Discover and the map until it's filled."}
        </Text>
      </ScrollView>
    </SheetFrame>
  );
};

// ---- Season schedule --------------------------------------------------------------------------

/** A weekly game for N weeks. The first game's day is picked from the next two weeks. */
const SeasonSheet: React.FC<{ team: MyTeam; onClose: () => void; onDone: (added: number, skipped: number) => Promise<void> }> = ({
  team,
  onClose,
  onDone,
}) => {
  const styles = useThemedStyles(makeStyles);
  const days = useMemo(() => {
    const out: Date[] = [];
    const now = new Date();
    for (let i = 0; i < 14; i++) out.push(new Date(now.getFullYear(), now.getMonth(), now.getDate() + i));
    return out;
  }, []);
  const [day, setDay] = useState(isoDay(days[1]));
  const [minutes, setMinutes] = useState(19 * 60);
  const [weeks, setWeeks] = useState(8);
  const [where, setWhere] = useState('');
  const [err, setErr] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const hh = Math.floor(minutes / 60);
  const clock = `${hh % 12 === 0 ? 12 : hh % 12}:${String(minutes % 60).padStart(2, '0')} ${hh < 12 ? 'AM' : 'PM'}`;

  const save = async () => {
    setSaving(true);
    setErr(null);
    try {
      const time = `${String(hh).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
      const out = await addSeason(team.id, { firstDate: day, time, weeks, location: where.trim() }, await token());
      await onDone(out.added, out.skipped);
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Try again.');
      setSaving(false);
    }
  };

  return (
    <SheetFrame title="Season schedule" onClose={onClose}>
      <ScrollView style={styles.sheetScroll} contentContainerStyle={styles.sheetBody} keyboardShouldPersistTaps="handled">
        <Text style={styles.small}>Adds a game every week on the first game's weekday. Weeks that already have a game then are skipped.</Text>
        <Text style={[styles.label, styles.gapTop]}>First game</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.dayRow}>
          {days.map((d) => {
            const id = isoDay(d);
            const on = id === day;
            return (
              <TouchableOpacity key={id} style={[styles.day, on && styles.dayOn]} onPress={() => setDay(id)} accessibilityState={{ selected: on }}>
                <Text style={[styles.dayTop, on && styles.dayTextOn]}>{['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][d.getDay()]}</Text>
                <Text style={[styles.dayNum, on && styles.dayTextOn]}>{d.getDate()}</Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
        <Text style={[styles.label, styles.gapTop]}>Start time</Text>
        <View style={styles.row}>
          <RoundBtn Icon={Minus} label="Earlier" onPress={() => setMinutes((m) => Math.max(6 * 60, m - 15))} />
          <Text style={styles.stepValue}>{clock}</Text>
          <RoundBtn Icon={Plus} label="Later" onPress={() => setMinutes((m) => Math.min(23 * 60 + 45, m + 15))} />
        </View>
        <Text style={[styles.label, styles.gapTop]}>How many weeks</Text>
        <Stepper value={weeks} min={1} max={20} onChange={setWeeks} />
        <Text style={[styles.label, styles.gapTop]}>
          Where <Text style={styles.small}>(blank for {team.location ? team.location : "the team's usual place"})</Text>
        </Text>
        <TextInput
          style={styles.input}
          value={where}
          onChangeText={setWhere}
          maxLength={120}
          placeholder={team.location ?? 'Where'}
          placeholderTextColor={styles.faint.color}
        />
        {err ? <Text style={styles.err}>{err}</Text> : null}
        <Button label={saving ? 'Adding…' : `Add ${weeks} ${weeks === 1 ? 'game' : 'games'}`} onPress={() => void save()} disabled={saving} />
      </ScrollView>
    </SheetFrame>
  );
};

// ---- Small pieces -----------------------------------------------------------------------------

const SheetFrame: React.FC<{ title: string; onClose: () => void; children: React.ReactNode }> = ({ title, onClose, children }) => {
  const styles = useThemedStyles(makeStyles);
  const insets = useSafeAreaInsets();
  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.sheetWrap}>
        <Pressable style={styles.sheetBackdrop} onPress={onClose} accessibilityLabel="Close" />
        <View style={[styles.sheet, { paddingBottom: 12 + insets.bottom }]}>
          <View style={styles.grabber} />
          <View style={styles.sheetHead}>
            <Text style={styles.sheetTitle} numberOfLines={1}>
              {title}
            </Text>
            <TouchableOpacity onPress={onClose} accessibilityRole="button" accessibilityLabel="Close" hitSlop={10}>
              <X size={22} color={styles.muted.color} />
            </TouchableOpacity>
          </View>
          {children}
        </View>
      </View>
    </Modal>
  );
};

const Button: React.FC<{ label: string; onPress: () => void; disabled?: boolean }> = ({ label, onPress, disabled }) => {
  const styles = useThemedStyles(makeStyles);
  return (
    <TouchableOpacity style={[styles.button, disabled && styles.disabled]} onPress={onPress} disabled={disabled} accessibilityRole="button">
      <Text style={styles.buttonText}>{label}</Text>
    </TouchableOpacity>
  );
};

const Tool: React.FC<{ Icon: typeof Plus; label: string; onPress: () => void }> = ({ Icon, label, onPress }) => {
  const styles = useThemedStyles(makeStyles);
  return (
    <TouchableOpacity style={styles.tool} onPress={onPress} accessibilityRole="button">
      <Icon size={16} color={styles.ink.color} />
      <Text style={styles.toolText}>{label}</Text>
    </TouchableOpacity>
  );
};

/** One of the four captain tools at the top of the team sheet: outlined, half the width. */
const GridTool: React.FC<{ Icon: typeof Plus; label: string; onPress: () => void; external?: boolean }> = ({ Icon, label, onPress, external }) => {
  const styles = useThemedStyles(makeStyles);
  return (
    <TouchableOpacity style={styles.gridTool} onPress={onPress} accessibilityRole={external ? 'link' : 'button'}>
      <Icon size={17} color={styles.ink.color} />
      <Text style={styles.gridToolText} numberOfLines={1}>
        {label}
      </Text>
      {external ? <ArrowUpRight size={15} color={styles.ink.color} strokeWidth={2.4} /> : null}
    </TouchableOpacity>
  );
};

/** "Mark attendance … on sublink.team ↗" */
const ExternalLink: React.FC<{ label: string; onPress: () => void }> = ({ label, onPress }) => {
  const styles = useThemedStyles(makeStyles);
  return (
    <TouchableOpacity style={[styles.row, styles.gapTopSm]} onPress={onPress} accessibilityRole="link" hitSlop={6}>
      <Text style={styles.small}>{label}</Text>
      <ArrowUpRight size={14} color={styles.small.color} strokeWidth={2.4} />
    </TouchableOpacity>
  );
};

const RoundBtn: React.FC<{ Icon: typeof Plus; label: string; onPress: () => void }> = ({ Icon, label, onPress }) => {
  const styles = useThemedStyles(makeStyles);
  return (
    <TouchableOpacity style={styles.round} onPress={onPress} accessibilityRole="button" accessibilityLabel={label} hitSlop={6}>
      <Icon size={18} color={styles.ink.color} />
    </TouchableOpacity>
  );
};

const Stepper: React.FC<{ value: number; min: number; max: number; onChange: (n: number) => void }> = ({ value, min, max, onChange }) => {
  const styles = useThemedStyles(makeStyles);
  return (
    <View style={styles.row}>
      <RoundBtn Icon={Minus} label="Fewer" onPress={() => onChange(Math.max(min, value - 1))} />
      <Text style={styles.stepValue}>{value}</Text>
      <RoundBtn Icon={Plus} label="More" onPress={() => onChange(Math.min(max, value + 1))} />
    </View>
  );
};

function Chips<T extends string>({ value, options, onChange }: { value: T; options: Array<[T, string]>; onChange: (v: T) => void }) {
  const styles = useThemedStyles(makeStyles);
  return (
    <View style={styles.chips}>
      {options.map(([id, label]) => (
        <TouchableOpacity
          key={id}
          style={[styles.chip, value === id && styles.chipOn]}
          onPress={() => onChange(id)}
          accessibilityRole="radio"
          accessibilityState={{ selected: value === id }}
        >
          <Text style={[styles.chipText, value === id && styles.chipTextOn]}>{label}</Text>
        </TouchableOpacity>
      ))}
    </View>
  );
}

const makeStyles = (c: ThemeColors) =>
  StyleSheet.create({
    subRequest: { marginBottom: 12 },
    ink: { color: c.text },
    cut: { color: c.surface },
    muted: { color: c.textMuted },
    faint: { color: c.textFaint },
    flex: { flex: 1 },
    row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
    gapTop: { marginTop: 12 },
    gapTopSm: { marginTop: 6 },
    screen: { flex: 1, backgroundColor: c.base },
    bar: { flexDirection: 'row', alignItems: 'center', paddingLeft: 16, paddingRight: 10, paddingTop: 6, paddingBottom: 8 },
    barTitle: { flex: 1, color: c.text, fontSize: 22, fontWeight: '900' },
    barButton: { width: 38, height: 38, alignItems: 'center', justifyContent: 'center' },
    content: { paddingHorizontal: 16, gap: 12 },
    loading: { marginTop: 40 },
    section: { color: c.textMuted, fontSize: 13, fontWeight: '800', letterSpacing: 0.6, textTransform: 'uppercase', marginTop: 6 },
    card: { borderRadius: 20, backgroundColor: c.surface, borderWidth: 1, borderColor: c.border, padding: 16 },
    cardTitle: { color: c.text, fontSize: 18, fontWeight: '900' },
    body: { color: c.textBody, fontSize: 15, marginTop: 4 },
    small: { color: c.textMuted, fontSize: 13, marginTop: 2 },
    link: { color: c.accent, fontSize: 14, fontWeight: '800' },
    teamRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
    teamName: { color: c.text, fontSize: 16, fontWeight: '900' },
    roleBadge: {
      color: BRAND_COLORS.navy,
      backgroundColor: BRAND_COLORS.lime,
      fontSize: 11,
      fontWeight: '900',
      paddingHorizontal: 8,
      paddingVertical: 3,
      borderRadius: 999,
      overflow: 'hidden',
    },
    when: { color: c.text, fontSize: 15, fontWeight: '800', marginTop: 8 },
    seg: { flexDirection: 'row', marginTop: 12, borderRadius: 14, borderWidth: 1, borderColor: c.borderStrong, overflow: 'hidden' },
    segBtn: { flex: 1, paddingVertical: 11, alignItems: 'center', backgroundColor: c.surface },
    segOn: { backgroundColor: BRAND_COLORS.lime },
    segOut: { backgroundColor: c.borderStrong },
    segText: { color: c.text, fontSize: 15, fontWeight: '800' },
    segTextOn: { color: BRAND_COLORS.navy },
    track: { height: 8, borderRadius: 4, backgroundColor: c.border, overflow: 'hidden', marginBottom: 8 },
    trackFill: { height: 8, borderRadius: 4, backgroundColor: BRAND_COLORS.urgent },
    trackFull: { backgroundColor: '#65A30D' },
    count: { color: c.textMuted, fontSize: 13 },
    countStrong: { color: c.text, fontWeight: '800' },
    shortBadge: {
      alignSelf: 'flex-start',
      marginTop: 8,
      color: '#9A3412',
      backgroundColor: '#FFEDD5',
      borderColor: '#FDBA74',
      borderWidth: 1,
      fontSize: 12,
      fontWeight: '800',
      paddingHorizontal: 10,
      paddingVertical: 4,
      borderRadius: 999,
      overflow: 'hidden',
    },
    toolRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 },
    toolGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 10, marginTop: 14 },
    gridTool: {
      width: '48.5%',
      height: 44,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 7,
      borderRadius: 22,
      borderWidth: 1,
      borderColor: c.borderStrong,
      backgroundColor: c.surface,
      paddingHorizontal: 10,
    },
    gridToolText: { color: c.text, fontSize: 14, fontWeight: '800', flexShrink: 1 },
    sheetSection: { color: c.text, fontSize: 16, fontWeight: '900', marginTop: 18, marginBottom: 6 },
    sheetBlock: { borderTopWidth: 1, borderTopColor: c.border, paddingTop: 12, marginTop: 16 },
    sheetSectionTop: { color: c.text, fontSize: 16, fontWeight: '900', marginBottom: 6 },
    roleTag: { color: c.textSecondary, fontWeight: '600' },
    inviteBtn: {
      alignSelf: 'flex-start',
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      height: 38,
      paddingHorizontal: 14,
      marginTop: 12,
      borderRadius: 19,
      borderWidth: 1,
      borderColor: c.borderStrong,
    },
    portalCard: {
      marginTop: 20,
      padding: 14,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: c.border,
      borderLeftWidth: 4,
      borderLeftColor: BRAND_COLORS.lime,
      backgroundColor: c.surfaceDim,
    },
    portalTitle: { color: c.text, fontSize: 15.5, fontWeight: '900' },
    tool: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      paddingHorizontal: 12,
      paddingVertical: 8,
      borderRadius: 999,
      borderWidth: 1,
      borderColor: c.borderStrong,
    },
    toolText: { color: c.text, fontSize: 13, fontWeight: '800' },
    fillBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999, backgroundColor: BRAND_COLORS.urgent },
    fillText: { color: '#FFFFFF', fontSize: 13, fontWeight: '900' },
    gameBlock: { borderTopWidth: 1, borderTopColor: c.border, paddingTop: 6, marginTop: 14 },
    who: { marginTop: 10, gap: 6 },
    whoRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: c.borderStrong },
    dotIn: { backgroundColor: '#65A30D' },
    dotMaybe: { backgroundColor: '#F59E0B' },
    dotOut: { backgroundColor: '#94A3B8' },
    sheetWrap: { flex: 1, justifyContent: 'flex-end' },
    sheetBackdrop: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(1,21,48,0.55)' },
    sheet: { maxHeight: '88%', backgroundColor: c.base, borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingTop: 8 },
    grabber: { alignSelf: 'center', width: 40, height: 5, borderRadius: 3, backgroundColor: c.borderStrong, marginBottom: 6 },
    sheetHead: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 18, paddingVertical: 8 },
    sheetTitle: { flex: 1, color: c.text, fontSize: 20, fontWeight: '900' },
    sheetScroll: { flexGrow: 0 },
    sheetBody: { paddingHorizontal: 18, paddingBottom: 16 },
    label: { color: c.text, fontSize: 14, fontWeight: '800', marginBottom: 6 },
    input: {
      borderWidth: 1,
      borderColor: c.borderStrong,
      borderRadius: 12,
      paddingHorizontal: 14,
      paddingVertical: 10,
      color: c.text,
      fontSize: 15,
      backgroundColor: c.surface,
    },
    inputRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      borderWidth: 1,
      borderColor: c.borderStrong,
      borderRadius: 12,
      paddingHorizontal: 12,
      backgroundColor: c.surface,
    },
    inputFlex: { flex: 1, paddingVertical: 10, color: c.text, fontSize: 15 },
    picked: { color: '#3F8F12', fontSize: 13, fontWeight: '800', marginTop: 6 },
    result: { paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: c.border },
    err: { color: '#DC2626', fontSize: 14, marginTop: 12 },
    button: { marginTop: 16, backgroundColor: BRAND_COLORS.lime, borderRadius: 14, paddingVertical: 14, alignItems: 'center' },
    buttonText: { color: BRAND_COLORS.navy, fontSize: 16, fontWeight: '900' },
    disabled: { opacity: 0.6 },
    round: { width: 38, height: 38, borderRadius: 19, borderWidth: 1, borderColor: c.borderStrong, alignItems: 'center', justifyContent: 'center' },
    stepValue: { minWidth: 80, textAlign: 'center', color: c.text, fontSize: 18, fontWeight: '900' },
    chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
    chip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999, borderWidth: 1, borderColor: c.borderStrong },
    chipOn: { backgroundColor: BRAND_COLORS.lime, borderColor: BRAND_COLORS.lime },
    chipText: { color: c.text, fontSize: 14, fontWeight: '700' },
    chipTextOn: { color: BRAND_COLORS.navy },
    dayRow: { gap: 8 },
    day: { width: 52, paddingVertical: 8, borderRadius: 14, borderWidth: 1, borderColor: c.borderStrong, alignItems: 'center' },
    dayOn: { backgroundColor: BRAND_COLORS.lime, borderColor: BRAND_COLORS.lime },
    dayTop: { color: c.textMuted, fontSize: 12, fontWeight: '800' },
    dayNum: { color: c.text, fontSize: 18, fontWeight: '900' },
    dayTextOn: { color: BRAND_COLORS.navy },
    offerBox: { marginTop: 12, borderRadius: 14, borderWidth: 2, borderColor: BRAND_COLORS.lime, padding: 12 },
    offerTitle: { color: c.text, fontSize: 15, fontWeight: '800' },
    inBtn: { paddingHorizontal: 16, paddingVertical: 8, borderRadius: 999, backgroundColor: BRAND_COLORS.lime },
    inBtnText: { color: BRAND_COLORS.navy, fontSize: 14, fontWeight: '900' },
    fullBadge: {
      color: '#9A3412',
      backgroundColor: '#FFEDD5',
      fontSize: 12,
      fontWeight: '900',
      paddingHorizontal: 10,
      paddingVertical: 4,
      borderRadius: 999,
      overflow: 'hidden',
    },
    toast: { position: 'absolute', left: 24, right: 24, backgroundColor: BRAND_COLORS.navy, borderRadius: 14, paddingVertical: 12, paddingHorizontal: 16 },
    toastText: { color: '#FFFFFF', fontSize: 14, fontWeight: '700', textAlign: 'center' },
  });
