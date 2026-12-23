import Constants from 'expo-constants';
import type { AccountDetails } from '../lib/accountDetails';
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
