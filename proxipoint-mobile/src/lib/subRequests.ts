/**
 * Sub requests for me (the server's /me/openings "requests"): ones a notification told me about,
 * first dibs as a regular, or a spot held for me. The Teams tab shows how many are new.
 */

/** How many of these I haven't seen on the Teams page yet. */
export function unseenCount(ids: string[], seen: string[]): number {
  const s = new Set(seen);
  return ids.filter((id) => !s.has(id)).length;
}

/** Seen ids to keep: the ones still listed (so the saved list doesn't grow forever). */
export function keepSeen(seen: string[], ids: string[]): string[] {
  const live = new Set(ids);
  return seen.filter((id) => live.has(id));
}

/** Notification data that's about a sub request (refresh the list when one arrives). */
export function isSubRequestPush(data: Record<string, unknown> | null | undefined): boolean {
  if (!data || typeof data.openingId !== 'string' || !data.openingId) return false;
  const kind = data.kind;
  return kind === 'opening' || kind === 'first_dibs' || kind === 'offer';
}
