import { describe, expect, test } from 'bun:test';
import { AIMS, capsOf, choose, clockOf, over, played, playOf, PLAYS, read, seated, sideAt, start, triesOf, tryNo, turnOf, winner } from '../src/duel';
import { LEVELS } from '../src/levels';

const luck =
  (seed = 1) =>
  () =>
    (seed = (seed * 16807) % 2147483647) / 2147483647;
const play = (d: ReturnType<typeof start>, got: number[]) => got.reduce(played, d);

describe('a duel', () => {
  test('each one plays the same five, one after the other', () => {
    let d = start(['a', 'b'], 0, luck());
    const seen: string[] = [];
    while (!over(d)) {
      seen.push(`${turnOf(d)}${playOf(d)}`);
      d = played(d, 1);
    }
    expect(seen.length).toBe(PLAYS * 2);
    expect(seen.filter((s) => s[0] === 'a').map((s) => s.slice(1))).toEqual(seen.filter((s) => s[0] === 'b').map((s) => s.slice(1)));
    expect(seen.slice(0, 2).map((s) => s[0])).toEqual(['a', 'b']);
    expect(turnOf(d)).toBeNull();
    // Whoever began is second the next time.
    expect(turnOf(start(['a', 'b'], 1, luck()))).toBe('b');
  });

  test('the plays go from the easier to the harder, all of them different, and there are such plays', () => {
    for (let seed = 1; seed < 200; seed++) {
      const five = choose(luck(seed));
      expect(new Set(five).size).toBe(PLAYS);
      expect(five).toEqual([...five].sort((a, b) => a - b));
      for (const n of five) expect(LEVELS.some((l) => l.id === n)).toBe(true);
    }
  });

  test('the caps of each side are counted, and the one with more wins', () => {
    const d = play(start(['a', 'b'], 0, luck()), [3, 1, 0, 2, 2, 2, 1, 0, 0, 0]);
    expect([capsOf(d, 0), capsOf(d, 1), winner(d)]).toEqual([6, 5, 0]);
    expect(triesOf(d, 1)).toEqual([1, 2, 2, 0, 0]);
    expect(winner(play(start(['a', 'b'], 1, luck()), [1, 1]))).toBeNull();
    // Begun by the other one, the same numbers are of the other side.
    expect(capsOf(play(start(['a', 'b'], 1, luck()), [3, 1]), 1)).toBe(3);
  });

  test('somebody who sits down in the place of whoever left goes on with what there is', () => {
    const d = play(start(['a', 'b'], 0, luck()), [3, 1, 2]);
    expect(seated(d, ['a', 'b'])).toBeNull();
    expect(seated(d, ['a'])).toBeNull();
    const next = seated(d, ['a', 'c'])!;
    expect([next.ids, next.got, turnOf(next)]).toEqual([['a', 'c'], [3, 1, 2], 'c']);
    expect(seated(play(d, [0, 0, 0, 0, 0, 0, 0]), ['a', 'c'])).toBeNull();
  });

  test('the time to aim is only seen in its last ten seconds, and does not go below nothing', () => {
    expect([0, 12, 19.9, 20, 29.2, AIMS, AIMS + 5].map(clockOf)).toEqual([null, null, null, 10, 1, 0, 0]);
  });

  test('no two tries of a room have the same number', () => {
    const all = [0, 1, 2].flatMap((k) => Array.from({ length: 10 }, (_, n) => tryNo(play(start(['a', 'b'], k, luck()), Array<number>(n).fill(0)))));
    expect(new Set(all).size).toBe(30);
  });

  test('what another phone says is read whole, or not at all', () => {
    const d = play(start(['a', 'b'], 2, luck()), [3, 0]);
    expect(read(JSON.parse(JSON.stringify(d)))).toEqual(d);
    expect(sideAt(d)).toBe(0);
    for (const bad of [
      null,
      'x',
      {},
      { ...d, k: -1 },
      { ...d, ids: ['a'] },
      { ...d, plays: [1, 2, 3, 4, 5] },
      { ...d, plays: [2, 3] },
      { ...d, got: [4] },
      { ...d, got: Array(11).fill(0) },
      { ...d, got: [1.5] },
    ])
      expect(read(bad)).toBeNull();
  });
});
