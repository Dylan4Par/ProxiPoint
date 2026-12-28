import type { OpeningType, SkillTier, SportOpening } from '../types/sublink';

/**
 * A SubLink player's profile settings: who sees the profile, when and for what they get sub and
 * game alerts, and the sports they play at what level. The server keeps the same settings
 * (sub_availability, sub_alert_windows, player_sports; migration 031) and alerts with the same
 * rule as `wouldAlert` below.
 */

/** Which days a time window covers. */
export type WindowDays = 'weeknights' | 'weekends' | 'every_day';

/** When you're free to play, e.g. weeknights 5–10 PM. Minutes after midnight; end may be 1440. */
export interface AlertWindow {
  id: string;
  days: WindowDays;
  start: number;
  end: number;
}

export interface PlayerSport {
  /** A sport slug (sports table / KnownSport). */
  sport: string;
  tier: SkillTier;
  /** Your own short label for your level, e.g. "3.5" (pickleball) or "B/BB" (volleyball). */
  rating: string | null;
  /** Positions you play (findPlayers.ts SPORT_POSITIONS), up to 4. Captains can filter by them. */
  positions?: string[];
}

export interface PlayerPrefs {
  /** True: other players and captains can see your profile and sports. */
  isPublic: boolean;
  /** Master switch: "Notify when a sub is needed". */
  alertsOn: boolean;
  /** Days you can play, 0 = Sunday … 6 = Saturday. */
  alertDays: number[];
  /** Times you can play. None = any time on your days. */
  windows: AlertWindow[];
  /** Which kinds of openings alert you. */
  alertKinds: OpeningType[];
  /** How far you'll travel for a game, in meters. */
  radiusM: number;
  sports: PlayerSport[];
  /** "Looking for a team": you show on captains' Full-Season Free Agents list. */
  lookingForTeam?: boolean;
}

export const ALL_ALERT_KINDS: OpeningType[] = ['urgent_sub', 'sub', 'free_agent_roster', 'pickup'];

export const DEFAULT_PLAYER_PREFS: PlayerPrefs = {
  isPublic: true,
  alertsOn: true,
  alertDays: [0, 1, 2, 3, 4, 5, 6],
  windows: [],
  alertKinds: ALL_ALERT_KINDS,
  radiusM: 16_093, // 10 miles
  sports: [],
};

const METERS_PER_MILE = 1609.344;

/** Travel distance choices, in meters: 5, 10, 20, 30 miles, or 5, 10, 25, 50 km. */
export function radiusChoices(units: 'imperial' | 'metric'): number[] {
  return units === 'imperial' ? [5, 10, 20, 30].map((mi) => Math.round(mi * METERS_PER_MILE)) : [5_000, 10_000, 25_000, 50_000];
}

/** "10 mi" / "25 km": a travel distance, rounded to whole miles or kilometers. */
export function radiusLabel(m: number, units: 'imperial' | 'metric'): string {
  return units === 'imperial' ? `${Math.round(m / METERS_PER_MILE)} mi` : `${Math.round(m / 1000)} km`;
}

/** The choice closest to a saved distance (so a radius saved in miles still shows picked in km). */
export function nearestChoice(m: number, choices: number[]): number {
  return choices.reduce((best, c) => (Math.abs(c - m) < Math.abs(best - m) ? c : best), choices[0]);
}

/** Mon-first, as the day pills show them: [day number, letter, name]. */
export const WEEK_PILLS: Array<[number, string, string]> = [
  [1, 'M', 'Monday'],
  [2, 'T', 'Tuesday'],
  [3, 'W', 'Wednesday'],
  [4, 'T', 'Thursday'],
  [5, 'F', 'Friday'],
  [6, 'S', 'Saturday'],
  [0, 'S', 'Sunday'],
];

export const ALERT_KIND_LABELS: Record<OpeningType, string> = {
  urgent_sub: 'Urgent subs',
  sub: 'Sub spots',
  free_agent_roster: 'League rosters',
  pickup: 'Pickup runs',
  clinic: 'Tryouts & clinics',
};

const WINDOW_DAYS_LABEL: Record<WindowDays, string> = { weeknights: 'Weeknights', weekends: 'Weekends', every_day: 'Every day' };

/** Ready-made windows for "Add window". */
export const WINDOW_PRESETS: Array<Omit<AlertWindow, 'id'>> = [
  { days: 'weeknights', start: 17 * 60, end: 22 * 60 },
  { days: 'weekends', start: 0, end: 24 * 60 },
  { days: 'every_day', start: 6 * 60, end: 9 * 60 },
  { days: 'weeknights', start: 11 * 60, end: 13 * 60 },
  { days: 'every_day', start: 20 * 60, end: 24 * 60 },
];

/** Players' levels, low to high, with words for each. */
export const TIER_CHOICES: Array<{ id: SkillTier; label: string }> = [
  { id: 'rec', label: 'Rec' },
  { id: 'intermediate', label: 'Intermediate' },
  { id: 'comp', label: 'Competitive' },
];

function clock(min: number): { text: string; half: 'AM' | 'PM' } {
  const m = ((min % 1440) + 1440) % 1440;
  const h = Math.floor(m / 60);
  const mm = m % 60;
  return { text: `${((h + 11) % 12) + 1}${mm ? `:${String(mm).padStart(2, '0')}` : ''}`, half: h < 12 ? 'AM' : 'PM' };
}

/** One time of day: "6:30 PM", "12 AM" (midnight, also for 24:00). */
export function timeLabel(min: number): string {
  const t = clock(min);
  return `${t.text} ${t.half}`;
}

