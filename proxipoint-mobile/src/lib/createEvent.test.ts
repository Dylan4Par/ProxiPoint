import assert from 'node:assert/strict';
import { test } from 'node:test';
import { defaultStart, draftProblem, eventRequest, feeCents, newDraft, NOW_LEAD_MIN, startTime } from './createEvent';

const now = new Date(2027, 0, 12, 14, 0); // Tue Jan 12 2027, 2:00 PM local

const ready = () => ({
  ...newDraft(now, 'volleyball'),
  title: 'Thursday Night Co-Ed Volleyball',
  place: { venueId: 'v1', name: 'West View Rec Center', lat: 39.86, lng: -105.08 },
});

test('starts tonight at 6:30, or tomorrow once that is under an hour away', () => {
  assert.equal(defaultStart(now).getHours(), 18);
  assert.equal(defaultStart(now).getDate(), 12);
  assert.equal(defaultStart(new Date(2027, 0, 12, 17, 45)).getDate(), 13);
});

test('a new draft is public pickup, rec, co-ed, 4 spots, free', () => {
  const d = newDraft(now);
  assert.deepEqual([d.visibility, d.kind, d.level, d.gender, d.spots, d.paid], ['public', 'pickup', 'rec', 'any', 4, false]);
});

test('checks, in order', () => {
  assert.equal(draftProblem(newDraft(now), now), 'Give the event a title.');
  assert.equal(draftProblem({ ...ready(), sport: null }, now), 'Pick the sport.');
  assert.equal(draftProblem({ ...ready(), place: null }, now), 'Pick the facility or venue.');
  assert.equal(draftProblem({ ...ready(), startsAt: new Date(now.getTime() + 60_000) }, now), 'Pick a start time at least 5 minutes from now.');
  assert.equal(draftProblem({ ...ready(), spots: 41 }, now), 'Spots can be 1 to 40.');
  assert.match(draftProblem({ ...ready(), paid: true, feeDollars: 'ten' }, now) ?? '', /Enter a fee/);
  assert.match(draftProblem({ ...ready(), paid: true, feeDollars: '150' }, now) ?? '', /Enter a fee/);
  assert.equal(draftProblem(ready(), now), null);
  // A sub spot can go without a title (the server makes one).
  assert.equal(draftProblem({ ...ready(), kind: 'sub', title: '' }, now), null);
});

test('Now starts a few minutes out', () => {
  assert.equal(startTime({ ...ready(), when: 'now' }, now).getTime(), now.getTime() + NOW_LEAD_MIN * 60_000);
  assert.equal(draftProblem({ ...ready(), when: 'now', startsAt: new Date(0) }, now), null);
});

test('fee in cents', () => {
  assert.equal(feeCents({ ...ready(), paid: false, feeDollars: '10' }), 0);
  assert.equal(feeCents({ ...ready(), paid: true, feeDollars: '$7.50' }), 750);
});

test('the request body', () => {
  const body = eventRequest(
    { ...ready(), visibility: 'invite', kind: 'clinic', level: 'all', area: ' Court 2 ', paid: true, feeDollars: '5', teamId: 't1', community: 'c/erie' },
    now,
  );
  assert.deepEqual(body, {
    type: 'clinic',
    visibility: 'invite',
    title: 'Thursday Night Co-Ed Volleyball',
    sport: 'volleyball',
    level: 'all',
    gender: 'any',
    startsAt: defaultStart(now).toISOString(),
    spots: 4,
    feeCents: 500,
    teamId: 't1',
    community: 'c/erie',
    adultsOnly: false,
    place: { venueId: 'v1', name: 'West View Rec Center', area: 'Court 2', lat: 39.86, lng: -105.08 },
  });
});

test('date chip and date/time parts', async () => {
  const { dateChipLabel, withDatePart } = await import('./createEvent');
  assert.equal(dateChipLabel(new Date(2027, 0, 12, 18, 30), now), 'Tonight');
  assert.equal(dateChipLabel(new Date(2027, 0, 12, 15, 0), now), 'Today');
  assert.equal(dateChipLabel(new Date(2027, 0, 13, 9, 0), now), 'Tomorrow');
  assert.equal(dateChipLabel(new Date(2027, 0, 14, 9, 0), now), 'Thu 1/14');
  const d = withDatePart(withDatePart(new Date(2027, 0, 12, 18, 30), 'date', '2027-01-16'), 'time', '07:15');
  assert.deepEqual([d.getDate(), d.getHours(), d.getMinutes()], [16, 7, 15]);
});
