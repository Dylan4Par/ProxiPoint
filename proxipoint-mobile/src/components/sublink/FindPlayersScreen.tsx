import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Image,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Check, ChevronDown, ChevronLeft, ChevronUp, Flag, Star, X } from 'lucide-react-native';
import { BRAND_COLORS } from '../../lib/brand';
import {
  FLAG_REASONS,
  HOLD_CHOICES,
  LEVEL_LABEL,
  availabilityLine,
  badgeFor,
  dayChip,
  distanceLine,
  factsLine,
  flagLabel,
  nightDay,
  positionLabel,
  positionsLine,
  type FindPlayersResult,
  type FoundFlag,
  type FoundPlayer,
} from '../../lib/findPlayers';
import { gameWhen, type MyTeam, type TeamGame } from '../../lib/teamRsvp';
import { useUnits } from '../../lib/units';
import {
  cancelInvite,
  changeRegular,
  clearFlag,
  findPlayers,
  flagPlayer,
  invitePlayer,
  type FindPlayersQuery,
} from '../../services/sublinkApi';
import { useAuthStore } from '../../stores/useAuthStore';
import { useThemedStyles, type ThemeColors } from '../../theme/ThemeContext';

async function token(): Promise<string | null> {
  try {
    return await useAuthStore.getState().accessToken();
  } catch {
    return null;
  }
}

const MILE = 1609.344;
/** "Within" choices in miles; null = each player's own travel distance. */
const WITHIN_MILES: Array<number | null> = [null, 5, 10, 15, 25];
const DAYS = [0, 1, 2, 3, 4, 5, 6];

type Menu = 'day' | 'within' | 'level' | 'position' | null;

/**
 * Find Players (captains): Available Subs or Full-Season Free Agents for the team's sport, with
 * day, distance, level, position and "no no-shows or flags" filters. Each card has Invite to game
 * and Add to Regulars; flags (captains only) show on the card and can be added for players who
 * played for or with the team. Facts only, never a score.
 */
