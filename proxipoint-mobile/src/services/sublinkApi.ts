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
  const response = await fetch(url, { headers: token ? { Authorization: `Bearer ${token}` } : {} });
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
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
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
    const response = await fetch(`${API_URL}/api/v1/sublink/me/waivers`, { headers: { Authorization: `Bearer ${token}` } });
    if (!response.ok) return null;
    const body = (await response.json()) as { accepted?: { version: string }[] };
    return (body.accepted ?? []).map((a) => a.version);
  } catch {
    return null;
  }
}
