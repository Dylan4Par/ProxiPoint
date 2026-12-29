import { test } from 'node:test';
import assert from 'node:assert/strict';
import { askState, leagueLine, needLine, openingFacility, teamsNeedLine, wantedLine, type TeamOpening } from './teamOpenings';

test('need line', () => {
  assert.equal(needLine({ spots: 2, gender: 'any', level: 'intermediate' }), 'Needs 2 players · Intermediate');
  assert.equal(needLine({ spots: 1, gender: 'female', level: 'any' }), 'Needs 1 woman');
  assert.equal(needLine({ spots: 3, gender: 'male', level: 'rec' }), 'Needs 3 men · Rec');
});

test('league and positions', () => {
  assert.equal(leagueLine({ leagueName: 'Westminster Spring Softball', division: null, night: 'Thursday' }), 'Westminster Spring Softball · Thursday');
  assert.equal(wantedLine({ sport: 'volleyball', positions: ['setter', 'libero'] }), 'Setter / Libero');
  assert.equal(wantedLine({ sport: 'volleyball', positions: [] }), null);
  assert.equal(teamsNeedLine(1), '1 team needs players');
  assert.equal(teamsNeedLine(3), '3 teams need players');
});

test('map spot only for a league typed in', () => {
  const o = { id: 'x', leagueId: null, lat: 40, lng: -105, placeName: 'Erie Park', leagueName: 'Erie League', teamName: 'Dig Dug' } as TeamOpening;
  assert.deepEqual(openingFacility(o), { id: 'team-place-x', name: 'Erie Park', latitude: 40, longitude: -105, is_verified: false });
  assert.equal(openingFacility({ ...o, leagueId: 'l1' }), null);
  assert.equal(openingFacility({ ...o, lat: null }), null);
});

test('my button', () => {
  assert.equal(askState({ onTeam: true, myRequest: null }), 'on_team');
  assert.equal(askState({ onTeam: false, myRequest: 'approved' }), 'approved');
  assert.equal(askState({ onTeam: false, myRequest: 'withdrawn' }), 'ask');
});

import { askerLine, askStatusLabel } from './teamOpenings';

test('captain sees the asker', () => {
  assert.equal(askerLine({ level: 'intermediate', positions: ['setter'], played: 12, noShows: 1 }, 'volleyball'), 'Intermediate · Setter · 12 games · 1 no-show');
  assert.equal(askerLine({ level: null, positions: [], played: 1, noShows: 0 }, 'volleyball'), '1 game');
  assert.equal(askStatusLabel('pending'), null);
  assert.equal(askStatusLabel('joined'), 'On the roster');
});

import { visibleTeamOpenings } from './teamOpenings';

test('Discover filters', () => {
  const base = { onTeam: false, status: 'open', sport: 'volleyball', distanceM: 5000 } as TeamOpening;
  const all = [base, { ...base, sport: 'softball' }, { ...base, onTeam: true }, { ...base, distanceM: 50000 }];
  assert.equal(visibleTeamOpenings(all, { sport: 'all' }).length, 3);
  assert.equal(visibleTeamOpenings(all, { sport: 'volleyball', maxDistanceMeters: 24000 }).length, 1);
});

import { teamOpeningMapItems } from './recListings';

test('map items only for typed-in leagues with a place, on All and Leagues', () => {
  const base = { id: 'a', teamName: 'Dig Dug', onTeam: false, status: 'open', sport: 'volleyball', distanceM: 1000, leagueId: null, lat: 40, lng: -105, placeName: 'Erie Park' } as TeamOpening;
  const f = { segment: 'all', sport: 'all' } as Parameters<typeof teamOpeningMapItems>[1];
  const items = teamOpeningMapItems([base, { ...base, id: 'b', leagueId: 'l1' }], f);
  assert.equal(items.length, 1);
  assert.equal(items[0].kind, 'team_opening');
  assert.equal(items[0].facility.name, 'Erie Park');
  assert.equal(teamOpeningMapItems([base], { ...f, segment: 'pickup' }).length, 0);
});