export const FindPlayersScreen: React.FC<{
  team: MyTeam;
  games: TeamGame[];
  onClose: () => void;
  onToast: (text: string) => void;
}> = ({ team, games, onClose, onToast }) => {
  const styles = useThemedStyles(makeStyles);
  const insets = useSafeAreaInsets();
  const units = useUnits();
  const [query, setQuery] = useState<FindPlayersQuery>(() => ({
    list: 'subs',
    day: nightDay(team.night),
    withinM: null,
    level: null,
    position: null,
    clean: false,
  }));
  const [result, setResult] = useState<FindPlayersResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [menu, setMenu] = useState<Menu>(null);
  // The filter pills stay tappable while a menu is open: another pill switches to its menu, the
  // same pill closes it.
  const toggleMenu = (m: Exclude<Menu, null>) => setMenu((cur) => (cur === m ? null : m));
  const [inviting, setInviting] = useState<FoundPlayer | null>(null);
  const [flagging, setFlagging] = useState<FoundPlayer | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const upcoming = games
    .filter((g) => g.teamId === team.id && !g.cancelled && Date.parse(g.startsAt) > Date.now() + 30 * 60_000)
    .sort((a, b) => a.startsAt.localeCompare(b.startsAt));

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setResult(await findPlayers(team.id, query, await token()));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Try again.');
    } finally {
      setLoading(false);
    }
  }, [team.id, query]);
  useEffect(() => {
    void load();
  }, [load]);

  const set = (patch: Partial<FindPlayersQuery>) => setQuery((q) => ({ ...q, ...patch }));
  const act = async (key: string, run: () => Promise<void>, done: string) => {
    setBusy(key);
    try {
      await run();
      onToast(done);
      await load();
    } catch (e) {
      onToast(e instanceof Error ? e.message : 'Try again.');
    } finally {
      setBusy(null);
    }
  };

  const positions = result?.positions ?? [];
  const withinLabel = query.withinM ? `Within ${Math.round(query.withinM / MILE)} mi` : 'Their travel distance';
  const players = result?.players ?? [];
  const where = [team.sportName, team.division, result?.team.place ?? team.location].filter(Boolean).join(' · ');
  const countLine =
    query.list === 'agents'
      ? `${players.length} ${players.length === 1 ? 'player' : 'players'} looking for a ${team.sportName.toLowerCase()} team`
      : `${players.length} ${players.length === 1 ? 'player' : 'players'} matching${query.day != null ? ` your ${dayChip(query.day).replace(' Nights', '')} night` : ''}`;

  const header = (
    <View>
      <View style={styles.tabs} accessibilityRole="tablist">
        {(['subs', 'agents'] as const).map((l) => {
          const on = query.list === l;
          return (
            <TouchableOpacity
              key={l}
              style={[styles.tab, on && styles.tabOn]}
              onPress={() => set({ list: l })}
              accessibilityRole="tab"
              accessibilityState={{ selected: on }}
              testID={`find-${l}`}
            >
              <Text style={[styles.tabText, on && styles.tabTextOn]}>{l === 'subs' ? 'Available Subs' : 'Full-Season Free Agents'}</Text>
            </TouchableOpacity>
          );
        })}
      </View>
      <View style={styles.chips}>
        <Chip label={dayChip(query.day)} on={query.day != null} open={menu === 'day'} onPress={() => toggleMenu('day')} />
        <Chip label={withinLabel} on={!!query.withinM} open={menu === 'within'} onPress={() => toggleMenu('within')} />
        <Chip label={query.level ? LEVEL_LABEL[query.level] : 'Any level'} on={!!query.level} open={menu === 'level'} onPress={() => toggleMenu('level')} />
        {positions.length ? (
          <Chip
            label={query.position ? positionLabel(team.sport, query.position) : 'Any position'}
            on={!!query.position}
            open={menu === 'position'} onPress={() => toggleMenu('position')}
          />
        ) : null}
        <Chip label="0 no-shows or flags" on={query.clean} toggle onPress={() => set({ clean: !query.clean })} />
      </View>
      <Text style={styles.count}>{loading ? 'Looking…' : countLine}</Text>
      {error ? <Text style={styles.error}>{error}</Text> : null}
    </View>
  );

  return (
    // Android's back button closes an open filter menu first, then the screen.
    <Modal visible animationType="slide" onRequestClose={() => (menu ? setMenu(null) : onClose())} statusBarTranslucent>
      <View style={[styles.screen, { paddingTop: insets.top + 6 }]} testID="find-players">
        <View style={styles.bar}>
          <TouchableOpacity onPress={onClose} accessibilityRole="button" accessibilityLabel="Back" hitSlop={10} style={styles.back}>
            <ChevronLeft size={26} color={styles.ink.color} />
          </TouchableOpacity>
        </View>
        <Text style={styles.title} accessibilityRole="header">
          Find Players
        </Text>
        <View style={styles.forPill}>
          <Text style={styles.forText} numberOfLines={1}>
            {`For ${team.name} · ${where}`}
          </Text>
        </View>

        <FlatList
          data={players}
          keyExtractor={(p) => p.userId}
          ListHeaderComponent={header}
          contentContainerStyle={[styles.list, { paddingBottom: insets.bottom + 56 }]}
          ItemSeparatorComponent={() => <View style={{ height: 12 }} />}
          refreshing={loading && players.length > 0}
          onRefresh={() => void load()}
          ListEmptyComponent={
            loading ? (
              <ActivityIndicator style={styles.loading} />
            ) : (
              <Text style={styles.empty}>
                {query.list === 'agents'
                  ? 'Nobody looking for a team matches yet. Players turn on "Looking for a team" in their profile.'
                  : 'Nobody matches these filters. Try any day, a wider distance or any level.'}
              </Text>
            )
          }
          renderItem={({ item }) => (
            <PlayerCard
              p={item}
              team={team}
              focusDay={query.day}
              units={units}
              busy={busy}
              games={upcoming}
              onInvite={() => {
                if (!upcoming.length) {
                  onToast('Add a game first (Season schedule), then invite players to it.');
                  return;
                }
                setInviting(item);
              }}
              onUninvite={() =>
                item.invite &&
                void act(`inv-${item.userId}`, async () => cancelInvite(team.id, item.invite!.gameId, item.userId, await token()), 'Invite taken back')
              }
              onRegular={() =>
                void act(
                  `reg-${item.userId}`,
                  async () => {
                    await changeRegular(team.id, item.userId, !item.regular, await token());
                  },
                  item.regular ? `${item.name} removed from regulars` : `${item.name} is a regular`,
                )
              }
              onFlag={() => setFlagging(item)}
              onClearFlag={(f) => void act(`flag-${f.id}`, async () => clearFlag(team.id, f.id, await token()), 'Flag cleared')}
            />
          )}
        />
        <View style={[styles.footer, { paddingBottom: insets.bottom + 10 }]} pointerEvents="none">
          <Text style={styles.footerText}>Need more than one? Tap Invite on each player.</Text>
        </View>
      </View>

      {menu ? (
        <ChoiceSheet
          title={menu === 'day' ? 'Day' : menu === 'within' ? 'Distance' : menu === 'level' ? 'Level' : 'Position'}
          onClose={() => setMenu(null)}
          choices={
            menu === 'day'
              ? [{ key: 'any', label: 'Any day', on: query.day == null, pick: () => set({ day: null }) }].concat(
                  DAYS.map((d) => ({ key: String(d), label: dayChip(d), on: query.day === d, pick: () => set({ day: d }) })),
                )
              : menu === 'within'
                ? WITHIN_MILES.map((mi) => ({
                    key: String(mi),
                    label: mi == null ? 'Their own travel distance' : `Within ${mi} mi`,
                    on: mi == null ? !query.withinM : Math.round((query.withinM ?? 0) / MILE) === mi,
                    pick: () => set({ withinM: mi == null ? null : mi * MILE }),
                  }))
                : menu === 'level'
                  ? [{ key: 'any', label: 'Any level', on: !query.level, pick: () => set({ level: null }) }].concat(
                      (['rec', 'intermediate', 'comp'] as const).map((l) => ({
                        key: l,
                        label: LEVEL_LABEL[l],
                        on: query.level === l,
                        pick: () => set({ level: l }),
                      })),
                    )
                  : [{ key: 'any', label: 'Any position', on: !query.position, pick: () => set({ position: null }) }].concat(
                      positions.map((pos) => ({
                        key: pos,
                        label: positionLabel(team.sport, pos),
                        on: query.position === pos,
                        pick: () => set({ position: pos }),
                      })),
                    )
          }
        />
      ) : null}

      {inviting ? (
        <InviteSheet
          player={inviting}
          games={upcoming}
          focusDay={query.day}
          onClose={() => setInviting(null)}
          onSend={(gameId, hours) => {
            const p = inviting;
            setInviting(null);
            void act(`inv-${p.userId}`, async () => {
              await invitePlayer(team.id, gameId, p.userId, hours, await token());
            }, `Invite sent to ${p.name}`);
          }}
        />
      ) : null}

      {flagging ? (
        <FlagSheet
          player={flagging}
          onClose={() => setFlagging(null)}
          onSend={(reason, note) => {
            const p = flagging;
            setFlagging(null);
            void act(`flag-${p.userId}`, async () => flagPlayer(team.id, p.userId, reason, note, await token()), 'Flag saved. Only captains see it.');
          }}
        />
      ) : null}
    </Modal>
  );
};

