import type { Channel, ChannelPost } from './channels';
import { dayLabel, isLive, spotsLeft } from './sublinkOpenings';
import type { SportOpening } from '../types/sublink';

/**
 * SubLink's Community feed: which badge a post wears, the filter pills (All Posts, Subs Needed,
 * Happening Now, Tournaments, Casual & Social), search, and which communities are live.
 */

export type FeedFilter = 'all' | 'subs' | 'live' | 'tournaments' | 'social';

export const FEED_FILTERS: Array<{ id: FeedFilter; label: string }> = [
  { id: 'all', label: 'All Posts' },
  { id: 'subs', label: 'Subs Needed' },
  { id: 'live', label: 'Happening Now' },
  { id: 'tournaments', label: 'Tournaments' },
  { id: 'social', label: 'Casual & Social' },
];

/** sub: a sub spot open; roster / pickup: a linked league roster or pickup run; live; tournament. */
export type PostTone = 'sub' | 'roster' | 'pickup' | 'live' | 'tournament';

const TOURNAMENT = /\b(tournament|bracket|playoffs?|championship|open\s+(is\s+)?underway)\b/i;

/** True when a post is about a tournament (its words say so). */
export function isTournament(post: Pick<ChannelPost, 'body'>): boolean {
  return TOURNAMENT.test(post.body);
}

/** True while a heads-up post is still pinned (going on now). */
export function isHappening(post: Pick<ChannelPost, 'kind' | 'pinnedUntil'>, now: number): boolean {
  return post.kind === 'heads_up' && !!post.pinnedUntil && Date.parse(post.pinnedUntil) > now;
}

/** The opening a post links to, while it's still open (or you're in it). */
export function linkedOpening(post: Pick<ChannelPost, 'openingId'>, openings: Map<string, SportOpening>, now: number): SportOpening | null {
  const o = post.openingId ? openings.get(post.openingId) : undefined;
  return o && isLive(o, now) ? o : null;
}

/**
 * The badge at the top right of a post, most pressing first: a linked sub spot ("SUB NEEDED
 * TONIGHT"), roster ("ROSTER SPOT OPEN") or pickup run ("PICKUP RUN TMRW"); a heads-up going on now
 * ("HAPPENING NOW"); a tournament ("TOURNAMENT"); or none.
 */
export function postBadge(
  post: ChannelPost,
  openings: Map<string, SportOpening>,
  now: number,
): { tone: PostTone; label: string } | null {
  const o = linkedOpening(post, openings, now);
  if (o) {
    const when = dayLabel(o.starts_at, now);
    if (o.opening_type === 'free_agent_roster') return { tone: 'roster', label: spotsLeft(o) ? 'ROSTER SPOT OPEN' : 'ROSTER FULL' };
    if (o.opening_type === 'pickup') return { tone: 'pickup', label: `PICKUP RUN ${when}` };
    if (o.opening_type === 'clinic') return { tone: 'pickup', label: `CLINIC ${when}` };
    return { tone: 'sub', label: spotsLeft(o) ? `SUB NEEDED ${when}` : 'SUB SPOT FILLED' };
  }
  if (isHappening(post, now)) return { tone: 'live', label: 'HAPPENING NOW' };
  if (isTournament(post)) return { tone: 'tournament', label: 'TOURNAMENT' };
  return null;
}

/** Does this post belong under the filter pill? */
export function inFilter(post: ChannelPost, filter: FeedFilter, openings: Map<string, SportOpening>, now: number): boolean {
  if (filter === 'all') return true;
  const o = linkedOpening(post, openings, now);
  const sub = !!o && (o.opening_type === 'sub' || o.opening_type === 'urgent_sub') && spotsLeft(o) > 0;
  if (filter === 'subs') return sub;
  if (filter === 'live') return isHappening(post, now);
  if (filter === 'tournaments') return isTournament(post);
  // Casual & social: everything that isn't a sub, roster or pickup call or a tournament.
  return !o && !isTournament(post);
}

/** How many posts each pill would show ("Subs Needed (8)"). */
export function filterCounts(posts: ChannelPost[], openings: Map<string, SportOpening>, now: number): Record<FeedFilter, number> {
  const out = { all: 0, subs: 0, live: 0, tournaments: 0, social: 0 } as Record<FeedFilter, number>;
  for (const p of posts) for (const f of FEED_FILTERS) if (inFilter(p, f.id, openings, now)) out[f.id] += 1;
  return out;
}

/** Search communities and posts: the words, the poster, and the community's name or handle. */
export function matchesSearch(post: ChannelPost, channel: Channel | null, query: string): boolean {
  const q = query.trim().toLowerCase().replace(/^[#@]/, '');
  if (!q) return true;
  const hay = [post.body, post.author, channel?.name, channel?.handle, post.place?.label, ...(channel?.tags ?? [])];
  return hay.some((h) => h?.toLowerCase().includes(q));
}

export function communityMatches(channel: Channel, query: string): boolean {
  const q = query.trim().toLowerCase().replace(/^[#@]/, '');
  return !q || [channel.name, channel.handle, ...channel.tags].some((h) => h.toLowerCase().replace(/^#/, '').includes(q));
}

/** Communities with a post going on now (they wear LIVE in the row at the top). */
export function liveCommunities(posts: ChannelPost[], now: number): Set<string> {
  return new Set(posts.filter((p) => isHappening(p, now)).map((p) => p.channelId));
}

/** A community's sport, for its round icon (from its main #tag), or null for others. */
const TAG_SPORT: Record<string, string> = {
  '#pickleball': 'pickleball',
  '#volleyball': 'volleyball',
  '#soccer': 'soccer',
  '#basketball': 'basketball',
  '#softball': 'softball',
  '#kickball': 'kickball',
  '#hockey': 'hockey',
  '#ultimate': 'ultimate',
  '#dodgeball': 'dodgeball',
  '#cornhole': 'cornhole',
  '#darts': 'darts',
  '#chess': 'chess',
  '#boardgames': 'board-games',
  '#trivia': 'board-games',
  '#poker': 'poker',
  '#discgolf': 'disc-golf',
  '#running': 'running',
  '#curling': 'curling',
};
export function communitySport(channel: Pick<Channel, 'tags'>): string | null {
  for (const t of channel.tags) {
    const s = TAG_SPORT[t.toLowerCase()];
    if (s) return s;
  }
  return null;
}
