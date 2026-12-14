import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DEFAULT_OPENING_FILTERS } from './sublinkOpenings';
import { clock24, isRecMapItem, leagueFee, leagueNightLine, leaguePlaysOn, recForTab, recMapItems, seasonDates, visibleLeagues, visibleRecPickups } from './recListings';
import type { LeagueSignup, RecPickup } from '../types/sublink';

const erie = { latitude: 40.05, longitude: -105.05 };
const aurora = { latitude: 39.6, longitude: -104.7 };

function league(over: Partial<LeagueSignup>): LeagueSignup {
  return {
    id: 'l1',
    league_name: "Spring Men's Softball",
    season: 'Spring 2027',
    sport: 'softball',
    division: "Men's Rec",
    skill_tier: 'rec',
    day_of_week: 2,
    start_time: '18:00',
    starts_on: '2027-03-16',
    ends_on: '2027-05-11',
    fee_cents: 50000,
    entry: 'team',
    gender: 'men',
    city: 'Erie',
    source_url: 'https://app.amilia.com/x',
    facility: { id: 'v1', name: 'Erie Community Center', latitude: erie.latitude, longitude: erie.longitude, is_verified: true },
    distance_m: null,
    ...over,
  };
}

test('labels', () => {
  assert.equal(clock24('18:30'), '6:30 PM');
  assert.equal(clock24('00:15'), '12:15 AM');
  assert.equal(clock24('12:00'), '12:00 PM');
  assert.equal(leagueNightLine(league({})), 'Tuesdays · 6:00 PM');
  assert.equal(seasonDates(league({})), 'Mar 16 – May 11');
  assert.equal(seasonDates(league({ ends_on: null })), 'Starts Mar 16');
  assert.equal(seasonDates(league({ starts_on: null, ends_on: null })), '');
  assert.equal(leagueFee(league({})), '$500 per team');
  assert.equal(leagueFee(league({ fee_cents: 8000, entry: 'free_agent' })), '$80 free agent');
  assert.equal(leagueFee(league({ fee_cents: 0 })), 'Free');
  assert.equal(leagueFee(league({ fee_cents: null })), '');
});

test('a picked day matches a league by its night, until its season ends', () => {
  const l = league({});
  assert.ok(leaguePlaysOn(l, null));
  assert.ok(leaguePlaysOn(l, '2027-03-16')); // a Tuesday, first night
  assert.ok(!leaguePlaysOn(l, '2027-03-17')); // Wednesday
  assert.ok(leaguePlaysOn(l, '2027-01-05')); // a Tuesday before the season: signups are open
  assert.ok(!leaguePlaysOn(l, '2027-05-18')); // Tuesday after it
});

test('visibleLeagues filters and sorts nearest first', () => {
  const near = league({ id: 'near' });
  const far = league({ id: 'far', sport: 'basketball', gender: 'women', skill_tier: 'comp',
    facility: { id: 'v2', name: 'Southeast Recreation Center', latitude: aurora.latitude, longitude: aurora.longitude, is_verified: true } });
  const nowhere = league({ id: 'nowhere', facility: null, city: 'Denver' });
  const f = DEFAULT_OPENING_FILTERS;
  assert.deepEqual(visibleLeagues([nowhere, far, near], f, erie).map((l) => l.id), ['near', 'far', 'nowhere']);
  assert.deepEqual(visibleLeagues([nowhere, far, near], { ...f, sport: 'basketball' }, erie).map((l) => l.id), ['far']);
  assert.deepEqual(visibleLeagues([nowhere, far, near], { ...f, tier: 'comp' }, erie).map((l) => l.id), ['far']);
  // Women's leagues for female, co-ed and men's for male; a co-ed one fits either.
  assert.deepEqual(visibleLeagues([far, near], { ...f, gender: 'female' }, erie).map((l) => l.id), ['far']);
  assert.deepEqual(visibleLeagues([league({ id: 'coed', gender: 'coed' })], { ...f, gender: 'female' }, erie).map((l) => l.id), ['coed']);
  // A distance limit drops the far one and the one without a place.
  assert.deepEqual(visibleLeagues([nowhere, far, near], { ...f, maxDistanceMeters: 20_000 }, erie).map((l) => l.id), ['near']);
  assert.deepEqual(visibleLeagues([nowhere, far, near], { ...f, query: 'southeast' }, erie).map((l) => l.id), ['far']);
  assert.deepEqual(visibleLeagues([nowhere, far, near], { ...f, query: '#softball denver' }, erie).map((l) => l.id), ['nowhere']);
});

test('visibleRecPickups: upcoming, on the day, soonest first', () => {
  const now = Date.parse('2027-01-05T12:00:00-07:00');
  const p = (id: string, start: string, sport = 'pickleball'): RecPickup => ({
    id,
    title: 'Adult Pickleball Open Play',
    sport,
    starts_at: start,
    ends_at: new Date(Date.parse(start) + 2 * 3600_000).toISOString(),
    source_url: null,
    facility: { id: 'v1', name: 'Bob Burger Rec Center', latitude: erie.latitude, longitude: erie.longitude, is_verified: true },
    distance_m: null,
  });
  const past = p('past', '2027-01-04T10:00:00-07:00');
  const later = p('later', '2027-01-07T10:00:00-07:00');
  const soon = p('soon', '2027-01-06T10:00:00-07:00', 'volleyball');
  const f = DEFAULT_OPENING_FILTERS;
  assert.deepEqual(visibleRecPickups([later, past, soon], f, erie, now).map((x) => x.id), ['soon', 'later']);
  assert.deepEqual(visibleRecPickups([later, past, soon], { ...f, sport: 'pickleball' }, erie, now).map((x) => x.id), ['later']);
  assert.deepEqual(visibleRecPickups([later, past, soon], { ...f, day: '2027-01-06' }, erie, now).map((x) => x.id), ['soon']);
  assert.deepEqual(visibleRecPickups([later, soon], { ...f, maxDistanceMeters: 5_000 }, aurora, now), []);
});

test('recForTab and recMapItems: what the map pins', () => {
  const l = league({});
  const nowhere = league({ id: 'nowhere', facility: null });
  const p: RecPickup = {
    id: 'p1',
    title: 'Volleyball Drop-In',
    sport: 'volleyball',
    starts_at: '2027-01-06T10:00:00-07:00',
    ends_at: '2027-01-06T12:00:00-07:00',
    source_url: null,
    facility: { id: 'v9', name: 'Bob Burger Rec Center', latitude: erie.latitude, longitude: erie.longitude, is_verified: true },
    distance_m: null,
  };
  const now = Date.parse('2027-01-05T12:00:00-07:00');
  const f = DEFAULT_OPENING_FILTERS;
  const all = recForTab([l, nowhere], [p], f, erie, now);
  assert.equal(all.leagues.length, 2);
  assert.equal(all.pickups.length, 1);
  assert.deepEqual(recForTab([l], [p], { ...f, segment: 'league' }, erie, now).pickups, []);
  assert.deepEqual(recForTab([l], [p], { ...f, segment: 'subs' }, erie, now), { leagues: [], pickups: [] });
  const items = recMapItems(all.leagues, all.pickups);
  // The league without a venue can't be pinned.
  assert.deepEqual(items.map((i) => [i.kind, i.id, i.pinTone]), [['pickup', 'pickup-p1', 'pickup'], ['league', 'league-l1', 'league']]);
  assert.ok(isRecMapItem(items[0]));
  assert.ok(!isRecMapItem({ id: 'o1', sport: 'soccer' }));
});