const Chip: React.FC<{ label: string; on: boolean; onPress: () => void; toggle?: boolean; open?: boolean }> = ({
  label,
  on,
  onPress,
  toggle,
  open,
}) => {
  const styles = useThemedStyles(makeStyles);
  return (
    <TouchableOpacity
      style={[styles.chip, on && styles.chipOn, open && styles.chipOpen]}
      onPress={onPress}
      accessibilityRole={toggle ? 'switch' : 'button'}
      accessibilityState={toggle ? { checked: on } : { expanded: !!open }}
    >
      <Text style={[styles.chipText, on && styles.chipTextOn]} numberOfLines={1}>
        {label}
      </Text>
      {toggle ? on ? <Check size={15} color={styles.chipTextOn.color} strokeWidth={3} /> : null : open ? (
        <ChevronUp size={15} color={on ? styles.chipTextOn.color : styles.chipText.color} />
      ) : (
        <ChevronDown size={15} color={on ? styles.chipTextOn.color : styles.chipText.color} />
      )}
    </TouchableOpacity>
  );
};

const PlayerCard: React.FC<{
  p: FoundPlayer;
  team: MyTeam;
  focusDay: number | null;
  units: 'imperial' | 'metric';
  busy: string | null;
  games: TeamGame[];
  onInvite: () => void;
  onUninvite: () => void;
  onRegular: () => void;
  onFlag: () => void;
  onClearFlag: (f: FoundFlag) => void;
}> = ({ p, team, focusDay, units, busy, games, onInvite, onUninvite, onRegular, onFlag, onClearFlag }) => {
  const styles = useThemedStyles(makeStyles);
  const badge = badgeFor(p, team.name);
  const meta = [`@${p.handle || 'player'}`, p.positions.length ? positionsLine(team.sport, p.positions) : null, distanceLine(p.distanceM, units)]
    .filter(Boolean)
    .join(' · ');
  const playing = games.filter((g) => p.playing.includes(g.id));
  const canFlag = p.subbedHere > 0 || p.playing.length > 0 || p.regular;
  return (
    <View style={styles.card} testID={`found-${p.userId}`}>
      <View style={styles.cardTop}>
        {p.avatarUrl && /^https?:/.test(p.avatarUrl) ? (
          <Image source={{ uri: p.avatarUrl }} style={styles.avatar} />
        ) : (
          <View style={[styles.avatar, styles.avatarEmpty]}>
            <Text style={styles.initial}>{p.name.charAt(0).toUpperCase()}</Text>
          </View>
        )}
        <View style={styles.flex}>
          <View style={styles.nameRow}>
            <Text style={styles.name} numberOfLines={1}>
              {p.name}
            </Text>
            {badge ? (
              <View style={[styles.badge, p.regular && styles.badgeStrong]}>
                {p.regular ? <Star size={12} color={BRAND_COLORS.navy} fill={BRAND_COLORS.navy} /> : null}
                <Text style={[styles.badgeText, p.regular && styles.badgeTextStrong]} numberOfLines={1}>
                  {badge}
                </Text>
              </View>
            ) : null}
          </View>
          <Text style={styles.meta} numberOfLines={1}>
            {meta}
          </Text>
        </View>
      </View>
      <View style={styles.pills}>
        <Text style={styles.pill}>{`Skill: ${LEVEL_LABEL[p.level]}`}</Text>
        <Text style={styles.pill}>{`Available: ${availabilityLine(p.days, p.windows, focusDay)}`}</Text>
      </View>
      <View style={styles.factsRow}>
        <Check size={15} color={styles.good.color} strokeWidth={3} />
        <Text style={styles.facts}>{factsLine(p)}</Text>
      </View>
      {p.flags.map((f) => (
        <View key={f.id} style={styles.flagBox}>
          <Flag size={14} color={styles.flagText.color} />
          <Text style={[styles.flagText, styles.flex]}>
            {`${flagLabel(f.reason)} · ${f.team}${f.note ? `: ${f.note}` : ''}`}
          </Text>
          {f.mine ? (
            <TouchableOpacity onPress={() => onClearFlag(f)} disabled={busy === `flag-${f.id}`} accessibilityRole="button" hitSlop={8}>
              <Text style={styles.flagClear}>Clear</Text>
            </TouchableOpacity>
          ) : null}
        </View>
      ))}
      <View style={styles.actions}>
        {playing.length ? (
          <View style={[styles.primary, styles.primaryDone]}>
            <Text style={styles.primaryDoneText} numberOfLines={1}>{`Playing ${gameWhen(playing[0].startsAt)}`}</Text>
          </View>
        ) : p.invite ? (
          <TouchableOpacity style={[styles.primary, styles.primaryDone]} onPress={onUninvite} disabled={busy === `inv-${p.userId}`} accessibilityRole="button">
            <Text style={styles.primaryDoneText} numberOfLines={1}>{`Invited · ${gameWhen(p.invite.startsAt)} · Undo`}</Text>
          </TouchableOpacity>
        ) : (
          <TouchableOpacity style={styles.primary} onPress={onInvite} disabled={busy === `inv-${p.userId}`} accessibilityRole="button" testID={`invite-${p.userId}`}>
            {busy === `inv-${p.userId}` ? <ActivityIndicator color={BRAND_COLORS.navy} /> : <Text style={styles.primaryText}>Invite to game</Text>}
          </TouchableOpacity>
        )}
        <TouchableOpacity style={styles.secondary} onPress={onRegular} disabled={busy === `reg-${p.userId}`} accessibilityRole="button">
          <Star size={16} color={styles.accentInk.color} fill={p.regular ? styles.accentInk.color : 'transparent'} />
          <Text style={styles.secondaryText}>{p.regular ? 'Regular' : 'Add to Regulars'}</Text>
        </TouchableOpacity>
      </View>
      {canFlag ? (
        <TouchableOpacity onPress={onFlag} accessibilityRole="button" style={styles.flagLink} hitSlop={6}>
          <Text style={styles.flagLinkText}>Flag for other captains</Text>
        </TouchableOpacity>
      ) : null}
    </View>
  );
};

