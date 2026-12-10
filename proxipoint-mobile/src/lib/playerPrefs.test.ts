import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  DEFAULT_PLAYER_PREFS,
  alertSummary,
  daysLabel,
  fitsSchedule,
  nearestChoice,
  radiusChoices,
  radiusLabel,
  rangeLabel,
  sportChipLabel,
  timeLabel,
  windowLabel,
  wouldAlert,
  type PlayerPrefs,
} from './playerPrefs';
import type { SportOpening } from '../types/sublink';

// Local times, so the checks hold in any time zone.
const at = (y: number, mo: number, d: number, h: number, mi = 0) => new Date(y, mo, d, h, mi);
// Tue Jan 12, 2027 is a Tuesday; Sat Jan 16 a Saturday.
const TUE_7PM = at(2027, 0, 12, 19);
const SAT_10AM = at(2027, 0, 16, 10);

function opening(over: Partial<SportOpening> = {}): SportOpening {
  return {
    id: 'o1',
    opening_type: 'sub',
    sport: 'volleyball',
    title: 'Need 1',
    starts_at: TUE_7PM.toISOString(),
    spots_total: 1,
    spots_filled: 0,
    status: 'open',
    gender_needed: 'any',
    skill_tier: 'intermediate',
    fee_cents: 0,
    facility: { id: 'f1', name: 'Erie Rec', latitude: 40, longitude: -105, is_verified: true },
    created_at: TUE_7PM.toISOString(),
    ...over,
  } as SportOpening;
}

const ME: PlayerPrefs = {
  ...DEFAULT_PLAYER_PREFS,
  alertDays: [1, 2, 3, 4],
  windows: [
    { id: 'w1', days: 'weeknights', start: 17 * 60, end: 22 * 60 },
    { id: 'w2', days: 'weekends', start: 0, end: 1440 },
  ],
  sports: [
    { sport: 'volleyball', tier: 'intermediate', rating: 'B/BB' },
    { sport: 'pickleball', tier: 'intermediate', rating: '3.5' },
    { sport: 'soccer', tier: 'rec', rating: null },
  ],
};

test('window and range labels read like the design', () => {
  assert.equal(rangeLabel(17 * 60, 22 * 60), '5–10 PM');
  assert.equal(rangeLabel(0, 1440), 'All day');
  assert.equal(rangeLabel(11 * 60, 13 * 60), '11 AM–1 PM');
  assert.equal(rangeLabel(20 * 60, 1440), '8 PM–12 AM');
  assert.equal(rangeLabel(17 * 60 + 30, 22 * 60), '5:30–10 PM');
  assert.equal(timeLabel(18 * 60 + 30), '6:30 PM');
  assert.equal(timeLabel(1440), '12 AM');
  assert.equal(timeLabel(0), '12 AM');
  assert.deepEqual(windowLabel(ME.windows[0]), { title: 'Weeknights', range: '5–10 PM' });
  assert.deepEqual(windowLabel(ME.windows[1]), { title: 'Weekends', range: 'All day' });
});

test('day labels', () => {
  assert.equal(daysLabel([1, 2, 3, 4]), 'Mon–Thu');
  assert.equal(daysLabel([0, 1, 2, 3, 4, 5, 6]), 'Every day');
  assert.equal(daysLabel([0, 6]), 'Weekends');
  assert.equal(daysLabel([1, 2, 3, 4, 5]), 'Weekdays');
  assert.equal(daysLabel([1, 3, 5]), 'Mon, Wed, Fri');
  assert.equal(daysLabel([5, 6, 0]), 'Fri–Sun');
  assert.equal(daysLabel([]), 'No days');
});

test('schedule: your days, and inside a window when you have any', () => {
  assert.equal(fitsSchedule(ME, TUE_7PM), true);
  assert.equal(fitsSchedule(ME, at(2027, 0, 12, 23)), false); // Tue 11 PM: after the window
  assert.equal(fitsSchedule(ME, SAT_10AM), false); // Saturday isn't one of the days
  assert.equal(fitsSchedule({ ...ME, alertDays: [6] }, SAT_10AM), true); // weekends all day
  assert.equal(fitsSchedule({ alertDays: [2], windows: [] }, at(2027, 0, 12, 7)), true); // no windows: any time
});

test('who gets alerted for an opening', () => {
  assert.deepEqual(wouldAlert(ME, opening(), 5_000), { alert: true });
  assert.deepEqual(wouldAlert({ ...ME, alertsOn: false }, opening(), 5_000), { alert: false, why: 'alerts_off' });
  assert.deepEqual(wouldAlert({ ...ME, alertKinds: ['pickup'] }, opening(), 5_000), { alert: false, why: 'kind' });
  assert.deepEqual(wouldAlert(ME, opening({ sport: 'hockey' }), 5_000), { alert: false, why: 'sport' });
  assert.deepEqual(wouldAlert(ME, opening({ sport: 'sand-volleyball' }), 5_000), { alert: true });
  // Rec soccer player: rec and intermediate yes, competitive no.
  assert.deepEqual(wouldAlert(ME, opening({ sport: 'soccer', skill_tier: 'intermediate' }), 5_000), { alert: true });
  assert.deepEqual(wouldAlert(ME, opening({ sport: 'soccer', skill_tier: 'comp' }), 5_000), { alert: false, why: 'level' });
  assert.deepEqual(wouldAlert(ME, opening(), 20_000), { alert: false, why: 'too_far' });
  assert.deepEqual(wouldAlert(ME, opening({ starts_at: SAT_10AM.toISOString() }), 5_000), { alert: false, why: 'schedule' });
});

test('summary sentence and sport chips', () => {
  const name = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
  const mi = (m: number) => `${Math.round(m / 1609)} mi`;
  assert.equal(
    alertSummary(ME, name, mi),
    'Alerts for volleyball, pickleball and soccer, Mon–Thu, weeknights 5–10 PM or weekends all day, within 10 mi.',
  );
  assert.equal(alertSummary({ ...ME, windows: [], sports: ME.sports.slice(0, 1) }, name, mi), 'Alerts for volleyball, Mon–Thu, any time, within 10 mi.');
  assert.equal(alertSummary({ ...ME, sports: [] }, name, mi), 'Add a sport below to start getting alerts.');
  assert.equal(alertSummary({ ...ME, alertsOn: false }, name, mi), 'Alerts are off. You can still find openings on Discover.');
  assert.equal(sportChipLabel(ME.sports[1], name), 'Pickleball · 3.5');
  assert.equal(sportChipLabel(ME.sports[2], name), 'Soccer · Rec');
});

test('travel distance: round miles or kilometers', () => {
  assert.deepEqual(radiusChoices('imperial').map((m) => radiusLabel(m, 'imperial')), ['5 mi', '10 mi', '20 mi', '30 mi']);
  assert.deepEqual(radiusChoices('metric').map((m) => radiusLabel(m, 'metric')), ['5 km', '10 km', '25 km', '50 km']);
  assert.equal(radiusLabel(DEFAULT_PLAYER_PREFS.radiusM, 'imperial'), '10 mi');
  // The server's default (16 km) shows as 10 mi picked; in km, 16 km sits closest to 10 km.
  assert.equal(radiusLabel(nearestChoice(16_000, radiusChoices('imperial')), 'imperial'), '10 mi');
  assert.equal(nearestChoice(16_000, radiusChoices('metric')), 10_000);
});
