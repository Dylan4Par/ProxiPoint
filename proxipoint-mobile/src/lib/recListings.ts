import { distanceMeters, isTournament, localDateKey, parseDateKey, sportName } from './sublinkOpenings';
import type { Facility, LeagueSignup, OpeningFilterState, RecPickup, RegistrationInfo } from '../types/sublink';
import { openingFacility, visibleTeamOpenings, type TeamOpening } from './teamOpenings';

/**
 * Rec-department listings on Discover: league signups (League tab) and open play (Pickup tab).
 * They come from the weekly rec-site pull and link to the city's own page; they're filtered by
 * Discover's sport, day, level, distance and search, but never claimed in SubLink.
 */

const WEEKDAY_PLURAL = ['Sundays', 'Mondays', 'Tuesdays', 'Wednesdays', 'Thursdays', 'Fridays', 'Saturdays'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** "18:30" -> "6:30 PM" */
export function clock24(t: string): string {
  const [h, m] = t.split(':').map(Number);
  if (Number.isNaN(h) || Number.isNaN(m)) return t;
  return `${h % 12 === 0 ? 12 : h % 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`;
}

/** "Tuesdays · 6:00 PM" */
export function leagueNightLine(l: LeagueSignup): string {
  return `${WEEKDAY_PLURAL[l.day_of_week] ?? ''} · ${clock24(l.start_time)}`;
}

/** "Mar 16 – May 11", "Starts Mar 16", or "" with no dates. */
export function seasonDates(l: LeagueSignup): string {
  const fmt = (key: string) => {
    const d = parseDateKey(key);
    return `${MONTHS[d.getMonth()]} ${d.getDate()}`;
  };
  if (l.starts_on && l.ends_on && l.ends_on !== l.starts_on) return `${fmt(l.starts_on)} – ${fmt(l.ends_on)}`;
  if (l.starts_on) return `Starts ${fmt(l.starts_on)}`;
  return '';
}

/** "$500 per team", "$80 free agent", "Free", or "" when the site lists no fee. */
export function leagueFee(l: LeagueSignup): string {
  if (l.fee_cents == null) return '';
  if (l.fee_cents === 0) return 'Free';
  const dollars = l.fee_cents / 100;
  const amount = `$${Number.isInteger(dollars) ? dollars : dollars.toFixed(2)}`;
  if (l.entry === 'team') return `${amount} per team`;
  if (l.entry === 'free_agent') return `${amount} free agent`;
  return amount;
}

/** The card's top-left badge. */
export function leagueBadge(l: LeagueSignup): string {
  return l.entry === 'free_agent' ? 'FREE AGENTS' : 'LEAGUE';
}

/** "#Softball · Men's Rec" */
export function leagueTag(l: LeagueSignup): string {
  return `#${sportName(l.sport).replace(/\s+/g, '')}${l.division ? ` · ${l.division}` : ''}`;
}

/**
 * Registration has closed, or the signup link is broken: Discover and the map leave it out, except
 * a league with teams looking for players (Need Players), which they can still join.
 */
export function signupOver(r: RegistrationInfo): boolean {
  return r.registration_status === 'closed' || r.registration_status === 'broken';
}

/**
 * The card's registration badge: "Full · waitlist", "Full", "Not open yet", or an open one's last
 * day ("Registration closes Fri", or "… Mar 1" when it's a week or more off). Null when there's
 * nothing worth saying. `soon` marks the last three days.
 */
export function registrationBadge(r: RegistrationInfo, now: number): { text: string; soon: boolean } | null {
  switch (r.registration_status) {
    case 'waitlist':
      return { text: 'Full · waitlist', soon: false };
    case 'full':
      return { text: 'Full', soon: false };
    case 'not_open_yet':
      return { text: 'Registration not open yet', soon: false };
    case 'closed':
      return { text: 'Registration closed', soon: false };
    case 'broken':
      return { text: 'Signup page not working', soon: false };
    default:
  }
  if (!r.registration_deadline) return null;
  const last = parseDateKey(r.registration_deadline);
  const days = Math.round((last.getTime() - parseDateKey(localDateKey(now)).getTime()) / 86_400_000);
  if (Number.isNaN(days) || days < 0) return null;
  if (days === 0) return { text: 'Registration closes today', soon: true };
  if (days === 1) return { text: 'Registration closes tomorrow', soon: true };
  const when = days < 7 ? WEEKDAY_PLURAL[last.getDay()].slice(0, 3) : `${MONTHS[last.getMonth()]} ${last.getDate()}`;
  return { text: `Registration closes ${when}`, soon: days <= 3 };
}

/** Facility (or city) line. */
export function leagueWhere(l: LeagueSignup): string {
  return l.facility?.name ?? l.city ?? 'Location on the city’s page';
}

/**
 * True when the league plays on the picked day's night of the week, and its season hasn't ended by
 * then. A season that starts later still counts: you sign up before it starts.
 */
export function leaguePlaysOn(l: LeagueSignup, day: string | null): boolean {
  if (day == null) return true;
  if (parseDateKey(day).getDay() !== l.day_of_week) return false;
  if (l.ends_on && day > l.ends_on) return false;
  return true;
}

function matchesWords(parts: Array<string | null | undefined>, query: string): boolean {
  const words = query.toLowerCase().split(/\s+/).map((w) => w.replace(/^#+/, '')).filter(Boolean);
  if (!words.length) return true;
  const hay = parts.filter(Boolean).join(' ').toLowerCase().replace(/#/g, '');
  return words.every((w) => hay.includes(w));
}

/** Gender filter: a co-ed league suits anyone; Men's/Women's match male/female. */
function genderOk(l: LeagueSignup, f: OpeningFilterState): boolean {
  if (f.gender === 'any' || !l.gender || l.gender === 'coed') return true;
  return (f.gender === 'male' && l.gender === 'men') || (f.gender === 'female' && l.gender === 'women');
}

/** League signups for Discover's League tab, nearest first, with the filters applied. */
export function visibleLeagues(
  all: LeagueSignup[],
  f: OpeningFilterState,
  center: { latitude: number; longitude: number } | null,
): LeagueSignup[] {
  const dist = (l: LeagueSignup) => (l.facility && center ? distanceMeters(center, l.facility) : null);
  return all
    .filter((l) => {
      if (signupOver(l) && !l.team_openings) return false;
      if (f.sport !== 'all' && l.sport !== f.sport) return false;
      if (f.tier !== 'all' && l.skill_tier !== f.tier) return false;
      if (!genderOk(l, f)) return false;
      if (!leaguePlaysOn(l, f.day)) return false;
      if (f.maxDistanceMeters != null) {
        const d = dist(l);
        if (d == null || d > f.maxDistanceMeters) return false;
      }
      return matchesWords([l.sport, sportName(l.sport), l.league_name, l.division, l.season, l.facility?.name, l.city], f.query);
    })
    .sort((a, b) => {
      const da = dist(a);
      const db = dist(b);
      if (da != null && db != null && Math.abs(da - db) > 500) return da - db;
      if ((da == null) !== (db == null)) return da == null ? 1 : -1;
      return (a.starts_on ?? '9999').localeCompare(b.starts_on ?? '9999') || a.league_name.localeCompare(b.league_name);
    });
}

/** Open play for Discover's Pickup tab: upcoming, soonest first, with the filters applied. */
export function visibleRecPickups(
  all: RecPickup[],
  f: OpeningFilterState,
  center: { latitude: number; longitude: number } | null,
  now: number,
): RecPickup[] {
  return all
    .filter((p) => {
      if (signupOver(p) || Date.parse(p.ends_at) <= now) return false;
      if (f.sport !== 'all' && p.sport !== f.sport) return false;
      if (f.day != null && localDateKey(Date.parse(p.starts_at)) !== f.day) return false;
      if (f.maxDistanceMeters != null && center && distanceMeters(center, p.facility) > f.maxDistanceMeters) return false;
      return matchesWords([p.sport, sportName(p.sport), p.title, p.facility.name, p.facility.city], f.query);
    })
    .sort((a, b) => Date.parse(a.starts_at) - Date.parse(b.starts_at));
}

/**
 * The rec listings a Discover tab shows: open play on Pickup and All, leagues on Leagues and All,
 * and on Tournaments whichever of either is named as one.
 */
export function recForTab(
  leagues: LeagueSignup[],
  pickups: RecPickup[],
  f: OpeningFilterState,
  center: { latitude: number; longitude: number } | null,
  now: number,
): { leagues: LeagueSignup[]; pickups: RecPickup[] } {
  if (f.segment === 'tournament') {
    return {
      leagues: visibleLeagues(leagues, f, center).filter((l) => isTournament(l.league_name, l.division)),
      pickups: visibleRecPickups(pickups, f, center, now).filter((p) => isTournament(p.title)),
    };
  }
  return {
    leagues: f.segment === 'league' || f.segment === 'all' ? visibleLeagues(leagues, f, center) : [],
    pickups: f.segment === 'pickup' || f.segment === 'all' ? visibleRecPickups(pickups, f, center, now) : [],
  };
}

/** A rec listing as a map pin (and the map's list): leagues navy, open play lime, like their cards. */
export type RecMapItem =
  | { kind: 'league'; id: string; sport: string; title: string; facility: Facility; pinTone: 'league'; league: LeagueSignup; teamsNeeded?: number }
  | { kind: 'pickup'; id: string; sport: string; title: string; facility: Facility; pinTone: 'pickup'; pickup: RecPickup }
  // A team looking for players whose league isn't one of SubLink's listings (typed in, with a place).
  | { kind: 'team_opening'; id: string; sport: string; title: string; facility: Facility; pinTone: 'league'; opening: TeamOpening; teamsNeeded: 1 };

/** Map items for the listings that have a place (a league without a venue can't be pinned). */
export function recMapItems(leagues: LeagueSignup[], pickups: RecPickup[]): RecMapItem[] {
  const out: RecMapItem[] = [];
  for (const p of pickups) {
    out.push({ kind: 'pickup', id: `pickup-${p.id}`, sport: p.sport, title: p.title, facility: p.facility, pinTone: 'pickup', pickup: p });
  }
  for (const l of leagues) {
    if (l.facility) {
      out.push({
        kind: 'league',
        id: `league-${l.id}`,
        sport: l.sport,
        title: l.league_name,
        facility: l.facility,
        pinTone: 'league',
        league: l,
        teamsNeeded: l.team_openings || undefined,
      });
    }
  }
  return out;
}

/**
 * Map items for teams looking for players with a league typed in (a listed league's teams show as
 * its pin's badge instead). Same sport and distance filters as Discover.
 */
export function teamOpeningMapItems(openings: TeamOpening[], f: OpeningFilterState): RecMapItem[] {
  if (f.segment !== 'all' && f.segment !== 'league') return [];
  const out: RecMapItem[] = [];
  for (const o of visibleTeamOpenings(openings, f)) {
    const facility = openingFacility(o);
    if (facility) out.push({ kind: 'team_opening', id: `team-opening-${o.id}`, sport: o.sport, title: o.teamName, facility, pinTone: 'league', opening: o, teamsNeeded: 1 });
  }
  return out;
}

/** True for a rec listing on the map (an opening has no `kind`). */
export function isRecMapItem(x: object): x is RecMapItem {
  return 'kind' in x && ((x as RecMapItem).kind === 'league' || (x as RecMapItem).kind === 'pickup');
}
