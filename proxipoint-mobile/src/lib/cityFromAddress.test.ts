import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cityFromAddress } from './cityFromAddress';

test('a ZIP search gives the town and state', () => {
  assert.deepEqual(cityFromAddress('80516, Erie, Weld County, Colorado, United States'), { name: 'Erie', region: 'CO' });
  assert.deepEqual(cityFromAddress('Erie, Boulder County, Colorado, 80516, United States'), { name: 'Erie', region: 'CO' });
});

test('a place inside a town gives the town', () => {
  assert.deepEqual(cityFromAddress('Coal Creek Park, Erie, Weld County, Colorado, 80516, United States'), { name: 'Erie', region: 'CO' });
});

test('no town', () => {
  assert.equal(cityFromAddress('80516, Weld County, Colorado, United States'), null);
});
