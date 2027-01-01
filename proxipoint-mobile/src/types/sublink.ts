/**
 * SubLink's data, as the API sends it (`/api/v1/sublink/...`). Field names are the API's
 * (snake_case) so responses can be used as they come.
 *
 */

/** What kind of opening a post is. */
export type OpeningType =
  /** A team is short tonight: a sub needed within the next 24 hours. */
  | 'urgent_sub'
  /** A team needs a sub for a later game. */
  | 'sub'
  /** A league team has a season-long roster spot for a free agent (the League segment). */
  | 'free_agent_roster'
  /** An open pickup run anyone can join until it's full. */
  | 'pickup'
  /** A tryout or clinic (posted from Create Event; listed with pickup runs). */
  | 'clinic';

/** Sports with their own filter pill. Others still come through as their slug. */
export type KnownSport =
  | 'volleyball'
  | 'pickleball'
  | 'soccer'
  | 'basketball'
  | 'softball'
  | 'kickball'
  | 'flag-football'
  | 'hockey'
  | 'ultimate'
  | 'dodgeball'
  | 'cornhole'
  | 'darts'
  | 'chess'
  | 'tabletop-rpg'
  | 'board-games'
  | 'poker'
  | 'disc-golf'
  | 'running'
  | 'curling';
export type SportSlug = KnownSport | (string & {});

/** Who the team needs, for co-ed rules. */
export type GenderNeeded = 'female' | 'male' | 'any';

export type SkillTier = 'rec' | 'intermediate' | 'comp';

export type OpeningStatus = 'open' | 'filled' | 'cancelled' | 'expired';

/** A gym, field, rink or court complex where games are played. */
export interface Facility {
  id: string;
  name: string;
  /** Court, field or rink within the facility, e.g. "Court 2". */
  area?: string | null;
  address?: string | null;
  city?: string | null;
  latitude: number;
  longitude: number;
  /** Run by a recognised league or rec department (shows the Verified League shield). */
  is_verified: boolean;
}

/** The league a team plays in: one division on one night, for a season. */
export interface LeagueSchedule {
  id: string;
  league_name: string;
  /** e.g. "Winter 2027" */
  season: string;
  /** 0 = Sunday … 6 = Saturday */
  day_of_week: number;
  /** Local time, "19:15" */
  start_time: string;
  /** e.g. "Co-Ed Rec" */
  division: string;
  skill_tier: SkillTier;
  facility_id: string;
  /** The league's own signup page. */
  source_url?: string | null;
}

/** A waiver players accept before they join. A league or rec center can attach its own. */
export interface Waiver {
  /** Changes whenever the wording changes; the claim records which version was accepted. */
  version: string;
  title: string;
  /** Plain text, shown in the join screen. */
  text?: string | null;
  /** The full document, when it lives on the league's site. */
  url?: string | null;
}

/** The organizer's public contact (a league office or rec desk, not a person's own number). */
export interface OpeningContact {
  /** e.g. "Westminster Rec Desk" */
  name?: string | null;
  phone?: string | null;
  email?: string | null;
  url?: string | null;
}

/** One opening: a sub spot, a roster spot or a pickup run. */
export interface SportOpening {
  id: string;
  opening_type: OpeningType;
  sport: SportSlug;
  /** e.g. "Co-Ed Rec" */
  division: string;
  /** 'all': open to every level (posted from Create Event). */
  skill_tier: SkillTier | 'all';
  /** e.g. "Spike Tyson — Need 1 Female Sub" */
  title: string;
  team_name?: string | null;
  gender_needed: GenderNeeded;
  /** Spots (or pickup places) offered, and how many are taken. */
  spots_total: number;
  spots_filled: number;
  /** 0 = free. In cents, e.g. 1000 = $10. */
  fee_cents: number;
  /** Kickoff, ISO 8601 with offset. */
  starts_at: string;
  facility: Facility;
  league?: LeagueSchedule | null;
  captain_handle?: string | null;
  tags?: string[];
  status: OpeningStatus;
  /** True when the signed-in player holds one of the spots. */
  claimed_by_me?: boolean;
  /** The poster's own photo for the card; when missing, the sport's stock photo is used. */
  photo_url?: string | null;
  /** Extra details from the poster, shown when joining. */
  notes?: string | null;
  /** The league's own waiver; when missing, SubLink's standard waiver is used. */
  waiver?: Waiver | null;
  contact?: OpeningContact | null;
  /** 'invite': Invite-Only, not listed for everyone (you see it as its poster or on its team). */
  visibility?: 'public' | 'invite';
  /** The community it was posted in, by handle without "c/" ("erie-runners"), if any. */
  community?: string | null;
  /** 18+ only: hidden from players 16-17 (guardian.go). */
  adults_only?: boolean;
  created_at: string;
  /** Once it's full (waitlist.go): how many wait, my place (0 = not waiting), my live offer. */
  waitlist?: Waitlist | null;
  /** A regulars' head start: until then only the team's regular subs can take it. */
  head_start_until?: string | null;
  /** I'm one of the team's regulars, during the head start. */
  first_dibs?: boolean;
  /** I posted it (the server's is_mine). */
  is_mine?: boolean;
  /** An urgent boost (Pro, pings.go): shown first with an Urgent badge until then. */
  boosted_until?: string | null;
}

