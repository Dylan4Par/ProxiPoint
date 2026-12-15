import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  DEFAULT_OPENING_FILTERS,
  activeFilterCount,
  weekStrip,
  monthGrid,
  parseDateKey,
  cardActionLabel,
  cardBadge,
  claimSpotLabel,
  contactOptions,
  detailWhen,
  directionsUrl,
  leagueNight,
  levelLine,
  spotsLine,
  submitLabel,
  clusterPins,
  facilityGroups,
  feeChip,
  photoPrice,
  timeChip,
  dayLabel,
  feeLabel,
  genderPill,
  kickoffLine,
  listActionLabel,
  listOpenings,
  matchesQuery,
  openingShareUrl,
  sportTag,
  startsIn,
  urgentOpenings,
  withClaim,
} from './sublinkOpenings';
import { mergeVersions, SUBLINK_WAIVER, waiversToAccept } from './sublinkWaiver';
import type { SportOpening } from '../types/sublink';

// A Tuesday afternoon, local time.
const NOW = new Date(2027, 0, 12, 17, 30).getTime();
const at = (h: number, m = 0, dayOffset = 0) => new Date(2027, 0, 12 + dayOffset, h, m).toISOString();
const ERIE = { latitude: 40.05, longitude: -105.05 };

function opening(over: Partial<SportOpening> = {}): SportOpening {
  return {
    id: 'o1',
    opening_type: 'urgent_sub',
    sport: 'volleyball',
    division: 'Co-Ed Rec',
    skill_tier: 'rec',
    title: 'Spike Tyson — Need 1 Female Sub',
    team_name: 'Spike Tyson',
    gender_needed: 'female',
    spots_total: 1,
    spots_filled: 0,
    fee_cents: 0,
    starts_at: at(19, 15),
    facility: {
      id: 'f1',
      name: 'Westminster Sports Center',
      area: 'Court 2',
      city: 'Westminster',
      latitude: 39.86,
      longitude: -105.05,
      is_verified: true,
    },
    tags: ['coed'],
    status: 'open',
    created_at: at(12),
    ...over,
  };
}

test('urgent: urgent subs within 24 hours, soonest first; later or other kinds go to the list', () => {
  const all = [
    opening({ id: 'late', starts_at: at(21) }),
    opening({ id: 'soon', starts_at: at(18, 30) }),
    opening({ id: 'tomorrow-night', starts_at: at(20, 0, 1) }), // 26.5 h away
    opening({ id: 'pickup', opening_type: 'pickup', starts_at: at(19) }),
    opening({ id: 'started', starts_at: at(17) }),
  ];
  assert.deepEqual(urgentOpenings(all, DEFAULT_OPENING_FILTERS, ERIE, NOW).map((o) => o.id), ['soon', 'late']);
  assert.deepEqual(listOpenings(all, DEFAULT_OPENING_FILTERS, ERIE, NOW).map((o) => o.id), ['pickup', 'tomorrow-night']);
});

test('filters: sport, gender, tier, distance and segment', () => {
  const all = [
    opening({ id: 'vb-f' }),
    opening({ id: 'bb-m', sport: 'basketball', gender_needed: 'male', skill_tier: 'comp', opening_type: 'sub' }),
    opening({ id: 'far', opening_type: 'free_agent_roster', facility: { ...opening().facility, latitude: 39.6, longitude: -104.9 } }),
  ];
  const f = DEFAULT_OPENING_FILTERS;
  assert.deepEqual(urgentOpenings(all, { ...f, gender: 'female' }, ERIE, NOW).map((o) => o.id), ['vb-f']);
  assert.deepEqual(listOpenings(all, { ...f, sport: 'basketball' }, ERIE, NOW).map((o) => o.id), ['bb-m']);
  assert.deepEqual(listOpenings(all, { ...f, tier: 'comp' }, ERIE, NOW).map((o) => o.id), ['bb-m']);
  assert.deepEqual(listOpenings(all, { ...f, segment: 'league' }, ERIE, NOW).map((o) => o.id), ['far']);
  assert.deepEqual(listOpenings(all, { ...f, segment: 'sub' }, ERIE, NOW).map((o) => o.id), ['bb-m']);
  // ~50 km away: out of a 25 km range.
  assert.deepEqual(listOpenings(all, { ...f, maxDistanceMeters: 25_000 }, ERIE, NOW).map((o) => o.id), ['bb-m']);
});

