import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  availabilityLine,
  badgeFor,
  dayChip,
  distanceLine,
  factsLine,
  nightDay,
  positionsLine,
  togglePosition,
  type FoundPlayer,
} from './findPlayers';

test('positions', () => {
  assert.equal(positionsLine('volleyball', ['setter', 'outside']), 'Setter / Outside');
  assert.equal(positionsLine('sand-volleyball', ['libero']), 'Libero');
  assert.deepEqual(togglePosition(['a', 'b', 'c', 'd'], 'e'), ['a', 'b', 'c', 'd']);
  assert.deepEqual(togglePosition(['a', 'b'], 'a'), ['b']);
});

test('the team night', () => {
  assert.equal(nightDay('Thursday'), 4);
  assert.equal(nightDay('thu'), 4);
  assert.equal(nightDay(null), null);
  assert.equal(dayChip(4), 'Thu Nights');
  assert.equal(dayChip(null), 'Any day');
});

test('availability', () => {
  assert.equal(availabilityLine([0, 1, 2, 3, 4, 5, 6], [], null), 'Any day');
  assert.equal(availabilityLine([1, 2, 3, 4, 5], [], 4), 'Weeknights');
  assert.equal(availabilityLine([0, 4], [], null), 'Sun & Thu');
  assert.equal(availabilityLine([0, 4], [{ days: 'weeknights', start: 1080, end: 1320 }], 4), 'Thu 6pm–10pm');
  assert.equal(availabilityLine([], [], null), 'No days set');
});

test('card words', () => {
  assert.equal(distanceLine(5150, 'imperial'), '3.2 mi away');
  assert.equal(distanceLine(null, 'imperial'), null);
  assert.equal(factsLine({ played: 1, noShows: 0 }), '1 game played · 0 no-shows');
  const p = { regular: false, subbedHere: 2, lookingForTeam: true, activeToday: true } as FoundPlayer;
  assert.equal(badgeFor(p, 'Stolen Valor'), 'Subbed for Stolen Valor before');
  assert.equal(badgeFor({ ...p, regular: true }, 'X'), 'Regular');
  assert.equal(badgeFor({ ...p, subbedHere: 0, lookingForTeam: false }, 'X'), 'Active today');
});