const BottomSheet: React.FC<{ title: string; onClose: () => void; children: React.ReactNode }> = ({ title, onClose, children }) => {
  const styles = useThemedStyles(makeStyles);
  const insets = useSafeAreaInsets();
  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.sheetWrap}>
        <Pressable style={styles.sheetBackdrop} onPress={onClose} accessibilityLabel="Close" />
        <View style={[styles.sheet, { paddingBottom: 16 + insets.bottom }]}>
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

const ChoiceSheet: React.FC<{
  title: string;
  onClose: () => void;
  choices: Array<{ key: string; label: string; on: boolean; pick: () => void }>;
}> = ({ title, onClose, choices }) => {
  const styles = useThemedStyles(makeStyles);
  const insets = useSafeAreaInsets();
  // A panel over the bottom of the screen, not a separate window, so the pills above it can
  // still be tapped (a Modal would catch every touch until it closed).
  return (
    <View style={[styles.sheet, styles.menuPanel, { paddingBottom: 16 + insets.bottom }]} testID="find-menu">
      <View style={styles.sheetHead}>
        <Text style={styles.sheetTitle} numberOfLines={1}>
          {title}
        </Text>
        <TouchableOpacity onPress={onClose} accessibilityRole="button" accessibilityLabel="Close" hitSlop={10}>
          <X size={22} color={styles.muted.color} />
        </TouchableOpacity>
      </View>
      <ScrollView style={{ maxHeight: 360 }}>
        {choices.map((ch) => (
          <TouchableOpacity
            key={ch.key}
            style={styles.choice}
            onPress={() => {
              ch.pick();
              onClose();
            }}
            accessibilityRole="radio"
            accessibilityState={{ selected: ch.on }}
          >
            <Text style={[styles.choiceText, ch.on && styles.choiceTextOn]}>{ch.label}</Text>
            {ch.on ? <Check size={18} color={styles.choiceTextOn.color} /> : null}
          </TouchableOpacity>
        ))}
      </ScrollView>
    </View>
  );
};

