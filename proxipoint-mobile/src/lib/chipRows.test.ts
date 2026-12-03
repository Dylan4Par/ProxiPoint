import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { chipWidth, splitIntoRows } from './chipRows';

const w = (s: string) => chipWidth(s);

describe('splitIntoRows', () => {
  it('uses at most the number of rows asked for, and no more rows than chips', () => {
    assert.deepEqual(splitIntoRows(['#A', '#B'], 3, w), [['#A'], ['#B']]);
    assert.deepEqual(splitIntoRows([], 3, w), []);
    assert.equal((splitIntoRows(['#A', '#B', '#C', '#D', '#E'], 3, w)).length, 3);
  });

  it('puts the first chips at the left, top to bottom', () => {
    const rows = splitIntoRows(['#New', '#Two', '#Three', '#Four'], 3, w);
    assert.deepEqual(rows.map((r) => r[0]), ['#New', '#Two', '#Three']);
  });

  it('keeps every chip once, in order within each row', () => {
    const tags = ['#LiveMusic', '#Comedy', '#FarmersMarket', '#Pickleball', '#Cycling', '#Hiking', '#Networking', '#FamilyFriendly'];
    const rows = splitIntoRows(tags, 3, w);
    assert.deepEqual(rows.flat().sort(), [...tags].sort());
    for (const row of rows) assert.deepEqual(row, tags.filter((t) => row.includes(t)));
  });

  it('balances the rows by width', () => {
    const tags = ['#FarmersMarket', '#A', '#B', '#C', '#D', '#E'];
    const rows = splitIntoRows(tags, 3, w);
    const lengths = rows.map((r) => r.reduce((sum, t) => sum + w(t), 0));
    assert.ok(Math.max(...lengths) - Math.min(...lengths) <= w('#FarmersMarket'));
  });
});
