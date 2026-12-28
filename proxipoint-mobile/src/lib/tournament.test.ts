import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isTournament } from './sublinkOpenings';

test('names that make something a tournament', () => {
  assert.equal(isTournament('Winter Pickleball Tournament'), true);
  assert.equal(isTournament(null, '3v3 Hoops Tourney'), true);
  assert.equal(isTournament('Spring Shootout'), true);
  assert.equal(isTournament('Tuesday Night Open Play', 'Co-Ed Rec'), false);
});
