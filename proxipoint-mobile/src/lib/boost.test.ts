import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isUrgent } from './sublinkOpenings';
import type { SportOpening } from '../types/sublink';

const NOW = Date.parse('2027-01-10T19:00:00Z');
const o = (over: Partial<SportOpening>): SportOpening =>
  ({ id: 'x', opening_type: 'sub', status: 'open', starts_at: '2027-01-14T02:00:00Z', spots_total: 1, spots_filled: 0, ...over }) as unknown as SportOpening;

test('a boosted request is urgent while the boost lasts', () => {
  assert.equal(isUrgent(o({}), NOW), false);
  assert.equal(isUrgent(o({ boosted_until: '2027-01-11T07:00:00Z' }), NOW), true);
  assert.equal(isUrgent(o({ boosted_until: '2027-01-10T18:00:00Z' }), NOW), false);
  assert.equal(isUrgent(o({ boosted_until: '2027-01-11T07:00:00Z', starts_at: '2027-01-10T18:30:00Z' }), NOW), false);
  assert.equal(isUrgent(o({ opening_type: 'urgent_sub', starts_at: '2027-01-11T02:00:00Z' }), NOW), true);
});
