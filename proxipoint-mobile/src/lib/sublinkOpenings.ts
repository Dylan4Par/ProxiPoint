import { APP_DOMAIN } from './brand';
import type {
  GenderNeeded,
  KnownSport,
  OpeningFilterState,
  OpeningSegment,
  SkillTier,
  SportOpening,
} from '../types/sublink';

/**
 * Pure helpers for SubLink's Discover: which openings show where, and the words on the cards.
 * No React here, so it's all tested in sublinkOpenings.test.ts.
 */

const HOUR = 3600_000;
const DAY = 24 * HOUR;

export const DEFAULT_OPENING_FILTERS: OpeningFilterState = {
  query: '',
  maxDistanceMeters: null,
  day: null,
  sport: 'all',
  gender: 'any',
  tier: 'all',
  segment: 'all',
};

export const SPORT_PILLS: Array<{ id: KnownSport | 'all'; label: string }> = [
  { id: 'all', label: 'All Sports' },
  { id: 'volleyball', label: 'Volleyball' },
  { id: 'pickleball', label: 'Pickleball' },
  { id: 'soccer', label: 'Soccer' },
  { id: 'basketball', label: 'Basketball' },
  { id: 'softball', label: 'Softball' },
  { id: 'kickball', label: 'Kickball' },
  { id: 'flag-football', label: 'Flag Football' },
  { id: 'hockey', label: 'Hockey' },
  { id: 'ultimate', label: 'Ultimate Frisbee' },
  { id: 'dodgeball', label: 'Dodgeball' },
  { id: 'cornhole', label: 'Cornhole' },
  { id: 'darts', label: 'Darts' },
  { id: 'chess', label: 'Chess' },
  { id: 'tabletop-rpg', label: 'Tabletop RPG' },
  { id: 'board-games', label: 'Board Games' },
  { id: 'poker', label: 'Poker & Cards' },
  { id: 'disc-golf', label: 'Disc Golf' },
  { id: 'running', label: 'Running Club' },
  { id: 'curling', label: 'Curling' },
];

export const GENDER_PILLS: Array<{ id: GenderNeeded; label: string }> = [
  { id: 'any', label: 'Any' },
  { id: 'female', label: 'Female Needed' },
  { id: 'male', label: 'Male Needed' },
];

export const TIER_PILLS: Array<{ id: SkillTier | 'all'; label: string }> = [
  { id: 'all', label: 'All Tiers' },
  { id: 'rec', label: 'Rec' },
  { id: 'intermediate', label: 'Intermediate' },
  { id: 'comp', label: 'Comp' },
];

export const SEGMENTS: Array<{ id: OpeningSegment; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'sub', label: 'Sub Spots' },
  { id: 'pickup', label: 'Pickup' },
  { id: 'league', label: 'Leagues' },
  { id: 'tournament', label: 'Tournaments' },
];

/**
 * Tournaments have no type of their own yet: anything whose name says tournament (or tourney,
 * classic, shootout) counts, from sub requests and pickup to rec centers' leagues and open play.
 */
export function isTournament(...names: Array<string | null | undefined>): boolean {
  return names.some((n) => !!n && /\b(tournament|tourney|shootout|classic)s?\b/i.test(n));
}

/** How many of the Filters sheet's settings (gender, skill tier) differ from the default. */
export function activeFilterCount(f: OpeningFilterState): number {
  return Number(f.gender !== DEFAULT_OPENING_FILTERS.gender) + Number(f.tier !== DEFAULT_OPENING_FILTERS.tier);
}

/** A time's local date, "2027-01-12". */
export function localDateKey(t: number | Date): string {
  const d = new Date(t);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** On the picked day (local time), or any day when none is picked. */
export function onDay(o: SportOpening, day: string | null): boolean {
  return day == null || localDateKey(Date.parse(o.starts_at)) === day;
}

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

/** The day strip: today and the next 6 days, e.g. { key: '2027-01-12', weekday: 'Tue', date: 12, isToday: true }. */
/** "2027-01-12" back to that local day (midnight). */
export function parseDateKey(key: string): Date {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d);
}

