/**
 * Find Players (the server's findplayers.go): positions per sport, and the words on each player's
 * card. Pure, so it's tested without a phone.
 */

/** Positions a player can pick, per sport. The ids match the server's sportPositions. */
export const SPORT_POSITIONS: Record<string, Array<{ id: string; label: string }>> = {
  volleyball: [
    { id: 'setter', label: 'Setter' },
    { id: 'outside', label: 'Outside' },
    { id: 'middle', label: 'Middle' },
    { id: 'opposite', label: 'Opposite' },
    { id: 'libero', label: 'Libero' },
    { id: 'defensive-specialist', label: 'Defensive Specialist' },
  ],
  basketball: [
    { id: 'point-guard', label: 'Point Guard' },
    { id: 'shooting-guard', label: 'Shooting Guard' },
    { id: 'small-forward', label: 'Small Forward' },
    { id: 'power-forward', label: 'Power Forward' },
    { id: 'center', label: 'Center' },
  ],
  soccer: [
    { id: 'goalkeeper', label: 'Goalkeeper' },
    { id: 'defender', label: 'Defender' },
    { id: 'midfielder', label: 'Midfielder' },
    { id: 'forward', label: 'Forward' },
  ],
  softball: [
    { id: 'pitcher', label: 'Pitcher' },
    { id: 'catcher', label: 'Catcher' },
    { id: 'first-base', label: 'First Base' },
    { id: 'second-base', label: 'Second Base' },
    { id: 'shortstop', label: 'Shortstop' },
    { id: 'third-base', label: 'Third Base' },
    { id: 'outfield', label: 'Outfield' },
  ],
  kickball: [
    { id: 'pitcher', label: 'Pitcher' },
    { id: 'catcher', label: 'Catcher' },
    { id: 'infield', label: 'Infield' },
    { id: 'outfield', label: 'Outfield' },
  ],
  'flag-football': [
    { id: 'quarterback', label: 'Quarterback' },
    { id: 'receiver', label: 'Receiver' },
    { id: 'center', label: 'Center' },
    { id: 'rusher', label: 'Rusher' },
    { id: 'defensive-back', label: 'Defensive Back' },
  ],
  hockey: [
    { id: 'goalie', label: 'Goalie' },
    { id: 'defense', label: 'Defense' },
    { id: 'center', label: 'Center' },
    { id: 'wing', label: 'Wing' },
  ],
  ultimate: [
    { id: 'handler', label: 'Handler' },
    { id: 'cutter', label: 'Cutter' },
  ],
};
SPORT_POSITIONS['sand-volleyball'] = SPORT_POSITIONS.volleyball;

/** A player can pick up to 4 positions per sport. */
export const MAX_POSITIONS = 4;

export function positionLabel(sport: string, id: string): string {
  return SPORT_POSITIONS[sport]?.find((p) => p.id === id)?.label ?? id;
}

/** "Setter / Outside" */
export function positionsLine(sport: string, ids: string[]): string {
  return ids.map((id) => positionLabel(sport, id)).join(' / ');
}

/** Add or remove a position, keeping at most MAX_POSITIONS. */
export function togglePosition(current: string[], id: string): string[] {
  if (current.includes(id)) return current.filter((x) => x !== id);
  return current.length >= MAX_POSITIONS ? current : [...current, id];
}

export interface FoundWindow {
  days: 'weeknights' | 'weekends' | 'every_day';
  start: number;
  end: number;
}

export interface FoundFlag {
  id: string;
  reason: 'no_show' | 'level' | 'profile' | 'other';
  note: string | null;
  team: string;
  at: string;
  mine: boolean;
}

export interface FoundPlayer {
  userId: string;
  name: string;
  handle: string;
  avatarUrl: string | null;
  level: 'rec' | 'intermediate' | 'comp';
  positions: string[];
  distanceM: number | null;
  days: number[];
  windows: FoundWindow[];
  lookingForTeam: boolean;
  played: number;
  noShows: number;
  subbedHere: number;
  regular: boolean;
  activeToday: boolean;
  flags: FoundFlag[];
  invite: { gameId: string; startsAt: string; expiresAt: string } | null;
  playing: string[];
}

