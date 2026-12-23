import { test } from 'node:test';
import assert from 'node:assert/strict';
import { photoSetting } from './photoSetting';

test('indoor signs in the title or venue', () => {
  assert.equal(photoSetting('Adult Coed Soccer - Organized Pick-Up Play', 'Southeast Recreation Center and Fieldhouse'), 'indoor');
  assert.equal(photoSetting('Thursday Run', 'Westminster City Park Recreation Center', 'Gym 2'), 'indoor');
  assert.equal(photoSetting('Indoor Volleyball Drop-In'), 'indoor');
  assert.equal(photoSetting('Futsal night', null, undefined), 'indoor');
  assert.equal(photoSetting('Pickup', 'YMCA of Boulder Valley'), 'indoor');
});

test('grass, and outdoor words keep the usual photo', () => {
  assert.equal(photoSetting('Grass Doubles Volleyball', 'Harlow Platts Park'), 'grass');
  assert.equal(photoSetting('Pickup', 'Erie Community Park', 'Field 3'), 'default');
  assert.equal(photoSetting('Sand volleyball', 'Rec Center beach courts'), 'default');
  assert.equal(photoSetting('Indoor soccer', 'North Boulder Park'), 'indoor');
});

test('nothing to go on', () => {
  assert.equal(photoSetting('Spike Tyson - Need 1 Female Sub', 'Christopher Fields'), 'default');
  assert.equal(photoSetting(), 'default');
  assert.equal(photoSetting(['co-ed', 'gym']), 'indoor');
});