/**
 * The day picker's 7 days. Normally today and the next 6; when the picked day (from the calendar)
 * is further out, the strip moves so it shows the picked day with a few days around it, never
 * starting before today.
 */
export function weekStrip(
  now: number,
  picked: string | null = null,
): Array<{ key: string; weekday: string; date: number; isToday: boolean }> {
  const t = new Date(now);
  const today = new Date(t.getFullYear(), t.getMonth(), t.getDate());
  let start = today;
  if (picked) {
    const p = parseDateKey(picked);
    const daysOut = Math.round((p.getTime() - today.getTime()) / DAY);
    if (daysOut > 6) start = new Date(p.getFullYear(), p.getMonth(), p.getDate() - 3);
  }
  const todayKey = localDateKey(today);
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i);
    const key = localDateKey(d);
    return { key, weekday: WEEKDAYS[d.getDay()], date: d.getDate(), isToday: key === todayKey };
  });
}

/** How far ahead the calendar goes, in months after this one. */
export const CALENDAR_MONTHS_AHEAD = 5;

/**
 * One month for the calendar: weeks Sunday to Saturday, with the days before the 1st and after the
 * last day left empty (null). `past` marks days before today, which can't be picked.
 */
export function monthGrid(
  year: number,
  month: number,
  now: number,
): Array<Array<{ key: string; date: number; past: boolean; isToday: boolean } | null>> {
  const t = new Date(now);
  const todayKey = localDateKey(t);
  const today = new Date(t.getFullYear(), t.getMonth(), t.getDate()).getTime();
  const first = new Date(year, month, 1);
  const days = new Date(year, month + 1, 0).getDate();
  const cells: Array<{ key: string; date: number; past: boolean; isToday: boolean } | null> = [];
  for (let i = 0; i < first.getDay(); i++) cells.push(null);
  for (let d = 1; d <= days; d++) {
    const day = new Date(year, month, d);
    const key = localDateKey(day);
    cells.push({ key, date: d, past: day.getTime() < today, isToday: key === todayKey });
  }
  while (cells.length % 7) cells.push(null);
  const weeks = [];
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));
  return weeks;
}

export const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

export function spotsLeft(o: SportOpening): number {
  return Math.max(0, o.spots_total - o.spots_filled);
}

function startMs(o: SportOpening): number {
  return Date.parse(o.starts_at);
}

/** Open, or filled by your own claim (so the card stays, saying "You're in"). */
function stillShown(o: SportOpening): boolean {
  return o.status === 'open' || (o.status === 'filled' && !!o.claimed_by_me);
}

export function isLive(o: SportOpening, now: number): boolean {
  return stillShown(o) && startMs(o) > now;
}

export function isUrgent(o: SportOpening, now: number): boolean {
  const t = startMs(o);
  if (!stillShown(o) || t <= now) return false;
  // A captain's urgent boost (Pro) counts as urgent while it lasts, whatever the start time.
  if (o.boosted_until && Date.parse(o.boosted_until) > now) return true;
  return o.opening_type === 'urgent_sub' && t - now <= DAY;
}

/** Pickup runs and tryouts/clinics: joined by anyone until full ("Join (6/12)"). */
export function isRun(o: SportOpening): boolean {
  return o.opening_type === 'pickup' || o.opening_type === 'clinic';
}

export function inSegment(o: SportOpening, segment: OpeningSegment): boolean {
  if (segment === 'all') return true;
  if (segment === 'sub') return o.opening_type === 'sub' || o.opening_type === 'urgent_sub';
  if (segment === 'league') return o.opening_type === 'free_agent_roster';
  // Tryouts and clinics sit with the pickup runs.
  if (segment === 'pickup') return isRun(o);
  if (segment === 'tournament') return isTournament(o.title, o.league?.league_name, o.team_name);
  return o.opening_type === segment;
}

