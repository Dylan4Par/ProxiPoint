import type { GenderNeeded, KnownSport } from '../types/sublink';

/**
 * The Create Event sheet's draft (the + menu's Add Event): what's picked, the checks before
 * posting, and the body for POST /api/v1/sublink/openings (overwatchcore-ingest events.go).
 */

export type EventKind = 'pickup' | 'sub' | 'league' | 'clinic';
export type EventVisibility = 'public' | 'invite';
export type EventLevel = 'all' | 'rec' | 'intermediate' | 'comp';

export const EVENT_KINDS: Array<{ id: EventKind; label: string }> = [
  { id: 'pickup', label: 'Pickup' },
  { id: 'sub', label: 'Sub Spot' },
  { id: 'league', label: 'League' },
  { id: 'clinic', label: 'Tryout / Clinic' },
];

export const EVENT_LEVELS: Array<{ id: EventLevel; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'rec', label: 'Rec' },
  { id: 'intermediate', label: 'Int' },
  { id: 'comp', label: 'Comp' },
];

export const EVENT_GENDERS: Array<{ id: GenderNeeded; label: string }> = [
  { id: 'any', label: 'Co-Ed' },
  { id: 'female', label: 'Women' },
  { id: 'male', label: 'Men' },
];

/** The line under Public / Invite-Only. */
export const VISIBILITY_NOTE: Record<EventVisibility, string> = {
  public: 'Anyone on SubLink can see and join this event.',
  invite: "Not shown on Discover or the map. You'll get a link to send; your team sees it too.",
};

/** Title placeholder for each type. */
export const TITLE_HINT: Record<EventKind, string> = {
  pickup: 'e.g. Thursday Night Co-Ed Volleyball',
  sub: 'Optional: e.g. Foul Play needs a sub',
  league: 'e.g. Spring Co-Ed Rec: roster spot open',
  clinic: 'e.g. Saturday Setting Clinic',
};

/** Where it is: a SubLink facility (venueId) or a place from the map search or your location. */
export interface EventPlace {
  venueId?: string;
  name: string;
  address?: string;
  lat: number;
  lng: number;
}

export interface EventDraft {
  visibility: EventVisibility;
  kind: EventKind;
  title: string;
  sport: KnownSport | null;
  level: EventLevel;
  gender: GenderNeeded;
  place: EventPlace | null;
  /** "Court 2", "Field 1" (optional). */
  area: string;
  /** Now = starts in NOW_LEAD_MIN minutes; Schedule = `startsAt`. */
  when: 'now' | 'schedule';
  startsAt: Date;
  spots: number;
  /** Free, or a fee in whole dollars. */
  paid: boolean;
  feeDollars: string;
  /** One of your teams (its waiver is added), or null. */
  teamId: string | null;
  /** A community it's posted in, by handle ("c/erie-runners"), or null. */
  community: string | null;
  /** Adults only (18+): players 16-17 don't see it (guardian.go on the server). */
  adultsOnly?: boolean;
}

export const MAX_SPOTS = 40;
export const MAX_FEE_DOLLARS = 100;
/** "Now" means starting in this many minutes (the server wants at least 5). */
export const NOW_LEAD_MIN = 15;

/** Tonight at 6:30 PM, or tomorrow at 6:30 PM once that's less than an hour away. */
export function defaultStart(now: Date): Date {
  const d = new Date(now);
  d.setHours(18, 30, 0, 0);
  if (d.getTime() - now.getTime() < 60 * 60_000) d.setDate(d.getDate() + 1);
  return d;
}

export function newDraft(now: Date, sport: KnownSport | null = null): EventDraft {
  return {
    visibility: 'public',
    kind: 'pickup',
    title: '',
    sport,
    level: 'rec',
    gender: 'any',
    place: null,
    area: '',
    when: 'schedule',
    startsAt: defaultStart(now),
    spots: 4,
    paid: false,
    feeDollars: '',
    teamId: null,
    community: null,
  };
}

/** When the event starts, as posted. */
export function startTime(d: EventDraft, now: Date): Date {
  return d.when === 'now' ? new Date(now.getTime() + NOW_LEAD_MIN * 60_000) : d.startsAt;
}

/** The fee in cents (0 when free); NaN when the amount isn't a number. */
export function feeCents(d: EventDraft): number {
  if (!d.paid) return 0;
  const n = Number(d.feeDollars.replace(/[$\s]/g, ''));
  return Number.isFinite(n) ? Math.round(n * 100) : NaN;
}

/** What's missing or wrong, in the order the sheet shows it; null when it can be posted. */
export function draftProblem(d: EventDraft, now: Date): string | null {
  if (d.kind !== 'sub' && d.title.trim().length < 3) return 'Give the event a title.';
  if (!d.sport) return 'Pick the sport.';
  if (!d.place) return 'Pick the facility or venue.';
  const starts = startTime(d, now).getTime();
  if (starts < now.getTime() + 5 * 60_000) return 'Pick a start time at least 5 minutes from now.';
  if (starts > now.getTime() + 120 * 24 * 60 * 60_000) return 'Pick a start time in the next four months.';
  if (d.spots < 1 || d.spots > MAX_SPOTS) return `Spots can be 1 to ${MAX_SPOTS}.`;
  const fee = feeCents(d);
  if (d.paid && (!(fee > 0) || fee > MAX_FEE_DOLLARS * 100)) return `Enter a fee from $1 to $${MAX_FEE_DOLLARS}, or pick Free.`;
  return null;
}

/** The body for POST /api/v1/sublink/openings. Call after draftProblem() says null. */
export function eventRequest(d: EventDraft, now: Date): Record<string, unknown> {
  return {
    type: d.kind,
    visibility: d.visibility,
    title: d.title.trim(),
    sport: d.sport,
    level: d.level,
    gender: d.gender,
    startsAt: startTime(d, now).toISOString(),
    spots: d.spots,
    feeCents: feeCents(d),
    teamId: d.teamId ?? '',
    community: d.community ?? '',
    adultsOnly: !!d.adultsOnly,
    place: {
      venueId: d.place?.venueId ?? '',
      name: d.place?.name ?? '',
      area: d.area.trim(),
      lat: d.place?.lat ?? 0,
      lng: d.place?.lng ?? 0,
    },
  };
}

/** The share message for an Invite-Only event. */
export function inviteMessage(title: string, url: string): string {
  return `You're invited on SubLink: ${title}\n${url}`;
}

const WEEKDAY = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

/** The date chip: "Tonight" (today from 5 PM), "Today", "Tomorrow", or "Wed 12/23". */
export function dateChipLabel(d: Date, now: Date): string {
  const day = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const diff = Math.round((day(d) - day(now)) / 86_400_000);
  if (diff === 0) return d.getHours() >= 17 ? 'Tonight' : 'Today';
  if (diff === 1) return 'Tomorrow';
  return `${WEEKDAY[d.getDay()]} ${d.getMonth() + 1}/${d.getDate()}`;
}

/** Sets the date part ("2027-01-14") or the time part ("18:30") of a start time. */
export function withDatePart(d: Date, kind: 'date' | 'time', value: string): Date {
  const out = new Date(d);
  if (kind === 'date') {
    const [y, m, day] = value.split('-').map(Number);
    if (y && m && day) out.setFullYear(y, m - 1, day);
  } else {
    const [h, min] = value.split(':').map(Number);
    if (Number.isFinite(h) && Number.isFinite(min)) out.setHours(h, min, 0, 0);
  }
  return out;
}