test('search: sports, facilities, leagues and #tags; every word must match', () => {
  const o = opening({ league: { id: 'l', league_name: 'Westminster Winter Volleyball', season: 'Winter 2027', day_of_week: 2, start_time: '19:15', division: 'Co-Ed Rec', skill_tier: 'rec', facility_id: 'f1' } });
  assert.ok(matchesQuery(o, 'volleyball'));
  assert.ok(matchesQuery(o, 'sports center'));
  assert.ok(matchesQuery(o, '#coed'));
  assert.ok(matchesQuery(o, 'winter westminster'));
  assert.ok(!matchesQuery(o, 'volleyball boulder'));
});

test('card words: tag, pills, fee, countdown, day', () => {
  const o = opening();
  assert.equal(sportTag(o), '#Volleyball · Co-Ed Rec');
  assert.equal(genderPill(o), '1 FEMALE SUB');
  assert.equal(genderPill(opening({ gender_needed: 'male', spots_total: 3, spots_filled: 1 })), '2 MALE SUBS');
  assert.equal(genderPill(opening({ gender_needed: 'any' })), 'ANY SUB');
  assert.equal(feeLabel(o), 'FREE');
  assert.equal(feeLabel(opening({ fee_cents: 1000 })), '$10 FEE');
  assert.equal(feeLabel(opening({ fee_cents: 750 })), '$7.50 FEE');
  assert.equal(kickoffLine(o, NOW), 'Kickoff 7:15 PM · Starts in 1h 45m');
  assert.equal(startsIn(at(17, 55), NOW), 'Starts in 25m');
  assert.equal(startsIn(at(19, 30), NOW), 'Starts in 2h');
  assert.equal(dayLabel(at(19, 15), NOW), 'TONIGHT');
  assert.equal(dayLabel(at(9), NOW), 'TODAY');
  assert.equal(dayLabel(at(19, 0, 1), NOW), 'TMRW');
  assert.equal(dayLabel(at(19, 0, 2), NOW), 'THU');
});

test('buttons: Claim Spot (left/total), Claim (n), Join (filled/total), and after a claim', () => {
  assert.equal(claimSpotLabel(opening()), 'Claim Spot (1/1)');
  assert.equal(listActionLabel(opening({ opening_type: 'sub', spots_total: 2 })), 'Claim (2)');
  assert.equal(listActionLabel(opening({ opening_type: 'pickup', spots_total: 12, spots_filled: 8 })), 'Join (8/12)');
  const claimed = withClaim(opening());
  assert.equal(claimed.status, 'filled');
  assert.equal(claimSpotLabel(claimed), "You're in");
  // A spot you took stays on screen, saying so.
  assert.deepEqual(urgentOpenings([claimed], DEFAULT_OPENING_FILTERS, ERIE, NOW).map((o) => o.id), ['o1']);
  assert.equal(listActionLabel(withClaim(opening({ opening_type: 'pickup', spots_total: 12, spots_filled: 8 }))), 'Joined');
});

test('share link is on sublink.team', () => {
  assert.equal(openingShareUrl('abc 1'), 'https://sublink.team/o/abc%201');
});

test('Filters button counts gender and tier set away from the defaults', () => {
  assert.equal(activeFilterCount(DEFAULT_OPENING_FILTERS), 0);
  assert.equal(activeFilterCount({ ...DEFAULT_OPENING_FILTERS, sport: 'soccer', query: 'x' }), 0);
  assert.equal(activeFilterCount({ ...DEFAULT_OPENING_FILTERS, gender: 'female', tier: 'comp', day: '2027-01-13' }), 2);
});

