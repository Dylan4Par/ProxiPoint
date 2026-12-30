import Constants from 'expo-constants';
import type { AccountDetails } from '../lib/accountDetails';
import type { PlayerPrefs } from '../lib/playerPrefs';
import type { FindPlayersResult, FoundFlag } from '../lib/findPlayers';
import type { JoinAsk, TeamOpening } from '../lib/teamOpenings';
import type { History, Regular, RsvpResponse, TeamsHome } from '../lib/teamRsvp';
import type {
  ClaimErrorCode,
  ClaimResponse,
  LeagueSignup,
  LeaguesResponse,
  OpeningsResponse,
  RecPickup,
  RecPickupsResponse,
  SportOpening,
} from '../types/sublink';

/**
 * SubLink's API: /api/v1/sublink/... (contract in overwatchcore-ingest docs/sublink-mvp.md).
 *
 * Until the server has the openings endpoint, it answers 404; the app then shows no openings
 * (Discover says none are posted yet) rather than an error.
 */

const API_URL = process.env.EXPO_PUBLIC_API_URL || 'https://api.callsignsolutions.com';

/**
 * Called when an action answers "email_unconfirmed" (the sign-up code hasn't been entered): the
 * app opens the code sheet (DiscoverScreen sets it). The call itself still fails as usual.
 */
let onEmailUnconfirmed: (() => void) | null = null;
export function setEmailUnconfirmedHandler(fn: (() => void) | null): void {
  onEmailUnconfirmed = fn;
}

// Every call in this file goes through here, so a 403 "email_unconfirmed" from any of them asks
// for the code.
const fetch = async (input: string, init?: RequestInit): Promise<Response> => {
  const response = await globalThis.fetch(input, init);
  if (response.status === 403 && onEmailUnconfirmed) {
    response
      .clone()
      .json()
      .then((body: { error?: string }) => {
        if (body?.error === 'email_unconfirmed') onEmailUnconfirmed?.();
      })
      .catch(() => undefined);
  }
  return response;
};

/**
 * Sent with signed-in calls: the server keeps it with each waiver acceptance (overwatchcore-ingest
 * waiverrecords.go), so a record shows it was accepted in the app, and which version.
 */
const CLIENT = `app/${Constants.expoConfig?.version ?? 'unknown'}`;

