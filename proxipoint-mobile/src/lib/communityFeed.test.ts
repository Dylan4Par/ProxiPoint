import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  communityMatches,
  communitySport,
  filterCounts,
  inFilter,
  isTournament,
  liveCommunities,
  matchesSearch,
  postBadge,
} from './communityFeed';
import type { Channel, ChannelPost } from './channels';
import type { SportOpening } from '../types/sublink';

// 5:30 PM local, Tue Jan 12 2027.
const NOW = new Date(2027, 0, 12, 17, 30).getTime();
const at = (h: number, m = 0, days = 0) => new Date(2027, 0, 12 + days, h, m).toISOString();

const post = (over: Partial<ChannelPost> = {}): ChannelPost => ({
  id: 'p',
  channelId: 'c1',
  author: '@poster',
  body: 'Courts are open tonight.',
  createdAt: at(17),
  upvotes: 0,
  voted: false,
  ...over,
});

const opening = (over: Partial<SportOpening> = {}): SportOpening =>
  ({
    id: 'o1',
    opening_type: 'sub',
    sport: 'soccer',
    title: 'Need a keeper',
    starts_at: at(21),
    spots_total: 1,
    spots_filled: 0,
    status: 'open',
    gender_needed: 'any',
    skill_tier: 'rec',
    fee_cents: 0,
    facility: { id: 'f', name: 'WSC', latitude: 0, longitude: 0, is_verified: true },
    created_at: at(12),
    ...over,
  }) as SportOpening;

const OPENINGS = new Map<string, SportOpening>([
  ['o1', opening()],
  ['o2', opening({ id: 'o2', opening_type: 'pickup', starts_at: at(18, 30, 1), spots_total: 12, spots_filled: 6 })],
  ['o3', opening({ id: 'o3', opening_type: 'free_agent_roster', starts_at: at(19, 0, 14), spots_total: 3 })],
  ['gone', opening({ id: 'gone', starts_at: at(9) })], // this morning: over
]);

const SUB = post({ id: 'sub', openingId: 'o1' });
const PICKUP = post({ id: 'pick', openingId: 'o2' });
const ROSTER = post({ id: 'roster', openingId: 'o3' });
const LIVE = post({ id: 'live', channelId: 'c2', kind: 'heads_up', pinnedUntil: at(20), body: 'Round 4 picture round now.' });
const TOURNEY = post({ id: 'tour', body: '9-Ball tournament underway, winners side down to 16.' });
const OLD_SUB = post({ id: 'old', openingId: 'gone' });
const CHAT = post({ id: 'chat' });

test('badges, most pressing first', () => {
  assert.deepEqual(postBadge(SUB, OPENINGS, NOW), { tone: 'sub', label: 'SUB NEEDED TONIGHT' });
  assert.deepEqual(postBadge(PICKUP, OPENINGS, NOW), { tone: 'pickup', label: 'PICKUP RUN TMRW' });
  assert.deepEqual(postBadge(ROSTER, OPENINGS, NOW), { tone: 'roster', label: 'ROSTER SPOT OPEN' });
  assert.deepEqual(postBadge(LIVE, OPENINGS, NOW), { tone: 'live', label: 'HAPPENING NOW' });
  assert.deepEqual(postBadge(TOURNEY, OPENINGS, NOW), { tone: 'tournament', label: 'TOURNAMENT' });
  assert.equal(postBadge(OLD_SUB, OPENINGS, NOW), null); // the game's over
  assert.equal(postBadge(CHAT, OPENINGS, NOW), null);
  assert.equal(postBadge({ ...LIVE, pinnedUntil: at(17) }, OPENINGS, NOW), null); // no longer pinned
  const filled = new Map(OPENINGS).set('o1', opening({ spots_filled: 1 }));
  assert.deepEqual(postBadge(SUB, filled, NOW), { tone: 'sub', label: 'SUB SPOT FILLED' });
});

test('filter pills and their counts', () => {
  const all = [SUB, PICKUP, ROSTER, LIVE, TOURNEY, OLD_SUB, CHAT];
  assert.deepEqual(
    all.filter((p) => inFilter(p, 'subs', OPENINGS, NOW)).map((p) => p.id),
    ['sub'],
  );
  assert.deepEqual(filterCounts(all, OPENINGS, NOW), { all: 7, subs: 1, live: 1, tournaments: 1, social: 3 });
  // Casual & social: the live trivia round, the expired sub's post, and plain chat.
  assert.deepEqual(
    all.filter((p) => inFilter(p, 'social', OPENINGS, NOW)).map((p) => p.id),
    ['live', 'old', 'chat'],
  );
  assert.equal(isTournament(post({ body: 'Playoffs start Sunday' })), true);
  assert.equal(isTournament(post({ body: 'Open play at 6' })), false);
});

test('search, live communities, community sport icons', () => {
  const ch: Channel = { id: 'c1', name: 'Front Range Pool', handle: 'c/fr-pool', description: '', tags: ['#Billiards'], memberCount: 1, joined: true };
  assert.equal(matchesSearch(TOURNEY, ch, '9-ball'), true);
  assert.equal(matchesSearch(TOURNEY, ch, 'fr-pool'), true);
  assert.equal(matchesSearch(TOURNEY, ch, '#billiards'), true);
  assert.equal(matchesSearch(TOURNEY, ch, 'curling'), false);
  assert.equal(communityMatches(ch, 'pool'), true);
  assert.equal(communityMatches(ch, 'billiards'), true);
  assert.deepEqual([...liveCommunities([SUB, LIVE, CHAT], NOW)], ['c2']);
  assert.equal(communitySport({ tags: ['#Pickleball'] }), 'pickleball');
  assert.equal(communitySport({ tags: ['#TriviaNight', '#Trivia'] }), 'board-games');
  assert.equal(communitySport({ tags: ['#LiveMusic'] }), null);
});