test('day strip: today and the next 6 days; picking one keeps only that night', () => {
  const strip = weekStrip(NOW);
  assert.equal(strip.length, 7);
  assert.deepEqual(strip[0], { key: '2027-01-12', weekday: 'Tue', date: 12, isToday: true });
  assert.deepEqual(strip.map((d) => d.weekday), ['Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun', 'Mon']);
  const all = [
    opening({ id: 'tue', opening_type: 'sub', starts_at: at(19) }),
    opening({ id: 'wed', opening_type: 'sub', starts_at: at(19, 0, 1) }),
    opening({ id: 'thu', opening_type: 'pickup', starts_at: at(9, 0, 2) }),
  ];
  assert.deepEqual(listOpenings(all, { ...DEFAULT_OPENING_FILTERS, day: '2027-01-13' }, ERIE, NOW).map((o) => o.id), ['wed']);
  assert.deepEqual(listOpenings(all, DEFAULT_OPENING_FILTERS, ERIE, NOW).map((o) => o.id), ['tue', 'wed', 'thu']);
});

test('urgent row follows the tab and the day: gone on League and Pickup, and on other days', () => {
  const all = [opening({ id: 'u', opening_type: 'urgent_sub', starts_at: at(19) })];
  const ids = (f: Partial<typeof DEFAULT_OPENING_FILTERS>) =>
    urgentOpenings(all, { ...DEFAULT_OPENING_FILTERS, ...f }, ERIE, NOW).map((o) => o.id);
  assert.deepEqual(ids({}), ['u']);
  assert.deepEqual(ids({ segment: 'sub' }), ['u']);
  assert.deepEqual(ids({ segment: 'league' }), []);
  assert.deepEqual(ids({ segment: 'pickup' }), []);
  assert.deepEqual(ids({ day: '2027-01-12' }), ['u']);
  assert.deepEqual(ids({ day: '2027-01-13' }), []);
});

test('calendar: a day picked further out moves the strip; month grid lines up and greys out the past', () => {
  // Picked within the week: the strip still starts today.
  assert.equal(weekStrip(NOW, '2027-01-15')[0].key, '2027-01-12');
  // Picked 3 weeks out: the strip shows it with 3 days before.
  const far = weekStrip(NOW, '2027-02-02');
  assert.deepEqual(far.map((d) => d.key), ['2027-01-30', '2027-01-31', '2027-02-01', '2027-02-02', '2027-02-03', '2027-02-04', '2027-02-05']);
  assert.ok(far.every((d) => !d.isToday));
  assert.equal(parseDateKey('2027-02-02').getDate(), 2);

  // January 2027 starts on a Friday: 5 empty cells, then the 1st.
  const jan = monthGrid(2027, 0, NOW);
  assert.equal(jan[0].filter((c) => c == null).length, 5);
  assert.equal(jan[0][5]?.key, '2027-01-01');
  assert.ok(jan.every((w) => w.length === 7));
  const flat = jan.flat().filter((c) => c != null);
  assert.equal(flat.length, 31);
  assert.equal(flat.find((c) => c!.date === 11)?.past, true);
  assert.equal(flat.find((c) => c!.date === 12)?.past, false);
  assert.equal(flat.find((c) => c!.date === 12)?.isToday, true);
});

test('map pins: one per facility, colored by its most pressing opening', () => {
  const other = { ...opening().facility, id: 'f2', name: 'Erie Community Center' };
  const groups = facilityGroups([
    opening({ id: 'a', opening_type: 'free_agent_roster' }),
    opening({ id: 'b', opening_type: 'pickup', facility: other }),
    opening({ id: 'c', opening_type: 'sub' }),
  ]);
  assert.deepEqual(groups.map((g) => [g.facility.id, g.openings.map((o) => o.id), g.tone]), [
    ['f1', ['a', 'c'], 'urgent'],
    ['f2', ['b'], 'pickup'],
  ]);
});

