import { sampleOpenings } from '../lib/sampleOpenings';
import { withClaim } from '../lib/sublinkOpenings';
import type { ClaimErrorCode, ClaimResponse, OpeningsResponse, SportOpening } from '../types/sublink';

/**
 * SubLink's API: /api/v1/sublink/...
 *
 * The backend for these isn't built yet. Until it is, the app runs on sample data
 * (src/lib/sampleOpenings.ts). Set EXPO_PUBLIC_SUBLINK_SAMPLE_DATA=false in .env.local to use the
 * real endpoints once they're deployed.
 */

const API_URL = process.env.EXPO_PUBLIC_API_URL || 'https://api.callsignsolutions.com';

export const USES_SAMPLE_DATA = process.env.EXPO_PUBLIC_SUBLINK_SAMPLE_DATA !== 'false';

export class ClaimError extends Error {
  code: ClaimErrorCode;
  constructor(code: ClaimErrorCode, message?: string) {
    super(message ?? code);
    this.name = 'ClaimError';
    this.code = code;
  }
}

// Sample mode keeps its own copy so claims stick until the app restarts.
let sample: SportOpening[] | null = null;
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** GET /api/v1/sublink/openings: open sub spots, roster spots and pickup runs near a point. */
export async function fetchOpenings(near: { latitude: number; longitude: number }, token: string | null): Promise<SportOpening[]> {
  if (USES_SAMPLE_DATA) {
    sample ??= sampleOpenings();
    await wait(250);
    return sample;
  }
  const url = `${API_URL}/api/v1/sublink/openings?lat=${near.latitude}&lng=${near.longitude}`;
  const response = await fetch(url, { headers: token ? { Authorization: `Bearer ${token}` } : {} });
  if (!response.ok) throw new Error(`openings: ${response.status}`);
  const body = (await response.json()) as OpeningsResponse;
  return body.openings ?? [];
}

/**
 * POST /api/v1/sublink/openings/:id/claim: take a spot. The server locks the opening while it
 * counts spots, so two people tapping at once can't both get the last one. Returns the opening as
 * it now stands.
 */
/** Take a spot, recording which waiver version the player accepted (`waiver_version`). */
export async function claimOpening(id: string, waiverVersion: string, token: string | null): Promise<SportOpening> {
  if (USES_SAMPLE_DATA) {
    await wait(600);
    sample ??= sampleOpenings();
    const i = sample.findIndex((o) => o.id === id);
    if (i < 0) throw new ClaimError('unknown');
    const o = sample[i];
    if (o.spots_filled >= o.spots_total) throw new ClaimError('filled');
    if (Date.parse(o.starts_at) <= Date.now()) throw new ClaimError('started');
    sample[i] = withClaim(o);
    return sample[i];
  }
  if (!token) throw new ClaimError('not_signed_in');
  let response: Response;
  try {
    response = await fetch(`${API_URL}/api/v1/sublink/openings/${encodeURIComponent(id)}/claim`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ waiver_version: waiverVersion }),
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
    case 'not_signed_in':
      return 'Sign in to claim a spot.';
    case 'network':
      return "Couldn't reach SubLink. Check your connection and try again.";
    default:
      return "Couldn't claim that spot. Try again.";
  }
}
