import { test } from 'node:test';
import assert from 'node:assert/strict';
import { joinState, liveOffer, offerClock, waitlistLine } from './waitlist';
import type { SportOpening } from '../types/sublink';

const NOW = Date.parse('2027-01-10T19:00:00Z');
const base = { spots_total: 2, spots_filled: 1, status: 'open', claimed_by_me: false } as unknown as SportOpening;
const o = (over: Partial<SportOpening>): SportOpening => ({ ...base, ...over });

test('offer clock and live offers', () => {
  assert.equal(offerClock('2027-01-10T19:14:05Z', NOW), '14:05');
  assert.equal(offerClock('2027-01-10T18:00:00Z', NOW), '0:00');
  assert.equal(liveOffer({ count: 0, position: 0, offerExpiresAt: '2027-01-10T19:01:00Z' }, NOW), '2027-01-10T19:01:00Z');
  assert.equal(liveOffer({ count: 0, position: 0, offerExpiresAt: '2027-01-10T18:59:00Z' }, NOW), null);
  assert.equal(liveOffer(null, NOW), null);
});

test('waitlist words', () => {
  assert.equal(waitlistLine({ count: 3, position: 1 }), "You're next in line.");
  assert.equal(waitlistLine({ count: 3, position: 3 }), "You're number 3 in line.");
  assert.equal(waitlistLine({ count: 1, position: 0 }), '1 player waiting.');
  assert.equal(waitlistLine({ count: 0, position: 0 }), 'Nobody waiting yet.');
});

test('join state', () => {
  assert.equal(joinState(o({}), NOW), 'open');
  assert.equal(joinState(o({ claimed_by_me: true }), NOW), 'in');
  assert.equal(joinState(o({ status: 'filled', waitlist: { count: 1, position: 0 } }), NOW), 'waitlist_join');
  assert.equal(joinState(o({ spots_filled: 2, waitlist: { count: 1, position: 1 } }), NOW), 'waitlist_on');
  // A held spot: the request shows full, but it's offered to me.
  assert.equal(joinState(o({ status: 'filled', waitlist: { count: 0, position: 0, offerExpiresAt: '2027-01-10T19:10:00Z' } }), NOW), 'offer');
  assert.equal(joinState(o({ head_start_until: '2027-01-10T19:30:00Z' }), NOW), 'regulars_first');
  assert.equal(joinState(o({ head_start_until: '2027-01-10T19:30:00Z', first_dibs: true }), NOW), 'open');
  assert.equal(joinState(o({ head_start_until: '2027-01-10T18:30:00Z' }), NOW), 'open');
});