/** "5–10 PM", "11 AM–1 PM", "8 PM–12 AM", "All day". */
export function rangeLabel(start: number, end: number): string {
  if (start <= 0 && end >= 1440) return 'All day';
  const a = clock(start);
  const b = clock(end);
  return a.half === b.half && end < 1440 ? `${a.text}–${b.text} ${b.half}` : `${a.text} ${a.half}–${b.text} ${b.half}`;
}

/** The two lines on a window chip: "Weeknights" / "5–10 PM". */
export function windowLabel(w: Pick<AlertWindow, 'days' | 'start' | 'end'>): { title: string; range: string } {
  return { title: WINDOW_DAYS_LABEL[w.days], range: rangeLabel(w.start, w.end) };
}

function windowCoversDay(days: WindowDays, day: number): boolean {
  if (days === 'every_day') return true;
  const weekend = day === 0 || day === 6;
  return days === 'weekends' ? weekend : !weekend;
}

/** True when a game at this local time fits your days and (if you set any) your time windows. */
export function fitsSchedule(prefs: Pick<PlayerPrefs, 'alertDays' | 'windows'>, when: Date): boolean {
  const day = when.getDay();
  if (!prefs.alertDays.includes(day)) return false;
  if (prefs.windows.length === 0) return true;
  const min = when.getHours() * 60 + when.getMinutes();
  return prefs.windows.some((w) => windowCoversDay(w.days, day) && min >= w.start && min < w.end);
}

const TIER_RANK: Record<SkillTier, number> = { rec: 0, intermediate: 1, comp: 2 };

/** Why an opening would or wouldn't alert you (the server sends alerts by the same rule). */
export type AlertCheck =
  | { alert: true }
  | { alert: false; why: 'alerts_off' | 'kind' | 'sport' | 'level' | 'too_far' | 'schedule' };

/**
 * Should this opening alert this player? All of: alerts on; a kind they chose; one of their
 * sports, at a level within one step of theirs (a rec player isn't pinged for competitive, and
 * the other way round); within their travel distance; and the game's start fits their days and
 * time windows.
 */
export function wouldAlert(prefs: PlayerPrefs, o: SportOpening, distanceM: number): AlertCheck {
  if (!prefs.alertsOn) return { alert: false, why: 'alerts_off' };
  if (!prefs.alertKinds.includes(o.opening_type)) return { alert: false, why: 'kind' };
  const mine = prefs.sports.find((s) => s.sport === o.sport || (o.sport === 'sand-volleyball' && s.sport === 'volleyball'));
  if (!mine) return { alert: false, why: 'sport' };
  if (o.skill_tier !== 'all' && Math.abs(TIER_RANK[mine.tier] - TIER_RANK[o.skill_tier]) > 1) return { alert: false, why: 'level' };
  if (distanceM > prefs.radiusM) return { alert: false, why: 'too_far' };
  if (!fitsSchedule(prefs, new Date(o.starts_at))) return { alert: false, why: 'schedule' };
  return { alert: true };
}

/** "Mon–Thu", "Every day", "Weekends", "Mon, Wed, Fri", or "No days". */
export function daysLabel(days: number[]): string {
  const set = new Set(days);
  if (set.size === 7) return 'Every day';
  if (set.size === 0) return 'No days';
  if (set.size === 2 && set.has(0) && set.has(6)) return 'Weekends';
  if (set.size === 5 && [1, 2, 3, 4, 5].every((d) => set.has(d))) return 'Weekdays';
  const order = [1, 2, 3, 4, 5, 6, 0].filter((d) => set.has(d));
  const short = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const pos = (d: number) => (d + 6) % 7; // Mon = 0 … Sun = 6
  const run = order.length >= 3 && order.every((d, i) => i === 0 || pos(d) === pos(order[i - 1]) + 1);
  return run ? `${short[order[0]]}–${short[order[order.length - 1]]}` : order.map((d) => short[d]).join(', ');
}

/**
 * One sentence under the alert settings, so players know what they'll get:
 * "Alerts for volleyball and pickleball, Mon–Thu, weeknights 5–10 PM, within 10 mi."
 */
export function alertSummary(prefs: PlayerPrefs, sportName: (slug: string) => string, distance: (m: number) => string): string {
  if (!prefs.alertsOn) return 'Alerts are off. You can still find openings on Discover.';
  if (prefs.sports.length === 0) return 'Add a sport below to start getting alerts.';
  if (prefs.alertDays.length === 0) return 'Pick at least one day to get alerts.';
  if (prefs.alertKinds.length === 0) return 'Pick at least one kind of opening to get alerts.';
  const names = prefs.sports.map((s) => sportName(s.sport).toLowerCase());
  const list = names.length <= 2 ? names.join(' and ') : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
  const times = prefs.windows.length
    ? prefs.windows.map((w) => {
        const l = windowLabel(w);
        return `${l.title.toLowerCase()} ${l.range === 'All day' ? 'all day' : l.range}`;
      }).join(' or ')
    : 'any time';
  return `Alerts for ${list}, ${daysLabel(prefs.alertDays)}, ${times}, within ${distance(prefs.radiusM)}.`;
}

/** The chip on a sport: "Pickleball · 3.5", or the level when there's no rating: "Soccer · Rec". */
export function sportChipLabel(s: PlayerSport, sportName: (slug: string) => string): string {
  const level = s.rating?.trim() || TIER_CHOICES.find((t) => t.id === s.tier)?.label || s.tier;
  return `${sportName(s.sport)} · ${level}`;
}