test('photo cards: corner label, time chip, price chip and button per kind', () => {
  const sub = opening({ opening_type: 'sub', starts_at: at(20, 45) });
  assert.deepEqual(cardBadge(sub), { label: 'SUB SPOT', tone: 'urgent' });
  assert.deepEqual(cardBadge(opening()), { label: 'URGENT SUB', tone: 'urgent' });
  assert.deepEqual(cardBadge(opening({ opening_type: 'pickup' })), { label: 'PICKUP', tone: 'pickup' });
  const league = opening({ opening_type: 'free_agent_roster', starts_at: new Date(2027, 1, 3, 19).toISOString(), fee_cents: 6500, spots_total: 4 });
  assert.deepEqual(cardBadge(league), { label: 'NEW LEAGUE', tone: 'league' });

  // NOW is 5:30 PM on Tue Jan 12.
  assert.deepEqual(timeChip(sub, NOW), { top: 'Tonight', bottom: '8:45 PM', soon: false });
  assert.deepEqual(timeChip(opening({ starts_at: at(19, 12) }), NOW), { top: 'In 1h 42m', bottom: '7:12 PM', soon: true });
  assert.deepEqual(timeChip(opening({ starts_at: at(18, 30, 1) }), NOW), { top: 'Tomorrow', bottom: '6:30 PM', soon: false });
  assert.deepEqual(timeChip(opening({ starts_at: at(23, 30, 7) }), NOW), { top: 'Tue 1/19', bottom: '11:30 PM', soon: false });
  assert.deepEqual(timeChip(league, NOW), { top: 'Wed 2/3', bottom: '7:00 PM', soon: false });
  assert.equal(photoPrice(sub), 'FREE');
  assert.equal(photoPrice(league), '$65');
  assert.equal(photoPrice(opening({ fee_cents: 750 })), '$7.50');

  assert.equal(feeChip(sub), 'FREE');
  assert.equal(feeChip(opening({ fee_cents: 1000 })), '$10 fee');
  assert.equal(feeChip(league), '$65/player');

  assert.equal(cardActionLabel(sub), 'Claim (1)');
  assert.equal(cardActionLabel(league), 'Join Team');
  assert.equal(cardActionLabel({ ...league, claimed_by_me: true }), "You're on it");
  assert.equal(cardActionLabel({ ...league, spots_filled: 4 }), 'Roster full');
  // Narrow phones: no counts.
  assert.equal(cardActionLabel(sub, true), 'Claim');
  assert.equal(cardActionLabel(league, true), 'Join');
  assert.equal(cardActionLabel(opening({ opening_type: 'pickup', spots_total: 12, spots_filled: 6 }), true), 'Join');
  assert.equal(cardActionLabel({ ...league, claimed_by_me: true }, true), "You're on it");
});

test('map pins group when they would overlap on screen, and split when zoomed in', () => {
  const fac = (id: string, latitude: number, longitude: number) => ({ ...opening().facility, id, latitude, longitude });
  const groups = facilityGroups([
    opening({ id: 'a', sport: 'basketball', opening_type: 'pickup', facility: fac('erie1', 40.03, -105.05) }),
    opening({ id: 'b', sport: 'soccer', opening_type: 'sub', facility: fac('erie2', 40.031, -105.052) }),
    opening({ id: 'c', sport: 'basketball', facility: fac('erie2', 40.031, -105.052) }),
    opening({ id: 'd', sport: 'volleyball', opening_type: 'free_agent_roster', facility: fac('boulder', 40.0, -105.27) }),
  ]);
  const size = { width: 400, height: 600 };
  // Zoomed out over the metro: the two Erie spots are a few points apart and share a pin.
  const out = clusterPins(groups, [-105.4, 39.6, -104.8, 40.3], size);
  assert.deepEqual(out.map((c) => [c.key, c.sports, c.tone, c.openings.length]), [
    ['erie1+erie2', ['basketball', 'soccer'], 'urgent', 3],
    ['boulder', ['volleyball'], 'league', 1],
  ]);
  // Zoomed in on Erie: they separate.
  const near = clusterPins(groups, [-105.06, 40.025, -105.04, 40.036], size);
  assert.deepEqual(near.map((c) => c.key), ['erie1', 'erie2', 'boulder']);
  // Before the map reports its view: no grouping.
  assert.equal(clusterPins(groups, null, size).length, 3);
});

