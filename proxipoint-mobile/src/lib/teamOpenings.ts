/**
 * Need Players (the server's teamopenings.go): teams looking for players for the season. Shown
 * on the Teams page, as a badge on Discover's league cards, and on the map. Pure helpers, tested
 * without a phone.
 */
import { positionsLine } from './findPlayers';
import type { Facility } from '../types/sublink';

export interface TeamOpening {
  id: string;
  teamId: string;
  teamName: string;
  sport: string;
  sportName: string;
  division: string | null;
  night: string | null;
  spots: number;
  level: 'any' | 'rec' | 'intermediate' | 'comp';
  gender: 'any' | 'female' | 'male';
  positions: string[];
  note: string | null;
  /** One of SubLink's rec league listings, when the captain picked one. */
  leagueId: string | null;
  leagueName: string | null;
  placeName: string | null;
  lat: number | null;
  lng: number | null;
  distanceM: number | null;
  members: number;
  adultsOnly: boolean;
  status: 'open' | 'filled' | 'closed';
  createdAt: string;
  closesAt: string;
  /** My request to join: pending, approved (finish joining), joined, declined, withdrawn, closed. */
  myRequest: 'pending' | 'approved' | 'joined' | 'declined' | 'withdrawn' | 'closed' | null;
  /** Once approved: the team's join code, to finish on sublink.team/join/<code>. */
  joinCode: string | null;
  onTeam: boolean;
  pendingAsks: number;
}

/** A player's request to join, as captains see it. */
export interface JoinAsk {
  id: string;
  userId: string;
  name: string;
  handle: string;
  avatarUrl: string | null;
  level: 'rec' | 'intermediate' | 'comp' | null;
  positions: string[];
  played: number;
  noShows: number;
  flags: number;
  note: string | null;
  status: 'pending' | 'approved' | 'joined' | 'declined' | 'withdrawn' | 'closed';
  createdAt: string;
}

const LEVEL: Record<TeamOpening['level'], string | null> = { any: null, rec: 'Rec', intermediate: 'Intermediate', comp: 'Competitive' };
const WHO: Record<TeamOpening['gender'], string | null> = { any: null, female: 'women', male: 'men' };

/** "Needs 2 women · Intermediate" */
export function needLine(o: Pick<TeamOpening, 'spots' | 'gender' | 'level'>): string {
  const who = WHO[o.gender];
  const n = who ? `${o.spots} ${o.spots === 1 ? who.replace(/en$/, 'an') : who}` : `${o.spots} ${o.spots === 1 ? 'player' : 'players'}`;
  return [`Needs ${n}`, LEVEL[o.level]].filter(Boolean).join(' · ');
}

/** "Westminster Spring Softball · Thursday" */
export function leagueLine(o: Pick<TeamOpening, 'leagueName' | 'night' | 'division'>): string {
  return [o.leagueName, o.division, o.night].filter(Boolean).join(' · ');
}

/** "Setter / Outside" for the positions wanted, or null. */
export function wantedLine(o: Pick<TeamOpening, 'sport' | 'positions'>): string | null {
  return o.positions.length ? positionsLine(o.sport, o.positions) : null;
}

/** "2 teams need players" for a league card's badge. */
export function teamsNeedLine(n: number): string {
  return n === 1 ? '1 team needs players' : `${n} teams need players`;
}

/**
 * The map's spot for a request with a league typed in (a listed league shows on its own card, with
 * the badge instead). null when it has no place.
 */
export function openingFacility(o: TeamOpening): Facility | null {
  if (o.leagueId || o.lat == null || o.lng == null) return null;
  return { id: `team-place-${o.id}`, name: o.placeName ?? o.leagueName ?? o.teamName, latitude: o.lat, longitude: o.lng, is_verified: false };
}

/** What the card's button says for me. */
export function askState(o: Pick<TeamOpening, 'onTeam' | 'myRequest'>): 'on_team' | 'ask' | 'pending' | 'approved' | 'declined' {
  if (o.onTeam || o.myRequest === 'joined') return 'on_team';
  if (o.myRequest === 'pending') return 'pending';
  if (o.myRequest === 'approved') return 'approved';
  if (o.myRequest === 'declined') return 'declined';
  return 'ask';
}

const LEVEL_SHORT: Record<NonNullable<JoinAsk['level']>, string> = { rec: 'Rec', intermediate: 'Intermediate', comp: 'Competitive' };

/** "Intermediate · Setter · 12 games · 1 no-show" for a captain looking at a request. */
export function askerLine(a: Pick<JoinAsk, 'level' | 'positions' | 'played' | 'noShows'>, sport: string): string {
  return [
    a.level ? LEVEL_SHORT[a.level] : null,
    a.positions.length ? positionsLine(sport, a.positions) : null,
    `${a.played} ${a.played === 1 ? 'game' : 'games'}`,
    a.noShows ? `${a.noShows} ${a.noShows === 1 ? 'no-show' : 'no-shows'}` : null,
  ]
    .filter(Boolean)
    .join(' · ');
}

/** What a decided request says on the captain's list. */
export function askStatusLabel(s: JoinAsk['status']): string | null {
  switch (s) {
    case 'approved':
      return 'Approved: finishing their waiver';
    case 'joined':
      return 'On the roster';
    case 'declined':
      return 'Declined';
    case 'withdrawn':
      return 'Took it back';
    default:
      return null;
  }
}

/**
 * The requests Discover lists under its filters (sport, distance), leaving out teams I'm on.
 * Discover's segment decides whether the section shows at all (All and Leagues).
 */
export function visibleTeamOpenings(all: TeamOpening[], f: { sport: string; maxDistanceMeters?: number | null }): TeamOpening[] {
  return all.filter((o) => {
    if (o.onTeam || o.status !== 'open') return false;
    if (f.sport !== 'all' && o.sport !== f.sport) return false;
    if (f.maxDistanceMeters != null && o.distanceM != null && o.distanceM > f.maxDistanceMeters) return false;
    return true;
  });
}
