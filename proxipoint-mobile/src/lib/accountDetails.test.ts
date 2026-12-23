import assert from 'node:assert/strict';
import { test } from 'node:test';
import { adultMaxDate, ageOn, genderFits, isAdult, missingForSpot, ymdOf } from './accountDetails';

const now = new Date(2027, 0, 15); // Jan 15 2027

test('age and 18+', () => {
  assert.equal(ageOn('2009-01-15', now), 18);
  assert.equal(ageOn('2009-01-16', now), 17);
  assert.equal(isAdult('2009-01-15', now), true);
  assert.equal(isAdult('2009-01-16', now), false);
  assert.equal(isAdult('bad', now), false);
  assert.equal(ymdOf(adultMaxDate(now)), '2009-01-15');
});

test('gender fits a spot', () => {
  assert.equal(genderFits(null, 'any'), true);
  assert.equal(genderFits('woman', 'female'), true);
  assert.equal(genderFits('man', 'female'), false);
  assert.equal(genderFits('nonbinary', 'male'), true);
  assert.equal(genderFits('undisclosed', 'male'), false);
});

test('what to ask before taking a spot', () => {
  assert.deepEqual(missingForSpot(null, 'female'), ['birthDate', 'gender']);
  const adult = { birthDate: '1996-03-04', adult: true, gender: null, phone: null };
  assert.deepEqual(missingForSpot(adult, 'any'), []);
  assert.deepEqual(missingForSpot(adult, 'male'), ['gender']);
  assert.deepEqual(missingForSpot({ ...adult, gender: 'undisclosed' }, 'female'), ['gender']);
  assert.deepEqual(missingForSpot({ ...adult, gender: 'woman' }, 'female'), []);
});

test('16+ and the guardian step for 16-17', async () => {
  const { oldEnough, isMinor, isAdult, signupMaxDate, missingForSpot, guardianBlocks, looksLikeEmail } = await import('./accountDetails');
  const now = new Date(2027, 0, 15);
  assert.equal(oldEnough('2011-01-15', now), true); // 16 today
  assert.equal(oldEnough('2011-01-16', now), false); // 15
  assert.equal(isMinor('2010-06-01', now), true);
  assert.equal(isMinor('2009-01-15', now), false); // 18 today
  assert.equal(isAdult('2009-01-15', now), true);
  assert.equal(signupMaxDate(now).getFullYear(), 2011);
  const teen = { birthDate: '2010-06-01', adult: false, minor: true, gender: null, phone: null };
  assert.deepEqual(missingForSpot({ ...teen, guardian: { status: 'none', email: null } }, 'any'), ['guardian']);
  assert.deepEqual(missingForSpot({ ...teen, guardian: { status: 'pending', email: 'm@x.co' } }, 'any'), []);
  assert.equal(guardianBlocks({ ...teen, guardian: { status: 'pending', email: 'm@x.co' } }), true);
  assert.equal(guardianBlocks({ ...teen, guardian: { status: 'approved', email: 'm@x.co' } }), false);
  assert.equal(guardianBlocks({ birthDate: '1990-01-01', adult: true, gender: null, phone: null }), false);
  assert.equal(looksLikeEmail('mom@example.com'), true);
  assert.equal(looksLikeEmail('mom@'), false);
});