export interface FindPlayersResult {
  team: { id: string; name: string; sport: string; sportName: string; division: string | null; night: string | null; place: string | null };
  list: 'subs' | 'agents';
  players: FoundPlayer[];
  positions: string[];
}

export const LEVEL_LABEL: Record<FoundPlayer['level'], string> = { rec: 'Rec', intermediate: 'Intermediate', comp: 'Competitive' };

export const FLAG_REASONS: Array<{ id: FoundFlag['reason']; label: string; hint: string }> = [
  { id: 'no_show', label: 'No-show', hint: 'Said they’d come and didn’t' },
  { id: 'level', label: 'Level doesn’t match', hint: 'e.g. plays rec but picked intermediate' },
  { id: 'profile', label: 'Profile doesn’t match', hint: 'Positions or other details aren’t right' },
  { id: 'other', label: 'Something else', hint: 'Say what happened' },
];

export function flagLabel(reason: FoundFlag['reason']): string {
  return FLAG_REASONS.find((r) => r.id === reason)?.label ?? 'Flagged';
}

const DAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const DAY_NIGHTS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

/** The weekday number for a team's night ("Thursday" → 4), or null. */
export function nightDay(night: string | null | undefined): number | null {
  if (!night) return null;
  const i = DAY_NIGHTS.findIndex((d) => night.toLowerCase().startsWith(d.slice(0, 3).toLowerCase()));
  return i < 0 ? null : i;
}

/** "Thu Nights" chip label for a weekday. */
export function dayChip(day: number | null): string {
  return day == null ? 'Any day' : `${DAY_SHORT[day]} Nights`;
}

function clock(minute: number): string {
  const h = Math.floor(minute / 60) % 24;
  const m = minute % 60;
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}${m ? `:${String(m).padStart(2, '0')}` : ''}${h < 12 ? 'am' : 'pm'}`;
}

/** "Thu 6–10pm", "Weeknights", "Thu & Sun", "Any day". */
export function availabilityLine(days: number[], windows: FoundWindow[], focusDay: number | null): string {
  const set = [...new Set(days)].sort((a, b) => a - b);
  let dayWords: string;
  if (set.length === 7) dayWords = 'Any day';
  else if (set.join() === '1,2,3,4,5') dayWords = 'Weeknights';
  else if (set.join() === '0,6') dayWords = 'Weekends';
  else if (focusDay != null && set.includes(focusDay)) dayWords = DAY_SHORT[focusDay];
  else dayWords = set.map((d) => DAY_SHORT[d]).join(' & ');
  if (!set.length) return 'No days set';
  if (!windows.length) return dayWords;
  const w = windows[0];
  const extra = windows.length > 1 ? ` +${windows.length - 1}` : '';
  return `${dayWords} ${clock(w.start)}–${clock(w.end)}${extra}`;
}

/** "3.2 mi away" (or km). */
export function distanceLine(m: number | null, units: 'imperial' | 'metric'): string | null {
  if (m == null) return null;
  if (units === 'metric') return `${(m / 1000).toFixed(1)} km away`;
  const mi = m / 1609.344;
  return `${mi < 10 ? mi.toFixed(1) : Math.round(mi)} mi away`;
}

/** "8 games played · 0 no-shows". Facts only. */
export function factsLine(p: Pick<FoundPlayer, 'played' | 'noShows'>): string {
  return `${p.played} ${p.played === 1 ? 'game' : 'games'} played · ${p.noShows} ${p.noShows === 1 ? 'no-show' : 'no-shows'}`;
}

/** The badge in the card's corner, most useful first. */
export function badgeFor(p: FoundPlayer, teamName: string): string | null {
  if (p.regular) return 'Regular';
  if (p.subbedHere > 0) return `Subbed for ${teamName} before`;
  if (p.lookingForTeam) return 'Looking for a team';
  if (p.activeToday) return 'Active today';
  return null;
}

/** How long an invite holds the spot, in hours. */
export const HOLD_CHOICES = [1, 4, 12, 24];
