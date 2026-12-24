import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  historyLine,
  regularLine,
  canAnswer,
  headcountFill,
  headcountLabel,
  joinLink,
  nextGames,
  restLabel,
  shortagePrefill,
  shortLabel,
  showFillNudge,
  sortResponses,
  type RsvpCount,
  type TeamGame,
} from './teamRsvp';

const NOW = Date.parse('2027-01-10T12:00:00Z');
const count = (over: Partial<RsvpCount> = {}): RsvpCount => ({ in: 3, out: 1, maybe: 1, unanswered: 2, subsIn: 0, needed: 6, womenNeeded: 2, ...over });
const game = (over: Partial<TeamGame> = {}): TeamGame => ({
  id: 'g1', teamId: 't1', startsAt: '2027-01-12T02:00:00Z', location: 'Erie CC', area: null, opponent: null, notes: null,
  cancelled: false, checkedIn: false, sub: null, rsvp: count({ shortPlayers: 3, shortWomen: 1 }), myRsvp: null, ...over,
});

test('headcount words', () => {
  assert.equal(headcountLabel(count()), '3 of 6 in');
  assert.equal(headcountLabel(count({ subsIn: 1 })), '4 of 6 in (incl. 1 sub)');
  assert.equal(headcountLabel(count({ needed: null })), '3 in');
  assert.equal(restLabel(count()), '1 maybe · 1 out · 2 no answer');
  assert.equal(restLabel(count({ maybe: 0, out: 0, unanswered: 0 })), '');
});

test('headcount bar', () => {
  assert.equal(headcountFill(count()), 0.5);
  assert.equal(headcountFill(count({ in: 9 })), 1);
  assert.equal(headcountFill(count({ needed: null })), null);
});

test('shortage label and prefill', () => {
  assert.equal(shortLabel(count({ shortPlayers: 2, shortWomen: 1 })), 'Short 2 players, 1 woman');
  assert.equal(shortLabel(count({ shortPlayers: 0, shortWomen: 2 })), 'Short 2 women');
  assert.equal(shortLabel(count()), null);
  assert.deepEqual(shortagePrefill(count({ shortPlayers: 3, shortWomen: 1 })), { spots: 3, gender: 'any' });
  assert.deepEqual(shortagePrefill(count({ shortPlayers: 1, shortWomen: 1 })), { spots: 1, gender: 'female' });
  assert.deepEqual(shortagePrefill(count({ shortPlayers: 0, shortWomen: 2 })), { spots: 2, gender: 'female' });
  assert.deepEqual(shortagePrefill(count({ shortPlayers: 14 })), { spots: 10, gender: 'any' });
  assert.deepEqual(shortagePrefill(null), { spots: 1, gender: 'any' });
});

test('answering closes at the start, and for cancelled games', () => {
  assert.equal(canAnswer(game(), NOW), true);
  assert.equal(canAnswer(game({ startsAt: '2027-01-10T11:00:00Z' }), NOW), false);
  assert.equal(canAnswer(game({ cancelled: true }), NOW), false);
});

test('fill nudge only within a week, when short, without an open sub request', () => {
  assert.equal(showFillNudge(game(), NOW), true);
  assert.equal(showFillNudge(game({ startsAt: '2027-01-25T02:00:00Z' }), NOW), false);
  assert.equal(showFillNudge(game({ startsAt: '2027-01-10T12:10:00Z' }), NOW), false);
  assert.equal(showFillNudge(game({ rsvp: count() }), NOW), false);
  assert.equal(showFillNudge(game({ sub: { id: 's', status: 'open', spotsTotal: 2, spotsFilled: 0 } }), NOW), false);
  assert.equal(showFillNudge(game({ sub: { id: 's', status: 'filled', spotsTotal: 2, spotsFilled: 2 } }), NOW), true);
});

test('next game per team, soonest first, skipping cancelled', () => {
  const list = nextGames([
    game({ id: 'b', teamId: 't2', startsAt: '2027-01-11T02:00:00Z' }),
    game({ id: 'a2', startsAt: '2027-01-19T02:00:00Z' }),
    game({ id: 'x', startsAt: '2027-01-11T01:00:00Z', cancelled: true }),
    game({ id: 'a1' }),
  ], NOW);
  assert.deepEqual(list.map((g) => g.id), ['b', 'a1']);
});

test('captain list order and join link', () => {
  const sorted = sortResponses([
    { userId: '1', name: 'Zed', response: 'out' },
    { userId: '2', name: 'Bo', response: null },
    { userId: '3', name: 'Al', response: 'maybe' },
    { userId: '4', name: 'Cy', response: 'in' },
  ]);
  assert.deepEqual(sorted.map((m) => m.name), ['Cy', 'Al', 'Bo', 'Zed']);
  assert.equal(joinLink({ joinCode: 'ab12' } as never), 'https://sublink.team/t/ab12');
  assert.equal(joinLink({} as never), null);
});

test('history and regulars, in words', () => {
  assert.equal(historyLine({ games: 6, answered: 6, played: 5, noShows: 1, subbed: 0 }), 'Played 5 of 6 · answered 6 · 1 no-show');
  assert.equal(historyLine({ games: 0, answered: 0, played: 0, noShows: 0, subbed: 0 }), 'No games yet');
  assert.equal(historyLine({ games: 0, answered: 0, played: 0, noShows: 2, subbed: 0 }), '2 no-shows');
  assert.equal(regularLine({ userId: 'u', name: 'A', subbed: 3, noShows: 1 }), 'subbed 3 times · 1 no-show');
  assert.equal(regularLine({ userId: 'u', name: 'A', subbed: 0, noShows: 0 }), 'took a spot, game not played yet');
});
