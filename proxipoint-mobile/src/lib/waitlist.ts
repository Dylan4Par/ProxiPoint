/**
 * Waitlists and 15-minute offers (SubLink Teams Phase 2, the server's waitlist.go): the words and
 * small rules the join sheet and the Teams tab share.
 */
import type { SportOpening, Waitlist } from '../types/sublink';

/** A live offer to me, or null. */
export function liveOffer(wl: Waitlist | null | undefined, now: number): string | null {
  const at = wl?.offerExpiresAt;
  return at && Date.parse(at) > now ? at : null;
}

/** "14:05" left on an offer (never below 0:00). */
export function offerClock(expiresAt: string, now: number): string {
  const left = Math.max(0, Date.parse(expiresAt) - now);
  const m = Math.floor(left / 60000);
  const s = Math.floor(left / 1000) % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

/** "You're next in line" / "You're number 3 in line" / "2 players waiting". */
export function waitlistLine(wl: Waitlist | null | undefined): string {
  if (!wl) return '';
  if (wl.position === 1) return "You're next in line.";
  if (wl.position > 1) return `You're number ${wl.position} in line.`;
  if (wl.count === 1) return '1 player waiting.';
  return wl.count ? `${wl.count} players waiting.` : 'Nobody waiting yet.';
}

/** Where an opening stands for me: take it, it's offered to me, join or on the waitlist, regulars first. */
export type JoinState = 'in' | 'offer' | 'regulars_first' | 'waitlist_join' | 'waitlist_on' | 'open';

export function joinState(o: SportOpening, now: number): JoinState {
  if (o.claimed_by_me) return 'in';
  if (liveOffer(o.waitlist, now)) return 'offer';
  const full = o.status === 'filled' || o.spots_total - o.spots_filled <= 0;
  if (full) return o.waitlist?.position ? 'waitlist_on' : 'waitlist_join';
  if (o.head_start_until && !o.first_dibs && Date.parse(o.head_start_until) > now) return 'regulars_first';
  return 'open';
}

/** "7:15 PM" in the phone's time zone. */
export function clockAt(iso: string): string {
  const d = new Date(iso);
  const h = d.getHours();
  return `${h % 12 === 0 ? 12 : h % 12}:${String(d.getMinutes()).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`;
}