const InviteSheet: React.FC<{
  player: FoundPlayer;
  games: TeamGame[];
  focusDay: number | null;
  onClose: () => void;
  onSend: (gameId: string, hours: number) => void;
}> = ({ player, games, focusDay, onClose, onSend }) => {
  const styles = useThemedStyles(makeStyles);
  const first = games.find((g) => focusDay == null || new Date(g.startsAt).getDay() === focusDay) ?? games[0];
  const [gameId, setGameId] = useState(first?.id ?? '');
  const [hours, setHours] = useState(4);
  return (
    <BottomSheet title={`Invite ${player.name}`} onClose={onClose}>
      <Text style={styles.label}>WHICH GAME</Text>
      <ScrollView style={{ maxHeight: 220 }}>
        {games.slice(0, 8).map((g) => (
          <TouchableOpacity
            key={g.id}
            style={styles.choice}
            onPress={() => setGameId(g.id)}
            accessibilityRole="radio"
            accessibilityState={{ selected: g.id === gameId }}
          >
            <Text style={[styles.choiceText, g.id === gameId && styles.choiceTextOn]}>
              {`${gameWhen(g.startsAt)}${g.opponent ? ` vs ${g.opponent}` : ''}`}
            </Text>
            {g.id === gameId ? <Check size={18} color={styles.choiceTextOn.color} /> : null}
          </TouchableOpacity>
        ))}
      </ScrollView>
      <Text style={styles.label}>HOLD THE SPOT FOR</Text>
      <View style={styles.holdRow}>
        {HOLD_CHOICES.map((h) => (
          <TouchableOpacity
            key={h}
            style={[styles.chip, styles.holdChip, h === hours && styles.chipOn]}
            onPress={() => setHours(h)}
            accessibilityRole="radio"
            accessibilityState={{ selected: h === hours }}
          >
            <Text style={[styles.chipText, h === hours && styles.chipTextOn]}>{`${h} hr`}</Text>
          </TouchableOpacity>
        ))}
      </View>
      <Text style={styles.hint}>
        {`${player.name} gets a notification and has until then to take the spot (it ends 15 minutes before the game). If they pass or don't answer, the spot is let go.`}
      </Text>
      <TouchableOpacity style={[styles.primary, styles.send]} onPress={() => onSend(gameId, hours)} disabled={!gameId} accessibilityRole="button">
        <Text style={styles.primaryText}>Send invite</Text>
      </TouchableOpacity>
    </BottomSheet>
  );
};

