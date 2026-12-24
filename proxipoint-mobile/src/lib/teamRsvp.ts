/**
 * Teams tab (SubLink Teams Phase 1): the shapes GET /api/v1/sublink/me/home returns, and the small
 * rules the screen uses for RSVPs, headcounts and shortages. The server does the counting; this
 * only words it and decides what to show.
 */

export type RsvpResponse = 'in' | 'out' | 'maybe';

export interface RsvpMember {
  userId: string;
  name: string;
  response: RsvpResponse | null;
}

/** A game's RSVP counts. Captain-only fields are missing for players. */
export interface RsvpCount {
  in: number;
  out: number;
  maybe: number;
  unanswered: number;
  /** Subs who took the game's sub spots. */
  subsIn: number;
  needed: number | null;
  womenNeeded: number | null;
  womenIn?: number;
  shortPlayers?: number;
  shortWomen?: number;
  responses?: RsvpMember[];
  askedAt?: string;
}

export interface TeamGame {
  id: string;
  teamId: string;
  teamName?: string;
  startsAt: string;
  location: string | null;
  area: string | null;
  opponent: string | null;
  notes: string | null;
  cancelled: boolean;
  checkedIn: boolean;
  sub: { id: string; status: 'open' | 'filled'; spotsTotal: number; spotsFilled: number } | null;
  rsvp: RsvpCount | null;
  myRsvp: RsvpResponse | null;
  /** The team limits In to players needed and the game is full (waitlist.go). */
  full?: boolean;
  waitlist?: { count: number; position: number; offerExpiresAt?: string | null } | null;
}

/** A member's facts on one team (regulars.go). Never a score. */
export interface History {
  games: number;
  answered: number;
  played: number;
  noShows: number;
  subbed: number;
}

/** "Played 5 of 6 · answered 6 · 1 no-show". */
export function historyLine(h: History | null | undefined): string {
  if (!h) return '';
  if (!h.games && !h.subbed && !h.noShows) return 'No games yet';
  const parts: string[] = [];
  if (h.games) parts.push(`Played ${h.played} of ${h.games}`, `answered ${h.answered}`);
  if (h.subbed) parts.push(`subbed ${h.subbed}`);
  if (h.noShows) parts.push(`${h.noShows} ${h.noShows === 1 ? 'no-show' : 'no-shows'}`);
  return parts.join(' · ');
}

/** A regular sub, or a past sub who could become one. */
export interface Regular {
  userId: string;
  name: string;
  subbed: number;
  noShows: number;
  minor?: boolean;
}

/** "subbed 3 times · 1 no-show", or that their game hasn't been played. */
export function regularLine(r: Regular): string {
  if (!r.subbed && !r.noShows) return 'took a spot, game not played yet';
  return `subbed ${r.subbed} ${r.subbed === 1 ? 'time' : 'times'}` + (r.noShows ? ` · ${r.noShows} ${r.noShows === 1 ? 'no-show' : 'no-shows'}` : '');
}

export interface MyTeam {
  id: string;
  name: string;
  sport: string;
  sportName: string;
  division: string | null;
  night: string | null;
  location: string | null;
  joinCode?: string;
  myRole?: string;
  memberCount: number;
  playersNeeded: number | null;
  womenNeeded: number | null;
  capInAtNeeded?: boolean;
}

export interface TeamsHome {
  teams: MyTeam[];
  games: TeamGame[];
}

/** Captains and co-captains manage the team. */
export function isCaptainRole(role: string | undefined): boolean {
  return role === 'captain' || role === 'co_captain';
}

/** "4 of 6 in" (with subs counted), or "4 in" when the team hasn't said how many it needs. */
export function headcountLabel(r: RsvpCount): string {
  const have = r.in + (r.subsIn || 0);
  const head = r.needed ? `${have} of ${r.needed} in` : `${r.in} in`;
  const subs = r.subsIn ? ` (incl. ${r.subsIn} ${r.subsIn === 1 ? 'sub' : 'subs'})` : '';
  return head + subs;
}