/** Straight-line distance in meters. */
export function distanceMeters(
  a: { latitude: number; longitude: number },
  b: { latitude: number; longitude: number },
): number {
  const R = 6371_000;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(b.latitude - a.latitude);
  const dLon = toRad(b.longitude - a.longitude);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.latitude)) * Math.cos(toRad(b.latitude)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

/** Search box: sport, division, title, team, facility, city, league or a #tag. Every word must match. */
export function matchesQuery(o: SportOpening, query: string): boolean {
  const words = query.toLowerCase().split(/\s+/).map((w) => w.replace(/^#+/, '')).filter(Boolean);
  if (!words.length) return true;
  const hay = [
    o.sport,
    o.division,
    o.title,
    o.team_name,
    o.facility.name,
    o.facility.area,
    o.facility.city,
    o.league?.league_name,
    ...(o.tags ?? []),
  ]
    .filter(Boolean)
    .join(' ')
    .toLowerCase()
    .replace(/#/g, '');
  return words.every((w) => hay.includes(w));
}

/**
 * Everything but the tab and the day: the urgent carousel shows tonight whatever those say,
 * and the list applies both on top.
 */
export function matchesBaseFilters(
  o: SportOpening,
  f: OpeningFilterState,
  center: { latitude: number; longitude: number } | null,
): boolean {
  if (f.sport !== 'all' && o.sport !== f.sport) return false;
  if (f.gender !== 'any' && o.gender_needed !== f.gender) return false;
  // An all-levels event fits every level filter.
  if (f.tier !== 'all' && o.skill_tier !== f.tier && o.skill_tier !== 'all') return false;
  if (f.maxDistanceMeters != null && center && distanceMeters(center, o.facility) > f.maxDistanceMeters) return false;
  return matchesQuery(o, f.query);
}

/** URGENT SUBS NEEDED (TONIGHT): soonest first. */
export function urgentOpenings(
  all: SportOpening[],
  f: OpeningFilterState,
  center: { latitude: number; longitude: number } | null,
  now: number,
): SportOpening[] {
  return all
    .filter(
      (o) =>
        isUrgent(o, now) &&
        (spotsLeft(o) > 0 || o.claimed_by_me) &&
        inSegment(o, f.segment) &&
        onDay(o, f.day) &&
        matchesBaseFilters(o, f, center),
    )
    .sort((a, b) => startMs(a) - startMs(b));
}

/**
 * OPEN SUB SPOTS & PICKUP RUNS: every live opening on the picked day (or any day) and tab, soonest
 * first, then nearest. Urgent subs already in the carousel aren't repeated here.
 */
export function listOpenings(
  all: SportOpening[],
  f: OpeningFilterState,
  center: { latitude: number; longitude: number } | null,
  now: number,
): SportOpening[] {
  return all
    .filter(
      (o) =>
        isLive(o, now) &&
        !isUrgent(o, now) &&
        inSegment(o, f.segment) &&
        onDay(o, f.day) &&
        matchesBaseFilters(o, f, center),
    )
    .sort((a, b) => {
      const dt = startMs(a) - startMs(b);
      if (dt !== 0 || !center) return dt;
      return distanceMeters(center, a.facility) - distanceMeters(center, b.facility);
    });
}

/** Every opening the current filters show anywhere on Discover (for Map (N)). */
export function visibleOpenings(
  all: SportOpening[],
  f: OpeningFilterState,
  center: { latitude: number; longitude: number } | null,
  now: number,
): SportOpening[] {
  return [...urgentOpenings(all, f, center, now), ...listOpenings(all, f, center, now)];
}

// ---- Words on the cards ------------------------------------------------------------------

const SPORT_NAMES: Record<string, string> = {
  volleyball: 'Volleyball',
  soccer: 'Soccer',
  basketball: 'Basketball',
  pickleball: 'Pickleball',
  softball: 'Softball',
  kickball: 'Kickball',
  'flag-football': 'Flag Football',
  hockey: 'Hockey',
  ultimate: 'Ultimate',
  dodgeball: 'Dodgeball',
  cornhole: 'Cornhole',
  darts: 'Darts',
  chess: 'Chess',
  'tabletop-rpg': 'Tabletop RPG',
  'board-games': 'Board Games',
  poker: 'Poker',
  'disc-golf': 'Disc Golf',
  running: 'Running',
  curling: 'Curling',
  'sand-volleyball': 'Sand Volleyball',
};

export function sportName(sport: string): string {
  return SPORT_NAMES[sport] ?? sport.replace(/(^|-)(\w)/g, (_, sep, c) => (sep ? ' ' : '') + c.toUpperCase());
}

/** "#Volleyball · Co-Ed Rec" */
export function sportTag(o: SportOpening): string {
  const tag = `#${sportName(o.sport).replace(/\s+/g, '')}`;
  return o.division ? `${tag} · ${o.division}` : tag;
}

/** "1 FEMALE SUB", "2 MALE SUBS", "ANY SUB", "2 SUBS". */
export function genderPill(o: SportOpening): string {
  const n = Math.max(1, spotsLeft(o));
  const noun = n === 1 ? 'SUB' : 'SUBS';
  if (o.gender_needed === 'any') return n === 1 ? 'ANY SUB' : `${n} ${noun}`;
  return `${n} ${o.gender_needed.toUpperCase()} ${noun}`;
}

/** "FREE" or "$10 FEE" (cents shown only when there are some). */
export function feeLabel(o: SportOpening): string {
  if (!o.fee_cents) return 'FREE';
  const dollars = o.fee_cents / 100;
  return `$${Number.isInteger(dollars) ? dollars : dollars.toFixed(2)} FEE`;
}

/** "Westminster Sports Center · Court 2" */
export function facilityLine(o: SportOpening): string {
  return o.facility.area ? `${o.facility.name} · ${o.facility.area}` : o.facility.name;
}

/** "7:15 PM" in the phone's local time. */
export function clockLabel(iso: string): string {
  const d = new Date(iso);
  const h = d.getHours();
  const m = d.getMinutes();
  return `${h % 12 === 0 ? 12 : h % 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`;
}

const DAYS = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];

/** "TONIGHT" (today from 5 PM), "TODAY", "TMRW", else the weekday: "THU". */
export function dayLabel(iso: string, now: number): string {
  const d = new Date(iso);
  const today = new Date(now);
  const sameDay = (a: Date, b: Date) =>
    a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
  if (sameDay(d, today)) return d.getHours() >= 17 ? 'TONIGHT' : 'TODAY';
  const tomorrow = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1);
  if (sameDay(d, tomorrow)) return 'TMRW';
  return DAYS[d.getDay()];
}

/** "Starts in 1h 45m", "Starts in 25m", "Starting now". */
export function startsIn(iso: string, now: number): string {
  const mins = Math.round((Date.parse(iso) - now) / 60_000);
  if (mins <= 0) return 'Starting now';
  if (mins < 60) return `Starts in ${mins}m`;
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  if (h >= 24) return `Starts in ${Math.round(h / 24)}d`;
  return m ? `Starts in ${h}h ${m}m` : `Starts in ${h}h`;
}

/** "Kickoff 7:15 PM · Starts in 1h 45m" */
export function kickoffLine(o: SportOpening, now: number): string {
  return `Kickoff ${clockLabel(o.starts_at)} · ${startsIn(o.starts_at, now)}`;
}

/** Signal Orange: under 2 hours to kickoff. */
export function isUnderTwoHours(o: SportOpening, now: number): boolean {
  const t = Date.parse(o.starts_at);
  return t > now && t - now < 2 * HOUR;
}

/** Urgent card: "Claim Spot (1/1)" = spots left / spots offered. */
/**
 * The map's pins: one per facility, with its openings in list order. The pin's color follows the
 * most pressing one there: a sub (orange), else a pickup run (lime), else a league roster (navy).
 */
/**
 * Anything with a sport at a place can be a map pin: openings, and the rec departments' league
 * signups and open play. `pinTone` sets its pin color; an opening's comes from its card badge.
 */
export interface MapPinItem {
  id: string;
  sport: string;
  title: string;
  facility: SportOpening['facility'];
  pinTone?: CardBadgeTone;
  /** Teams here looking for players (Need Players): the pin gets a "teams" badge. */
  teamsNeeded?: number;
}

const toneOf = (o: MapPinItem): CardBadgeTone => o.pinTone ?? cardBadge(o as SportOpening).tone;

export function facilityGroups<T extends MapPinItem = SportOpening>(
  openings: T[],
): Array<{ facility: SportOpening['facility']; openings: T[]; tone: CardBadgeTone }> {
  const byId = new Map<string, { facility: SportOpening['facility']; openings: T[]; tone: CardBadgeTone }>();
  for (const o of openings) {
    const g = byId.get(o.facility.id) ?? { facility: o.facility, openings: [] as T[], tone: 'league' as CardBadgeTone };
    g.openings.push(o);
    const t = toneOf(o);
    if (t === 'urgent' || (t === 'pickup' && g.tone === 'league')) g.tone = t;
    byId.set(o.facility.id, g);
  }
  return [...byId.values()];
}

/** A map pin after grouping: one or more facilities close enough on screen to share it. */
export interface PinCluster<T extends MapPinItem = SportOpening> {
  /** Stable while the same facilities are in it. */
  key: string;
  latitude: number;
  longitude: number;
  facilityIds: string[];
  openings: T[];
  /** Each sport once, in list order: the pin shows them in turn. */
  sports: string[];
  tone: CardBadgeTone;
}

/**
 * Groups facility pins that would overlap on screen into one pin. `bounds` is what the map shows
 * ([west, south, east, north]) and `size` its size in screen points; pins closer than `radius`
 * points join the first pin they're near (it keeps its spot). With no bounds yet, nothing groups.
 */
export function clusterPins<T extends MapPinItem = SportOpening>(
  groups: Array<{ facility: SportOpening['facility']; openings: T[]; tone: CardBadgeTone }>,
  bounds: [number, number, number, number] | null,
  size: { width: number; height: number },
  radius = 46,
): Array<PinCluster<T>> {
  const toXY = (lat: number, lng: number) =>
    bounds && bounds[2] !== bounds[0] && bounds[3] !== bounds[1]
      ? {
          x: ((lng - bounds[0]) / (bounds[2] - bounds[0])) * size.width,
          y: ((bounds[3] - lat) / (bounds[3] - bounds[1])) * size.height,
        }
      : null;
  const out: Array<PinCluster<T> & { x: number | null; y: number | null }> = [];
  for (const g of groups) {
    const p = toXY(g.facility.latitude, g.facility.longitude);
    const near = p ? out.find((c) => c.x != null && c.y != null && Math.hypot(c.x - p.x, c.y - p.y) < radius) : undefined;
    if (near) {
      near.facilityIds.push(g.facility.id);
      near.openings.push(...g.openings);
      for (const o of g.openings) if (!near.sports.includes(o.sport)) near.sports.push(o.sport);
      if (g.tone === 'urgent' || (g.tone === 'pickup' && near.tone === 'league')) near.tone = g.tone;
    } else {
      out.push({
        key: g.facility.id,
        latitude: g.facility.latitude,
        longitude: g.facility.longitude,
        facilityIds: [g.facility.id],
        openings: [...g.openings],
        sports: [...new Set(g.openings.map((o) => o.sport))],
        tone: g.tone,
        x: p?.x ?? null,
        y: p?.y ?? null,
      });
    }
  }
  return out.map(({ x: _x, y: _y, ...c }) => ({ ...c, key: c.facilityIds.join('+') }));
}

const WEEKDAY_LONG = ['Sundays', 'Mondays', 'Tuesdays', 'Wednesdays', 'Thursdays', 'Fridays', 'Saturdays'];

/** "Tue, Jan 12 · 8:45 PM": the full date, for the join screen. */
export function detailWhen(o: SportOpening): string {
  const d = new Date(o.starts_at);
  return `${WEEKDAYS[d.getDay()]}, ${MONTH_NAMES[d.getMonth()].slice(0, 3)} ${d.getDate()} · ${clockLabel(o.starts_at)}`;
}

/** A league's regular night: "Tuesdays at 7:15 PM · Winter 2027", or null. */
export function leagueNight(o: SportOpening): string | null {
  const l = o.league;
  if (!l) return null;
  const [h, m] = l.start_time.split(':').map(Number);
  const clock = `${((h + 11) % 12) + 1}:${String(m || 0).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`;
  return `${WEEKDAY_LONG[l.day_of_week] ?? 'Weekly'} at ${clock}${l.season ? ` · ${l.season}` : ''}`;
}

/** "1 spot open · female", "6 of 12 spots open", "3 roster spots open", "Full". */
export function spotsLine(o: SportOpening): string {
  const left = spotsLeft(o);
  if (left === 0) return 'Full';
  const who = o.gender_needed === 'any' ? '' : ` · ${o.gender_needed}`;
  if (isRun(o)) return `${left} of ${o.spots_total} spots open${who}`;
  const what = o.opening_type === 'free_agent_roster' ? 'roster spot' : 'spot';
  return `${left} ${what}${left === 1 ? '' : 's'} open${who}`;
}

/** "Intermediate · Co-Ed Rec" */
export function levelLine(o: SportOpening): string {
  const tier = o.skill_tier === 'all' ? 'All levels' : TIER_PILLS.find((t) => t.id === o.skill_tier)?.label ?? o.skill_tier;
  return o.division ? `${tier} · ${o.division}` : tier;
}

/** The join screen's main button: "Claim Spot", "Join Team" or "Join Run". */
export function submitLabel(o: SportOpening): string {
  if (o.opening_type === 'free_agent_roster') return 'Join Team';
  if (o.opening_type === 'pickup') return 'Join Run';
  if (o.opening_type === 'clinic') return 'Join';
  return 'Claim Spot';
}

/**
 * Ways to reach the organizer, from the opening's public contact (a league office or rec desk).
 * With none, SubLink support is the way, with the opening named in the email.
 */
export function contactOptions(
  o: SportOpening,
  supportEmail: string,
): Array<{ kind: 'phone' | 'email' | 'web' | 'support'; label: string; url: string }> {
  const c = o.contact;
  const out: Array<{ kind: 'phone' | 'email' | 'web' | 'support'; label: string; url: string }> = [];
  const who = c?.name ? ` ${c.name}` : '';
  if (c?.phone) out.push({ kind: 'phone', label: `Call${who || ' the organizer'}`, url: `tel:${c.phone.replace(/[^0-9+]/g, '')}` });
  if (c?.email) {
    const subject = encodeURIComponent(`Question about: ${o.title}`);
    out.push({ kind: 'email', label: `Email${who || ' the organizer'}`, url: `mailto:${c.email}?subject=${subject}` });
  }
  if (c?.url && /^https?:\/\//i.test(c.url)) out.push({ kind: 'web', label: `${c.name ? `${c.name} website` : 'Organizer website'}`, url: c.url });
  if (out.length === 0) {
    const subject = encodeURIComponent(`Question about an opening: ${o.title}`);
    const body = encodeURIComponent(`Opening: ${o.title}\n${openingShareUrl(o.id)}\n\nMy question:\n`);
    out.push({ kind: 'support', label: 'Email SubLink support', url: `mailto:${supportEmail}?subject=${subject}&body=${body}` });
  }
  return out;
}

/** Directions to the facility (opens Google Maps: the app when installed, else the browser). */
export function directionsUrl(f: { latitude: number; longitude: number }): string {
  return `https://www.google.com/maps/dir/?api=1&destination=${f.latitude},${f.longitude}`;
}

/** The corner label on a card's photo. */
export type CardBadgeTone = 'urgent' | 'league' | 'pickup';
export function cardBadge(o: SportOpening): { label: string; tone: CardBadgeTone } {
  switch (o.opening_type) {
    case 'urgent_sub':
      return { label: 'URGENT SUB', tone: 'urgent' };
    case 'sub':
      return { label: 'SUB SPOT', tone: 'urgent' };
    case 'free_agent_roster':
      return { label: 'NEW LEAGUE', tone: 'league' };
    case 'clinic':
      return { label: 'CLINIC', tone: 'league' };
    default:
      return { label: 'PICKUP', tone: 'pickup' };
  }
}

/**
 * The card's two-line time label: when (top) and the clock (bottom). "Tonight / 8:45 PM",
 * "Tomorrow / 1:15 AM", "Tue 12/15 / 11:30 PM"; within two hours "In 1h 42m / 11:30 PM" (soon:
 * shown in orange). A league roster shows its first game the same way.
 */
export function timeChip(o: SportOpening, now: number): { top: string; bottom: string; soon: boolean } {
  const d = new Date(o.starts_at);
  const bottom = clockLabel(o.starts_at);
  if (isUnderTwoHours(o, now)) {
    return { top: startsIn(o.starts_at, now).replace('Starts in ', 'In '), bottom, soon: true };
  }
  const day = dayLabel(o.starts_at, now);
  const word: Record<string, string> = { TONIGHT: 'Tonight', TODAY: 'Today', TMRW: 'Tomorrow' };
  return { top: word[day] ?? `${WEEKDAYS[d.getDay()]} ${d.getMonth() + 1}/${d.getDate()}`, bottom, soon: false };
}

/** The price on the card's photo: "FREE", "$10", "$65" (the join screen says fee or per player). */
export function photoPrice(o: SportOpening): string {
  if (!o.fee_cents) return 'FREE';
  const dollars = o.fee_cents / 100;
  return `$${Number.isInteger(dollars) ? dollars : dollars.toFixed(2)}`;
}

/** The card's price chip: "FREE", "$10 fee", or per player for a league roster: "$65/player". */
export function feeChip(o: SportOpening): string {
  if (!o.fee_cents) return 'FREE';
  const dollars = o.fee_cents / 100;
  const amount = `$${Number.isInteger(dollars) ? dollars : dollars.toFixed(2)}`;
  return o.opening_type === 'free_agent_roster' ? `${amount}/player` : `${amount} fee`;
}

/**
 * The card's main button: "Claim (1)", "Join (6/12)", "Join Team"; then "You're in", "Filled"….
 * `short` (narrow phones): just "Claim" or "Join"; the join screen shows the spots.
 */
export function cardActionLabel(o: SportOpening, short = false): string {
  if (short) {
    const long = cardActionLabel(o);
    if (long.startsWith('Claim')) return 'Claim';
    if (long.startsWith('Join')) return 'Join';
    return long;
  }
  if (o.opening_type !== 'free_agent_roster') return listActionLabel(o);
  if (o.claimed_by_me) return "You're on it";
  return spotsLeft(o) === 0 ? 'Roster full' : 'Join Team';
}

export function claimSpotLabel(o: SportOpening): string {
  if (o.claimed_by_me) return "You're in";
  if (spotsLeft(o) === 0) return 'Filled';
  return `Claim Spot (${spotsLeft(o)}/${o.spots_total})`;
}

/** List card: "Claim (1)" for sub and league roster spots, "Join (8/12)" for pickup runs. */
export function listActionLabel(o: SportOpening): string {
  if (o.claimed_by_me) return isRun(o) ? 'Joined' : "You're in";
  if (isRun(o)) {
    return spotsLeft(o) === 0 ? 'Full' : `Join (${o.spots_filled}/${o.spots_total})`;
  }
  return spotsLeft(o) === 0 ? 'Filled' : `Claim (${spotsLeft(o)})`;
}

/** Share link: https://sublink.team/o/<id> */
export function openingShareUrl(id: string): string {
  return `https://${APP_DOMAIN}/o/${encodeURIComponent(id)}`;
}

/** The text that goes with the link when shared. */
export function openingShareText(o: SportOpening, now: number): string {
  return `${o.title}\n${sportTag(o)} · ${facilityLine(o)}\n${kickoffLine(o, now)}\n${openingShareUrl(o.id)}`;
}

/** After a claim goes through, how the opening looks (used optimistically too). */
export function withClaim(o: SportOpening): SportOpening {
  const filled = Math.min(o.spots_total, o.spots_filled + 1);
  return { ...o, spots_filled: filled, claimed_by_me: true, status: filled >= o.spots_total ? 'filled' : o.status };
}