const FlagSheet: React.FC<{
  player: FoundPlayer;
  onClose: () => void;
  onSend: (reason: FoundFlag['reason'], note: string) => void;
}> = ({ player, onClose, onSend }) => {
  const styles = useThemedStyles(makeStyles);
  const [reason, setReason] = useState<FoundFlag['reason']>('no_show');
  const [note, setNote] = useState('');
  const needNote = reason === 'other' && !note.trim();
  return (
    <BottomSheet title={`Flag ${player.name}`} onClose={onClose}>
      <Text style={styles.hint}>Only captains see flags, on Find Players. The player doesn't. Keep it to facts.</Text>
      {FLAG_REASONS.map((r) => (
        <TouchableOpacity
          key={r.id}
          style={styles.choice}
          onPress={() => setReason(r.id)}
          accessibilityRole="radio"
          accessibilityState={{ selected: r.id === reason }}
        >
          <View style={styles.flex}>
            <Text style={[styles.choiceText, r.id === reason && styles.choiceTextOn]}>{r.label}</Text>
            <Text style={styles.hintSmall}>{r.hint}</Text>
          </View>
          {r.id === reason ? <Check size={18} color={styles.choiceTextOn.color} /> : null}
        </TouchableOpacity>
      ))}
      <TextInput
        value={note}
        onChangeText={(t) => setNote(t.slice(0, 200))}
        placeholder={reason === 'other' ? 'What happened (required)' : 'A short note (optional)'}
        placeholderTextColor={styles.muted.color}
        style={styles.input}
        maxLength={200}
        multiline
      />
      <TouchableOpacity
        style={[styles.primary, styles.send, needNote && styles.disabled]}
        onPress={() => onSend(reason, note.trim())}
        disabled={needNote}
        accessibilityRole="button"
      >
        <Text style={styles.primaryText}>Save flag</Text>
      </TouchableOpacity>
    </BottomSheet>
  );
};

