import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isSubRequestPush, keepSeen, unseenCount } from './subRequests';

test('unseen and kept', () => {
  assert.equal(unseenCount(['a', 'b', 'c'], ['b']), 2);
  assert.equal(unseenCount([], ['b']), 0);
  assert.deepEqual(keepSeen(['a', 'x'], ['a', 'b']), ['a']);
});

test('which pushes are sub requests', () => {
  assert.equal(isSubRequestPush({ kind: 'opening', openingId: 'o1' }), true);
  assert.equal(isSubRequestPush({ kind: 'first_dibs', openingId: 'o1' }), true);
  assert.equal(isSubRequestPush({ kind: 'offer', openingId: 'o1' }), true);
  // A team game's waitlist offer, a team looking for players: not here.
  assert.equal(isSubRequestPush({ kind: 'offer', teamId: 't', gameId: 'g' }), false);
  assert.equal(isSubRequestPush({ kind: 'team_opening', openingId: 'x' }), false);
  assert.equal(isSubRequestPush(null), false);
});