test('join screen: date, league night, spots, level, button words', () => {
  const sub = opening({ opening_type: 'sub', starts_at: at(20, 45), gender_needed: 'female', skill_tier: 'intermediate', division: 'Co-Ed Rec' });
  assert.equal(detailWhen(sub), 'Tue, Jan 12 · 8:45 PM');
  assert.equal(spotsLine(sub), '1 spot open · female');
  assert.equal(levelLine(sub), 'Intermediate · Co-Ed Rec');
  assert.equal(submitLabel(sub), 'Claim Spot');
  assert.equal(leagueNight(sub), null);

  const run = opening({ opening_type: 'pickup', spots_total: 12, spots_filled: 6, gender_needed: 'any' });
  assert.equal(spotsLine(run), '6 of 12 spots open');
  assert.equal(submitLabel(run), 'Join Run');
  assert.equal(spotsLine({ ...run, spots_filled: 12 }), 'Full');

  const league = opening({
    opening_type: 'free_agent_roster',
    spots_total: 3,
    gender_needed: 'any',
    league: { id: 'l1', league_name: 'Westminster Winter Soccer', season: 'Winter 2027', day_of_week: 2, start_time: '19:15', division: 'Co-Ed', skill_tier: 'rec', facility_id: 'f1' } as SportOpening['league'],
  });
  assert.equal(leagueNight(league), 'Tuesdays at 7:15 PM · Winter 2027');
  assert.equal(spotsLine(league), '3 roster spots open');
  assert.equal(submitLabel(league), 'Join Team');
});

test('join screen: contact the organizer, else SubLink support', () => {
  const plain = opening({ id: 'o9', title: 'Need a Keeper' });
  const fallback = contactOptions(plain, 'support@sublink.team');
  assert.equal(fallback.length, 1);
  assert.equal(fallback[0].kind, 'support');
  assert.match(fallback[0].url, /^mailto:support@sublink\.team\?subject=Question%20about%20an%20opening%3A%20Need%20a%20Keeper&body=/);
  assert.match(decodeURIComponent(fallback[0].url), /sublink\.team\/o\/o9/);

  const withDesk = contactOptions(
    opening({ contact: { name: 'Rec Desk', phone: '(303) 555-0100', email: 'rec@example.org', url: 'https://example.org/leagues' } }),
    'support@sublink.team',
  );
  assert.deepEqual(withDesk.map((x) => [x.kind, x.label]), [
    ['phone', 'Call Rec Desk'],
    ['email', 'Email Rec Desk'],
    ['web', 'Rec Desk website'],
  ]);
  assert.equal(withDesk[0].url, 'tel:3035550100');
  // Only web links open as websites.
  assert.equal(contactOptions(opening({ contact: { url: 'javascript:alert(1)' } }), 'x@y.z')[0].kind, 'support');
});

test("SubLink's waiver is asked for once per account; a league's own waiver when the opening has one", () => {
  const plain = opening();
  const own = { version: 'wsc-2027', title: 'Westminster waiver', url: 'https://example.org/waiver' };
  // Never accepted: SubLink's, plus the league's if there is one.
  assert.deepEqual(waiversToAccept(plain, []), [SUBLINK_WAIVER]);
  assert.deepEqual(waiversToAccept(opening({ waiver: own }), []), [SUBLINK_WAIVER, own]);
  // Accepted before (in the app or on sublink.team): only the league's.
  assert.deepEqual(waiversToAccept(plain, [SUBLINK_WAIVER.version]), []);
  assert.deepEqual(waiversToAccept(opening({ waiver: own }), [SUBLINK_WAIVER.version, 'wsc-2027']), [own]);
  // An older SubLink version doesn't count: the new wording has to be accepted.
  assert.deepEqual(waiversToAccept(plain, ['sublink-standard-2027-01-draft']), [SUBLINK_WAIVER]);
  assert.ok(SUBLINK_WAIVER.text?.includes('misconduct'));
});

test('accepted waiver lists merge without repeats', () => {
  assert.deepEqual(mergeVersions(['a', 'b'], ['b', 'c', '', 'a']), ['a', 'b', 'c']);
});

test('directions open Google Maps to the facility', () => {
  assert.equal(directionsUrl({ latitude: 40.0501, longitude: -105.0499 }), 'https://www.google.com/maps/dir/?api=1&destination=40.0501,-105.0499');
});