function headers(token: string | null, json = false): Record<string, string> {
  return {
    'X-SubLink-Client': CLIENT,
    ...(json ? { 'Content-Type': 'application/json' } : {}),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

export class ClaimError extends Error {
  code: ClaimErrorCode;
  constructor(code: ClaimErrorCode, message?: string) {
    super(message ?? code);
    this.name = 'ClaimError';
    this.code = code;
  }
}

/** GET /api/v1/sublink/openings: open sub spots, roster spots and pickup runs near a point. */
export async function fetchOpenings(near: { latitude: number; longitude: number }, token: string | null): Promise<SportOpening[]> {
  const url = `${API_URL}/api/v1/sublink/openings?lat=${near.latitude}&lng=${near.longitude}`;
  const response = await fetch(url, { headers: headers(token) });
  // Not deployed yet: nothing to show, which isn't an error for the player.
  if (response.status === 404) return [];
  if (!response.ok) throw new Error(`openings: ${response.status}`);
  const body = (await response.json()) as OpeningsResponse;
  return body.openings ?? [];
}

/** How far the rec listings are fetched: Discover's distance filter narrows them on the phone. */
const REC_RADIUS_M = 200_000;

/**
 * GET /api/v1/sublink/leagues: rec-department league signups near a point (the League tab).
 * A server without the endpoint yet (404) means none, like the openings.
 */
export async function fetchLeagueSignups(near: { latitude: number; longitude: number }): Promise<LeagueSignup[]> {
  const url = `${API_URL}/api/v1/sublink/leagues?lat=${near.latitude}&lng=${near.longitude}&radius_m=${REC_RADIUS_M}`;
  const response = await fetch(url);
  if (response.status === 404) return [];
  if (!response.ok) throw new Error(`leagues: ${response.status}`);
  const body = (await response.json()) as LeaguesResponse;
  return body.leagues ?? [];
}

/** GET /api/v1/sublink/rec-pickups: rec centers' open play and drop-ins near a point (the Pickup tab). */
export async function fetchRecPickups(near: { latitude: number; longitude: number }): Promise<RecPickup[]> {
  const url = `${API_URL}/api/v1/sublink/rec-pickups?lat=${near.latitude}&lng=${near.longitude}&radius_m=${REC_RADIUS_M}`;
  const response = await fetch(url);
  if (response.status === 404) return [];
  if (!response.ok) throw new Error(`rec pickups: ${response.status}`);
  const body = (await response.json()) as RecPickupsResponse;
  return body.pickups ?? [];
}

/**
 * POST /api/v1/sublink/openings/:id/claim: take a spot. The server locks the opening while it
 * counts spots, so two people tapping at once can't both get the last one. Returns the opening as
 * it now stands.
 */
/**
 * Take a spot. `acceptWaivers` is the waiver versions ticked in the join screen (SubLink's if it
 * wasn't accepted before, and the opening's league waiver if it has one); the server records them
 * and checks nothing is missing (`waiver_required`) or out of date (`waiver_changed`).
 */
export async function claimOpening(id: string, acceptWaivers: string[], token: string | null): Promise<SportOpening> {
  if (!token) throw new ClaimError('not_signed_in');
  let response: Response;
  try {
    response = await fetch(`${API_URL}/api/v1/sublink/openings/${encodeURIComponent(id)}/claim`, {
      method: 'POST',
      headers: headers(token, true),
      body: JSON.stringify({ accept_waivers: acceptWaivers }),
    });
  } catch {
    throw new ClaimError('network');
  }
  const body = (await response.json().catch(() => ({}))) as Partial<ClaimResponse> & { error?: ClaimErrorCode };
  if (!response.ok || !body.opening) throw new ClaimError(body.error ?? 'unknown', `claim: ${response.status}`);
  return body.opening;
}

/**
 * The waitlist on a full opening (waitlist.go): join, leave, or pass a spot offered to me. Each
 * answers the opening as it now stands.
 */
export async function openingWaitlist(id: string, action: 'join' | 'leave' | 'pass', token: string | null): Promise<SportOpening> {
  if (!token) throw new ClaimError('not_signed_in');
  const path = action === 'pass' ? 'offer/pass' : 'waitlist';
  let response: Response;
  try {
    response = await fetch(`${API_URL}/api/v1/sublink/openings/${encodeURIComponent(id)}/${path}`, {
      method: action === 'leave' ? 'DELETE' : 'POST',
      headers: headers(token, true),
      body: '{}',
    });
  } catch {
    throw new ClaimError('network');
  }
  const body = (await response.json().catch(() => ({}))) as Partial<ClaimResponse> & { error?: ClaimErrorCode; message?: string };
  if (!response.ok || !body.opening) throw new ClaimError(body.error ?? 'unknown', body.message ?? `waitlist: ${response.status}`);
  return body.opening;
}

/** Words for a claim that didn't go through. */
export function claimErrorMessage(code: ClaimErrorCode): string {
  switch (code) {
    case 'filled':
      return 'Someone just took that spot.';
    case 'started':
      return 'That game has already started.';
    case 'own_opening':
      return "That's your own post.";
    case 'waiver_changed':
      return 'The waiver was just updated. Read it again and accept to join.';
    case 'waiver_required':
      return 'Accept the waiver to join.';
    case 'not_signed_in':
      return 'Sign in to claim a spot.';
    case 'details_required':
      return 'Add your date of birth (and your gender, for this spot) to take it.';
    case 'gender_mismatch':
      return 'This spot is for a different gender.';
    case 'under_18':
    case 'under_16':
      return 'SubLink is for players 16 and over.';
    case 'guardian_required':
      return 'Players under 18 need a parent or guardian to approve their account first.';
    case 'guardian_pending':
      return "Your parent or guardian hasn't approved your account yet. Ask them to check their email.";
    case 'guardian_waiver_pending':
      return 'This spot has its own waiver. We emailed your parent or guardian to co-sign it; you can take the spot once they do.';
    case 'adults_only':
      return 'This spot is for players 18 and over.';
    case 'adults_only_action':
      return 'Posting and starting teams is for players 18 and over.';
    case 'quota_exceeded':
      return "You're holding as many spots as your plan allows. Drop one, or wait until a game is played. Plans are on sublink.team.";
    case 'head_start':
      return "The team's regular subs get first dibs on this one for now. Check back soon.";
    case 'invite_only':
      return 'This spot is held for the players the captain invited.';
    case 'open':
      return "There's a spot open. Take it now.";
    case 'closed':
      return 'This one is closed.';
    case 'already_in':
      return "You're already in.";
    case 'cannot_rejoin':
      return "You left this one, so you can't take it again.";
    case 'not_waiting':
      return "You're not on this waitlist.";
    case 'network':
      return "Couldn't reach SubLink. Check your connection and try again.";
    default:
      return "Couldn't claim that spot. Try again.";
  }
}

/**
 * GET /api/v1/sublink/me/waivers: the waiver versions this account has accepted (in the app or on
 * sublink.team). Null when signed out or unreachable.
 */
export async function fetchMyWaivers(token: string | null): Promise<string[] | null> {
  if (!token) return null;
  try {
    const response = await fetch(`${API_URL}/api/v1/sublink/me/waivers`, { headers: headers(token) });
    if (!response.ok) return null;
    const body = (await response.json()) as { accepted?: { version: string }[] };
    return (body.accepted ?? []).map((a) => a.version);
  } catch {
    return null;
  }
}

// ---- Create Event (the + menu's Add Event) ----------------------------------------------------

/** A post that didn't go through, with the server's words when it gave some. */
export class PostEventError extends Error {}

async function authed(path: string, token: string | null, init: RequestInit = {}): Promise<Response> {
  if (!token) throw new PostEventError('Sign in to post an event.');
  try {
    return await fetch(`${API_URL}${path}`, {
      ...init,
      headers: { ...headers(token, true), ...((init.headers as Record<string, string>) ?? {}) },
    });
  } catch {
    throw new PostEventError("Couldn't reach SubLink. Check your connection and try again.");
  }
}

/** POST /api/v1/sublink/openings: post the event. Returns its id and share link. */
export async function postEvent(body: Record<string, unknown>, token: string | null): Promise<{ id: string; shareUrl: string }> {
  const response = await authed('/api/v1/sublink/openings', token, { method: 'POST', body: JSON.stringify(body) });
  const out = (await response.json().catch(() => ({}))) as { id?: string; shareUrl?: string; message?: string };
  if (response.status === 401) throw new PostEventError('Sign in to post an event.');
  if (!response.ok || !out.id) throw new PostEventError(out.message || "Couldn't post the event. Try again.");
  return { id: out.id, shareUrl: out.shareUrl || `https://sublink.team/o/${out.id}` };
}

/** GET /api/v1/sublink/openings/:id (signed in: also says whether it's yours). */
export async function fetchOpening(id: string, token: string | null): Promise<SportOpening | null> {
  const response = await fetch(`${API_URL}/api/v1/sublink/openings/${encodeURIComponent(id)}`, {
    headers: headers(token),
  });
  if (!response.ok) return null;
  const body = (await response.json().catch(() => ({}))) as { opening?: SportOpening };
  return body.opening ?? null;
}

/** A place to pick for an event: a SubLink facility (venueId) or one from the map search. */
export interface PlaceResult {
  venueId?: string;
  name: string;
  address: string;
  lat: number;
  lng: number;
  source: 'sublink' | 'osm';
}

/** GET /api/v1/sublink/places?q=: facilities and map places matching the words (signed in). */
export async function searchPlaces(q: string, token: string | null): Promise<PlaceResult[]> {
  const response = await authed(`/api/v1/sublink/places?q=${encodeURIComponent(q)}`, token);
  if (!response.ok) return [];
  const body = (await response.json().catch(() => ({}))) as { places?: PlaceResult[] };
  return body.places ?? [];
}

/** Your SubLink teams (from GET /api/v1/sublink/me/home), for Create Event's Community / Team row. */
export async function fetchMyTeams(token: string | null): Promise<Array<{ id: string; name: string; hasWaiver: boolean }>> {
  if (!token) return [];
  const response = await authed('/api/v1/sublink/me/home', token).catch(() => null);
  if (!response || !response.ok) return [];
  const body = (await response.json().catch(() => ({}))) as { teams?: Array<{ id: string; name: string; leagueWaiver?: unknown }> };
  return (body.teams ?? []).map((t) => ({ id: t.id, name: t.name, hasWaiver: !!t.leagueWaiver }));
}

// ---- Your details (birth date, gender, phone) -------------------------------------------------

/** A details save that didn't go through, with the server's words. */
export class DetailsError extends Error {}

/** GET /api/v1/sublink/me/details. Null when signed out or unreachable. */
export async function fetchMyDetails(token: string | null): Promise<AccountDetails | null> {
  if (!token) return null;
  try {
    const response = await fetch(`${API_URL}/api/v1/sublink/me/details`, { headers: headers(token) });
    if (!response.ok) return null;
    return (await response.json()) as AccountDetails;
  } catch {
    return null;
  }
}

/** PUT /api/v1/sublink/me/details: fields left out stay as they are. */
export async function saveMyDetails(
  body: { birthDate?: string; gender?: string; phone?: string },
  token: string | null,
): Promise<AccountDetails> {
  if (!token) throw new DetailsError('Sign in first.');
  let response: Response;
  try {
    response = await fetch(`${API_URL}/api/v1/sublink/me/details`, { method: 'PUT', headers: headers(token, true), body: JSON.stringify(body) });
  } catch {
    throw new DetailsError("Couldn't reach SubLink. Check your connection and try again.");
  }
  const out = (await response.json().catch(() => ({}))) as AccountDetails & { message?: string };
  if (!response.ok) throw new DetailsError(out.message || "Couldn't save that. Try again.");
  return out;
}

/** GET /api/v1/sublink/me/sharing: is "Help improve SubLink" on? Null when signed out or unreachable. */
export async function fetchSharing(token: string | null): Promise<boolean | null> {
  if (!token) return null;
  try {
    const response = await fetch(`${API_URL}/api/v1/sublink/me/sharing`, { headers: headers(token) });
    if (!response.ok) return null;
    const out = (await response.json()) as { shareActivity?: boolean };
    return out.shareActivity !== false;
  } catch {
    return null;
  }
}

/** PUT /api/v1/sublink/me/sharing. Off also removes your account from what's already recorded. */
export async function saveSharing(on: boolean, token: string | null): Promise<boolean> {
  if (!token) throw new DetailsError('Sign in first.');
  let response: Response;
  try {
    response = await fetch(`${API_URL}/api/v1/sublink/me/sharing`, {
      method: 'PUT',
      headers: headers(token, true),
      body: JSON.stringify({ shareActivity: on }),
    });
  } catch {
    throw new DetailsError("Couldn't reach SubLink. Check your connection and try again.");
  }
  const out = (await response.json().catch(() => ({}))) as { shareActivity?: boolean; message?: string };
  if (!response.ok) throw new DetailsError(out.message || "Couldn't save that. Try again.");
  return out.shareActivity !== false;
}

/**
 * POST /api/v1/sublink/me/guardian: a 16- or 17-year-old names their parent or guardian, who gets
 * an email to approve the account and co-sign SubLink's waiver. Returns the updated details.
 */
export async function setGuardian(email: string, token: string | null): Promise<AccountDetails> {
  if (!token) throw new DetailsError('Sign in first.');
  let response: Response;
  try {
    response = await fetch(`${API_URL}/api/v1/sublink/me/guardian`, {
      method: 'POST',
      headers: headers(token, true),
      body: JSON.stringify({ email: email.trim() }),
    });
  } catch {
    throw new DetailsError("Couldn't reach SubLink. Check your connection and try again.");
  }
  const out = (await response.json().catch(() => ({}))) as AccountDetails & { message?: string };
  if (!response.ok) throw new DetailsError(out.message || "Couldn't send that. Try again.");
  return out;
}

// ---- Teams tab (Teams Phase 1: RSVPs, season schedule, filling shortages) ---------------------

/** A Teams call that didn't go through, with the server's words. */
export class TeamsError extends Error {
  constructor(message: string, readonly code?: string) {
    super(message);
  }
}

async function teamsCall<T>(path: string, token: string | null, init: RequestInit = {}): Promise<T> {
  if (!token) throw new TeamsError('Sign in to see your teams.', 'signin');
  let response: Response;
  try {
    response = await fetch(`${API_URL}${path}`, {
      ...init,
      headers: { ...headers(token, !!init.body), ...((init.headers as Record<string, string>) ?? {}) },
    });
  } catch {
    throw new TeamsError("Couldn't reach SubLink. Check your connection and try again.");
  }
  const out = (await response.json().catch(() => ({}))) as T & { message?: string; error?: string };
  if (response.status === 401) throw new TeamsError('Sign in to see your teams.', 'signin');
  if (!response.ok) throw new TeamsError(out.message || 'Something went wrong. Try again.', out.error);
  return out;
}

/** GET /me/openings "requests": sub requests I was told about and can still take. */
export async function fetchMySubRequests(token: string | null): Promise<SportOpening[]> {
  const out = await teamsCall<{ requests?: SportOpening[] }>('/api/v1/sublink/me/openings', token);
  return out.requests ?? [];
}

/** GET /api/v1/sublink/me/home: your teams and their upcoming games, with RSVPs. */
export async function fetchTeamsHome(token: string | null): Promise<TeamsHome> {
  const out = await teamsCall<Partial<TeamsHome>>('/api/v1/sublink/me/home', token);
  return { teams: out.teams ?? [], games: out.games ?? [] };
}

/** PUT .../games/:gid/rsvp: answer In / Out / Maybe, or null to clear. */
export async function saveRsvp(teamId: string, gameId: string, response: RsvpResponse | null, token: string | null): Promise<void> {
  await teamsCall(`/api/v1/sublink/teams/${encodeURIComponent(teamId)}/games/${encodeURIComponent(gameId)}/rsvp`, token, {
    method: 'PUT',
    body: JSON.stringify({ response: response ?? '' }),
  });
}

/** POST .../games/:gid/ask (captains): email everyone who hasn't answered. Returns how many. */
export async function askForRsvps(teamId: string, gameId: string, token: string | null): Promise<number> {
  const out = await teamsCall<{ sent?: number }>(
    `/api/v1/sublink/teams/${encodeURIComponent(teamId)}/games/${encodeURIComponent(gameId)}/ask`,
    token,
    { method: 'POST', body: '{}' },
  );
  return out.sent ?? 0;
}

/** POST .../teams/:id/schedule (captains): a weekly game for N weeks. */
export async function addSeason(
  teamId: string,
  season: { firstDate: string; time: string; weeks: number; location: string },
  token: string | null,
): Promise<{ added: number; skipped: number }> {
  const out = await teamsCall<{ added?: number; skipped?: number }>(`/api/v1/sublink/teams/${encodeURIComponent(teamId)}/schedule`, token, {
    method: 'POST',
    body: JSON.stringify(season),
  });
  return { added: out.added ?? 0, skipped: out.skipped ?? 0 };
}

/** POST .../games/:gid/sub (captains): turn a shortage into a sub request on Discover and the map. */
export async function postTeamSub(
  teamId: string,
  gameId: string,
  body: { spots: number; gender: 'any' | 'female' | 'male'; level: 'rec' | 'intermediate' | 'comp'; note: string; place: PlaceResult; headStartMin?: number },
  token: string | null,
): Promise<void> {
  const { place, ...rest } = body;
  await teamsCall(`/api/v1/sublink/teams/${encodeURIComponent(teamId)}/games/${encodeURIComponent(gameId)}/sub`, token, {
    method: 'POST',
    body: JSON.stringify({
      ...rest,
      feeCents: 0,
      meetDetails: '',
      place: { venueId: place.venueId ?? '', name: place.name, address: place.address, lat: place.lat, lng: place.lng },
    }),
  });
}

// ---- Push tokens (the server's push.go) --------------------------------------------------------

/** PUT /api/v1/sublink/me/push-token: this phone gets SubLink's notifications for this account. */
export async function savePushToken(pushToken: string, platform: 'ios' | 'android', token: string | null): Promise<void> {
  if (!token) return;
  const response = await fetch(`${API_URL}/api/v1/sublink/me/push-token`, {
    method: 'PUT',
    headers: headers(token, true),
    body: JSON.stringify({ token: pushToken, platform }),
  });
  if (!response.ok && response.status !== 404) throw new Error(`push token: ${response.status}`);
}

/** POST /me/push-test: the server sends "SubLink test" to each of my phones and says what happened. */
export async function sendPushTest(token: string | null): Promise<{ devices: Array<{ platform: string; token: string; sent: boolean; result: string }>; pushOff?: boolean }> {
  return teamsCall('/api/v1/sublink/me/push-test', token, { method: 'POST' });
}

/** DELETE /api/v1/sublink/me/push-token: signing out on this phone. */
export async function dropPushToken(pushToken: string, token: string | null): Promise<void> {
  if (!token) return;
  await fetch(`${API_URL}/api/v1/sublink/me/push-token`, {
    method: 'DELETE',
    headers: headers(token, true),
    body: JSON.stringify({ token: pushToken }),
  }).catch(() => undefined);
}

// ---- Teams Phase 2: game waitlists, records, regulars ------------------------------------------

/** A full team game's waitlist: join, leave, pass an offer, or take it (answers In). */
export async function gameWaitlist(teamId: string, gameId: string, action: 'join' | 'leave' | 'pass' | 'accept', token: string | null): Promise<void> {
  const base = `/api/v1/sublink/teams/${encodeURIComponent(teamId)}/games/${encodeURIComponent(gameId)}`;
  const path = action === 'pass' ? '/offer/pass' : action === 'accept' ? '/offer/accept' : '/waitlist';
  await teamsCall(base + path, token, { method: action === 'leave' ? 'DELETE' : 'POST', body: '{}' });
}

/** GET /teams/:id members with records: captains get everyone's, a player their own. */
export async function fetchTeamRecords(
  teamId: string,
  token: string | null,
): Promise<Array<{ userId: string; name: string; role?: string; isMe: boolean; history?: History }>> {
  const out = await teamsCall<{ members?: Array<{ userId: string; name: string; role?: string; isMe: boolean; history?: History }> }>(
    `/api/v1/sublink/teams/${encodeURIComponent(teamId)}`,
    token,
  );
  return out.members ?? [];
}

/** Captains: the team's regular subs and past subs to add. */
export async function fetchRegulars(teamId: string, token: string | null): Promise<{ regulars: Regular[]; pastSubs: Regular[] }> {
  const out = await teamsCall<{ regulars?: Regular[]; pastSubs?: Regular[] }>(`/api/v1/sublink/teams/${encodeURIComponent(teamId)}/regulars`, token);
  return { regulars: out.regulars ?? [], pastSubs: out.pastSubs ?? [] };
}

/** Captains: add a past sub as a regular, or remove one. Answers the new lists. */
export async function changeRegular(teamId: string, userId: string, add: boolean, token: string | null): Promise<{ regulars: Regular[]; pastSubs: Regular[] }> {
  const base = `/api/v1/sublink/teams/${encodeURIComponent(teamId)}/regulars`;
  const out = await teamsCall<{ regulars?: Regular[]; pastSubs?: Regular[] }>(
    add ? base : `${base}/${encodeURIComponent(userId)}`,
    token,
    add ? { method: 'POST', body: JSON.stringify({ userId }) } : { method: 'DELETE' },
  );
  return { regulars: out.regulars ?? [], pastSubs: out.pastSubs ?? [] };
}

// ---- Need Players (the server's teamopenings.go) -------------------------------------------------

/** GET /team-openings: teams looking for players near a point (signed out too). */
export async function fetchTeamOpenings(center: { latitude: number; longitude: number } | null, token: string | null): Promise<TeamOpening[]> {
  const q = center ? `?lat=${center.latitude}&lng=${center.longitude}&radius_m=80000` : '';
  // Signed out (looking around) works too: the token only adds my own request's status.
  const res = await fetch(`${API_URL}/api/v1/sublink/team-openings${q}`, { headers: headers(token) });
  if (!res.ok) throw new TeamsError('Couldn’t load teams looking for players.');
  const out = (await res.json().catch(() => ({}))) as { openings?: TeamOpening[] };
  return out.openings ?? [];
}

/** POST /team-openings/:id/request: ask to join (the captains approve). */
export async function askToJoinTeam(openingId: string, note: string, token: string | null): Promise<void> {
  await teamsCall(`/api/v1/sublink/team-openings/${encodeURIComponent(openingId)}/request`, token, {
    method: 'POST',
    body: JSON.stringify({ note }),
  });
}

/** DELETE /team-openings/:id/request: take my request back. */
export async function withdrawJoinAsk(openingId: string, token: string | null): Promise<void> {
  await teamsCall(`/api/v1/sublink/team-openings/${encodeURIComponent(openingId)}/request`, token, { method: 'DELETE' });
}

/** GET /teams/:id/need-players: the team's open request and who asked to join (captains). */
export async function fetchNeedPlayers(teamId: string, token: string | null): Promise<{ opening: TeamOpening | null; requests: JoinAsk[] }> {
  const out = await teamsCall<{ opening?: TeamOpening | null; requests?: JoinAsk[] }>(
    `/api/v1/sublink/teams/${encodeURIComponent(teamId)}/need-players`,
    token,
  );
  return { opening: out.opening ?? null, requests: out.requests ?? [] };
}

/** POST /teams/:id/join-requests/:rid/approve|decline. "joined": on the roster now. */
export async function decideJoinAsk(teamId: string, requestId: string, approve: boolean, token: string | null): Promise<'joined' | 'approved' | 'declined'> {
  const out = await teamsCall<{ status: 'joined' | 'approved' | 'declined' }>(
    `/api/v1/sublink/teams/${encodeURIComponent(teamId)}/join-requests/${encodeURIComponent(requestId)}/${approve ? 'approve' : 'decline'}`,
    token,
    { method: 'POST' },
  );
  return out.status;
}

// ---- Find Players (the server's findplayers.go) -------------------------------------------------

export interface FindPlayersQuery {
  list: 'subs' | 'agents';
  day: number | null;
  withinM: number | null;
  level: 'rec' | 'intermediate' | 'comp' | null;
  position: string | null;
  clean: boolean;
}

/** GET .../teams/:id/players: captains search for subs or full-season free agents. */
export async function findPlayers(teamId: string, q: FindPlayersQuery, token: string | null): Promise<FindPlayersResult> {
  const params = new URLSearchParams({ list: q.list });
  if (q.day != null) params.set('day', String(q.day));
  if (q.withinM) params.set('withinM', String(Math.round(q.withinM)));
  if (q.level) params.set('level', q.level);
  if (q.position) params.set('position', q.position);
  if (q.clean) params.set('clean', '1');
  const out = await teamsCall<Partial<FindPlayersResult>>(
    `/api/v1/sublink/teams/${encodeURIComponent(teamId)}/players?${params.toString()}`,
    token,
  );
  return {
    team: out.team as FindPlayersResult['team'],
    list: out.list ?? q.list,
    players: out.players ?? [],
    positions: out.positions ?? [],
  };
}

/** POST .../games/:gid/invite: hold a spot for a player for holdHours. */
export async function invitePlayer(teamId: string, gameId: string, userId: string, holdHours: number, token: string | null): Promise<{ expiresAt: string }> {
  return teamsCall(`/api/v1/sublink/teams/${encodeURIComponent(teamId)}/games/${encodeURIComponent(gameId)}/invite`, token, {
    method: 'POST',
    body: JSON.stringify({ userId, holdHours }),
  });
}

/** DELETE .../games/:gid/invite/:uid: take an invite back. */
export async function cancelInvite(teamId: string, gameId: string, userId: string, token: string | null): Promise<void> {
  await teamsCall(
    `/api/v1/sublink/teams/${encodeURIComponent(teamId)}/games/${encodeURIComponent(gameId)}/invite/${encodeURIComponent(userId)}`,
    token,
    { method: 'DELETE' },
  );
}

/** POST .../teams/:id/flags: flag a player who played for or with the team (captains see it). */
export async function flagPlayer(teamId: string, userId: string, reason: FoundFlag['reason'], note: string, token: string | null): Promise<void> {
  await teamsCall(`/api/v1/sublink/teams/${encodeURIComponent(teamId)}/flags`, token, {
    method: 'POST',
    body: JSON.stringify({ userId, reason, note }),
  });
}

/** DELETE .../teams/:id/flags/:fid: clear this team's flag. */
export async function clearFlag(teamId: string, flagId: string, token: string | null): Promise<void> {
  await teamsCall(`/api/v1/sublink/teams/${encodeURIComponent(teamId)}/flags/${encodeURIComponent(flagId)}`, token, { method: 'DELETE' });
}

// ---- Teams Phase 3: plans and boosts (the server's plans.go, pings.go) -------------------------

/** GET /me/plan. The app shows the plan; it's bought and managed on sublink.team. */
export interface PlanView {
  plan: 'free' | 'pro';
  paid: boolean;
  plansOn: boolean;
  limits: {
    claims: number;
    requests: number;
    teams: number;
    boostsPerMonth: number;
    smsPerMonth: number;
    pings: number;
    events?: number;
    eventMaxSpots?: number;
  };
  usage: { claims: number; requests: number; teams: number; boosts: number; sms: number; events?: number };
  renewsAt?: string;
  cancelsAtEnd?: boolean;
  status?: string;
}

export async function fetchPlan(token: string | null): Promise<PlanView | null> {
  if (!token) return null;
  return teamsCall<PlanView>('/api/v1/sublink/me/plan', token).catch(() => null);
}

/** POST /openings/:id/boost (Pro captains): 12 hours on top, with an Urgent badge. Returns the words to show. */
export async function boostOpening(id: string, token: string | null): Promise<string> {
  const out = await teamsCall<{ message?: string }>(`/api/v1/sublink/openings/${encodeURIComponent(id)}/boost`, token, {
    method: 'POST',
    body: '{}',
  });
  return out.message ?? 'Boosted.';
}

/**
 * GET /api/v1/sublink/me/prefs: your sports, travel distance and sub alert settings as the server
 * keeps them (the same ones sublink.team/me edits). null when it can't be reached.
 */
export async function fetchPlayerPrefs(token: string): Promise<PlayerPrefs | null> {
  try {
    const res = await fetch(`${API_URL}/api/v1/sublink/me/prefs`, { headers: headers(token) });
    if (!res.ok) return null;
    const body = (await res.json()) as { prefs?: PlayerPrefs };
    return body.prefs ?? null;
  } catch {
    return null;
  }
}

/** PUT /api/v1/sublink/me/prefs: replace them all. True when the server saved them. */
export async function savePlayerPrefs(token: string, prefs: PlayerPrefs): Promise<boolean> {
  try {
    const res = await fetch(`${API_URL}/api/v1/sublink/me/prefs`, {
      method: 'PUT',
      headers: headers(token, true),
      body: JSON.stringify({
        ...prefs,
        // The server allows 1–80 km.
        radiusM: Math.min(80_000, Math.max(1_000, Math.round(prefs.radiusM))),
        windows: prefs.windows.map(({ days, start, end }) => ({ days, start, end })),
      }),
    });
    return res.ok;
  } catch {
    return false;
  }
}