const makeStyles = (c: ThemeColors) =>
  StyleSheet.create({
    ink: { color: c.text },
    muted: { color: c.textMuted },
    good: { color: c.green },
    accentInk: { color: c.accent },
    flex: { flex: 1, minWidth: 0 },
    screen: { flex: 1, backgroundColor: c.base },
    bar: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 8, height: 40 },
    back: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
    title: { color: c.text, fontSize: 28, fontWeight: '900', paddingHorizontal: 16, marginTop: 4 },
    forPill: {
      alignSelf: 'flex-start',
      marginHorizontal: 16,
      marginTop: 8,
      paddingHorizontal: 12,
      paddingVertical: 5,
      borderRadius: 999,
      backgroundColor: c.accentTint,
      borderWidth: 1,
      borderColor: c.accentBorder,
      maxWidth: '92%',
    },
    forText: { color: c.textBody, fontSize: 13, fontWeight: '700' },
    list: { paddingHorizontal: 16 },
    tabs: { flexDirection: 'row', marginTop: 14, padding: 4, borderRadius: 999, backgroundColor: c.surface, borderWidth: 1, borderColor: c.border },
    tab: { flex: 1, height: 40, borderRadius: 999, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6 },
    tabOn: { backgroundColor: c.accentTint, borderWidth: 1.5, borderColor: c.accent },
    tabText: { color: c.textMuted, fontSize: 14, fontWeight: '800' },
    tabTextOn: { color: c.text },
    chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 },
    chip: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      height: 38,
      paddingHorizontal: 14,
      borderRadius: 999,
      borderWidth: 1,
      borderColor: c.borderStrong,
      backgroundColor: c.surface,
    },
    chipOn: { borderColor: c.accent, backgroundColor: c.accentTint },
    chipOpen: { borderWidth: 2, borderColor: c.accent },
    chipText: { color: c.textBody, fontSize: 14, fontWeight: '700' },
    chipTextOn: { color: c.text },
    count: { color: c.textMuted, fontSize: 13, marginTop: 12, marginBottom: 10 },
    error: { color: c.danger, fontSize: 14, marginBottom: 8 },
    loading: { marginTop: 30 },
    empty: { color: c.textMuted, fontSize: 15, textAlign: 'center', marginTop: 30, paddingHorizontal: 20, lineHeight: 21 },
    card: { borderRadius: 20, backgroundColor: c.surface, borderWidth: 1, borderColor: c.border, padding: 16 },
    cardTop: { flexDirection: 'row', alignItems: 'center', gap: 12 },
    avatar: { width: 52, height: 52, borderRadius: 26 },
    avatarEmpty: { backgroundColor: c.accentTint, alignItems: 'center', justifyContent: 'center' },
    initial: { color: c.accent, fontSize: 20, fontWeight: '900' },
    nameRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    name: { flexShrink: 1, color: c.text, fontSize: 19, fontWeight: '900' },
    badge: {
      flexShrink: 1,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      marginLeft: 'auto',
      paddingHorizontal: 9,
      paddingVertical: 4,
      borderRadius: 999,
      backgroundColor: c.surfaceDim,
      borderWidth: 1,
      borderColor: c.border,
    },
    badgeStrong: { backgroundColor: BRAND_COLORS.lime, borderColor: BRAND_COLORS.lime },
    badgeText: { color: c.textSecondary, fontSize: 11.5, fontWeight: '800' },
    badgeTextStrong: { color: BRAND_COLORS.navy },
    meta: { color: c.textSecondary, fontSize: 14, marginTop: 2 },
    pills: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 },
    pill: {
      color: c.textBody,
      fontSize: 13,
      paddingHorizontal: 10,
      paddingVertical: 5,
      borderRadius: 8,
      backgroundColor: c.surfaceDim,
      borderWidth: 1,
      borderColor: c.border,
      overflow: 'hidden',
    },
    factsRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 10 },
    facts: { color: c.textBody, fontSize: 14 },
    flagBox: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      marginTop: 10,
      padding: 10,
      borderRadius: 10,
      backgroundColor: c.amberTint,
      borderWidth: 1,
      borderColor: c.amberBorder,
    },
    flagText: { color: c.amber, fontSize: 13, fontWeight: '700' },
    flagClear: { color: c.accent, fontSize: 13, fontWeight: '800' },
    actions: { flexDirection: 'row', gap: 10, marginTop: 14 },
    primary: { flex: 1, height: 46, borderRadius: 23, backgroundColor: BRAND_COLORS.lime, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 10 },
    primaryText: { color: BRAND_COLORS.navy, fontSize: 15.5, fontWeight: '900' },
    primaryDone: { backgroundColor: c.accentTint, borderWidth: 1, borderColor: c.accent },
    primaryDoneText: { color: c.text, fontSize: 14, fontWeight: '800' },
    secondary: {
      flex: 1,
      height: 46,
      borderRadius: 23,
      borderWidth: 1.5,
      borderColor: c.borderStrong,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 7,
    },
    secondaryText: { color: c.text, fontSize: 15, fontWeight: '800' },
    flagLink: { alignSelf: 'flex-end', marginTop: 10 },
    flagLinkText: { color: c.textMuted, fontSize: 13, fontWeight: '700', textDecorationLine: 'underline' },
    footer: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingTop: 10, backgroundColor: c.nav, borderTopWidth: 1, borderTopColor: c.border },
    footerText: { color: c.textMuted, fontSize: 13, textAlign: 'center' },
    sheetWrap: { flex: 1, justifyContent: 'flex-end' },
    menuPanel: {
      position: 'absolute',
      left: 0,
      right: 0,
      bottom: 0,
      shadowColor: '#000',
      shadowOpacity: 0.18,
      shadowRadius: 16,
      shadowOffset: { width: 0, height: -4 },
      elevation: 16,
    },
    sheetBackdrop: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(0,0,0,0.45)' },
    sheet: { backgroundColor: c.sheet, borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingHorizontal: 18, paddingTop: 16 },
    sheetHead: { flexDirection: 'row', alignItems: 'center', marginBottom: 8 },
    sheetTitle: { flex: 1, color: c.text, fontSize: 19, fontWeight: '900' },
    choice: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      minHeight: 50,
      paddingVertical: 8,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: c.border,
    },
    choiceText: { color: c.textBody, fontSize: 16, fontWeight: '600' },
    choiceTextOn: { color: c.accent, fontWeight: '800' },
    label: { color: c.textMuted, fontSize: 12, fontWeight: '800', letterSpacing: 0.6, marginTop: 12, marginBottom: 4 },
    holdRow: { flexDirection: 'row', gap: 8 },
    holdChip: { flex: 1, justifyContent: 'center' },
    hint: { color: c.textMuted, fontSize: 13, lineHeight: 18, marginTop: 10 },
    hintSmall: { color: c.textMuted, fontSize: 12.5, marginTop: 2 },
    input: {
      minHeight: 60,
      marginTop: 12,
      padding: 12,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: c.borderStrong,
      color: c.text,
      fontSize: 15,
      textAlignVertical: 'top',
    },
    send: { flex: 0, marginTop: 16 },
    disabled: { opacity: 0.5 },
  });