/** A waitlist as a player sees it (waitlist.go). */
export interface Waitlist {
  count: number;
  /** 1 = next in line; 0 = not waiting. */
  position: number;
  /** Set while a spot is offered to me (15 minutes). */
  offerExpiresAt?: string | null;
}


/** The list's segment bar under OPEN SUB SPOTS & PICKUP RUNS. */
export type OpeningSegment = 'all' | 'sub' | 'pickup' | 'league' | 'tournament';

/** Everything Discover filters openings by. */
export interface OpeningFilterState {
  /** Search box: sports, facilities, leagues or #tags. */
  query: string;
  /** null = Any distance. */
  maxDistanceMeters: number | null;
  /** The day picked in Discover's Mon–Sun strip, as a local date "2027-01-12"; null = any day. */
  day: string | null;
  sport: KnownSport | 'all';
  gender: GenderNeeded;
  tier: SkillTier | 'all';
  segment: OpeningSegment;
}

/** GET /api/v1/sublink/openings */
export interface OpeningsResponse {
  openings: SportOpening[];
}

/** POST /api/v1/sublink/openings/:id/claim */
export interface ClaimResponse {
  opening: SportOpening;
}

/** Why a claim didn't go through. */
/**
 * waiver_changed: a waiver was updated after you read it (the server checks the version).
 * waiver_required: a waiver this opening needs wasn't accepted.
 */
export type ClaimErrorCode =
  | 'filled'
  | 'started'
  | 'own_opening'
  | 'waiver_changed'
  | 'waiver_required'
  /** Birth date (18+) or, for a Women's/Men's spot, gender needed first (details.go). */
  | 'details_required'
  | 'gender_mismatch'
  | 'under_18'
  /** Under 16, or 16-17 limits (guardian.go). */
  | 'under_16'
  | 'guardian_required'
  | 'guardian_pending'
  | 'guardian_waiver_pending'
  | 'adults_only'
  | 'adults_only_action'
  /** The team's regulars get it first until head_start_until (regulars.go). */
  | 'head_start'
  /** A spot the captain held for the players they invited (Find Players). */
  | 'invite_only'
  /** A plan limit (plans.go): how many spots a player can hold at once. */
  | 'quota_exceeded'
  /** Waitlist (waitlist.go). */
  | 'open'
  | 'closed'
  | 'already_in'
  | 'cannot_rejoin'
  | 'not_waiting'
  | 'not_signed_in'
  | 'network'
  | 'unknown';

/**
 * Where signing up stands on the city's page, from the server's weekly pull and daily check.
 * Missing or null: an older server, or the page doesn't say.
 */
export interface RegistrationInfo {
  registration_status?: 'open' | 'full' | 'waitlist' | 'closed' | 'not_open_yet' | 'broken' | null;
  /** "2027-02-26", the last day to register. */
  registration_deadline?: string | null;
  /** ISO 8601 */
  registration_checked_at?: string | null;
}

/**
 * A rec department's league, as the weekly rec-site pull lists it (GET /api/v1/sublink/leagues).
 * People sign up on the city's own page (`source_url`); it's never claimed in SubLink.
 * One row is one division on one night: a league with two nights comes as two.
 */
export interface LeagueSignup extends RegistrationInfo {
  id: string;
  league_name: string;
  /** e.g. "Spring 2027" */
  season: string;
  sport: SportSlug;
  /** e.g. "Men's Rec", "Co-Ed Intermediate · Free Agents" */
  division: string;
  skill_tier: SkillTier;
  /** 0 = Sunday … 6 = Saturday */
  day_of_week: number;
  /** Local time, "18:30" */
  start_time: string;
  /** "2027-03-16" */
  starts_on: string | null;
  ends_on: string | null;
  /** Registration fee in cents, as listed; null when the site shows none. */
  fee_cents: number | null;
  entry: 'team' | 'free_agent' | 'individual' | null;
  gender: 'coed' | 'men' | 'women' | null;
  city: string | null;
  source_url: string | null;
  /** Where it plays; null when the city didn't say. */
  facility: Facility | null;
  distance_m: number | null;
  /** Teams in this league looking for players (Need Players); 0 or missing for none. */
  team_openings?: number;
}

/** A rec center's open play or drop-in session (GET /api/v1/sublink/rec-pickups). */
export interface RecPickup extends RegistrationInfo {
  id: string;
  title: string;
  sport: SportSlug;
  /** ISO 8601 with offset */
  starts_at: string;
  ends_at: string;
  source_url: string | null;
  facility: Facility;
  distance_m: number | null;
}

/** GET /api/v1/sublink/leagues */
export interface LeaguesResponse {
  leagues: LeagueSignup[];
}

/** GET /api/v1/sublink/rec-pickups */
export interface RecPickupsResponse {
  pickups: RecPickup[];
}