/** "1 maybe · 2 out · 3 no answer", leaving out the zeros. */
export function restLabel(r: RsvpCount): string {
  const parts: string[] = [];
  if (r.maybe) parts.push(`${r.maybe} maybe`);
  if (r.out) parts.push(`${r.out} out`);
  if (r.unanswered) parts.push(`${r.unanswered} no answer`);
  return parts.join(' · ');
}

/** 0..1 for the headcount bar (null when the team hasn't set players needed). */
export function headcountFill(r: RsvpCount): number | null {
  if (!r.needed) return null;
  return Math.max(0, Math.min(1, (r.in + (r.subsIn || 0)) / r.needed));
}

/** "Short 2 players, 1 woman", or null when the captain's numbers are met (or not set). */
export function shortLabel(r: RsvpCount): string | null {
  const p = r.shortPlayers ?? 0;
  const w = r.shortWomen ?? 0;
  if (!p && !w) return null;
  const parts: string[] = [];
  if (p) parts.push(`${p} ${p === 1 ? 'player' : 'players'}`);
  if (w) parts.push(`${w} ${w === 1 ? 'woman' : 'women'}`);
  return `Short ${parts.join(', ')}`;
}

/** What "Fill spots" prefills: how many subs (1–10) and who, women when they're the shortfall. */
export function shortagePrefill(r: RsvpCount | null): { spots: number; gender: 'any' | 'female' } {
  const p = r?.shortPlayers ?? 0;
  const w = r?.shortWomen ?? 0;
  const spots = Math.max(1, Math.min(10, Math.max(p, w)));
  return { spots, gender: w > 0 && w >= p ? 'female' : 'any' };
}

/** Answers close when the game starts. */
export function canAnswer(g: TeamGame, now: number = Date.now()): boolean {
  return !g.cancelled && new Date(g.startsAt).getTime() > now;
}

/** The orange shortage nudge: short, upcoming in the next 7 days, and no open sub request yet. */
export function showFillNudge(g: TeamGame, now: number = Date.now()): boolean {
  if (!g.rsvp || g.cancelled || (g.sub && g.sub.status === 'open')) return false;
  const t = new Date(g.startsAt).getTime();
  if (t < now + 30 * 60e3 || t > now + 7 * 86400e3) return false;
  return (g.rsvp.shortPlayers ?? 0) > 0 || (g.rsvp.shortWomen ?? 0) > 0;
}

/** The next upcoming, not-cancelled game for each team, soonest first. */
export function nextGames(games: TeamGame[], now: number = Date.now()): TeamGame[] {
  const seen = new Set<string>();
  return [...games]
    .filter((g) => !g.cancelled && new Date(g.startsAt).getTime() > now - 2 * 3600e3)
    .sort((a, b) => a.startsAt.localeCompare(b.startsAt))
    .filter((g) => (seen.has(g.teamId) ? false : (seen.add(g.teamId), true)));
}

/** Members sorted for the captain's list: In, Maybe, no answer, Out; then by name. */
export function sortResponses(list: RsvpMember[]): RsvpMember[] {
  const rank = (r: RsvpResponse | null) => (r === 'in' ? 0 : r === 'maybe' ? 1 : r === null ? 2 : 3);
  return [...list].sort((a, b) => rank(a.response) - rank(b.response) || a.name.localeCompare(b.name));
}

/** The team's join link (members only see the code). */
export function joinLink(team: MyTeam): string | null {
  return team.joinCode ? `https://sublink.team/t/${encodeURIComponent(team.joinCode)}` : null;
}

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** "Sat, Jan 9 · 7:00 PM" in the phone's time zone (SubLink's cities are all Mountain time). */
export function gameWhen(iso: string): string {
  const d = new Date(iso);
  const h = d.getHours();
  const clock = `${h % 12 === 0 ? 12 : h % 12}:${String(d.getMinutes()).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`;
  return `${DAYS[d.getDay()]}, ${MONTHS[d.getMonth()]} ${d.getDate()} · ${clock}`;
}

/** "Erie CC · Court 2 · vs Spikers", leaving out what's missing. */
export function gameWhere(g: TeamGame): string {
  return [g.location, g.area, g.opponent ? `vs ${g.opponent}` : null].filter(Boolean).join(' · ');
}

/** YYYY-MM-DD for a date input, in the phone's time zone. */
export function isoDay(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
