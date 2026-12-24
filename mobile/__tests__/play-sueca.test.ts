import { expect, test } from 'bun:test';

import type { FrenchCard } from '../data/api/play';
import { pointsIn, suecaPoints, suecaSides, suecaWorth, turnPairs } from '../data/play-sueca';

const ranks = [14, 7, 13, 11, 12, 6, 5, 4, 3, 2];

test('the ace, the manilha, the king, the jack, the queen, and then what is worth nothing', () => {
  expect([...ranks].sort((a, b) => suecaWorth({ rank: b }) - suecaWorth({ rank: a }))).toEqual(ranks);
  expect(ranks.map((rank) => suecaPoints({ rank }))).toEqual([11, 10, 4, 3, 2, 0, 0, 0, 0, 0]);
  const deck = ranks.flatMap((rank) => (['h', 'd', 's', 'c'] as const).map((suit) => ({ card: { id: 0, suit, rank } as FrenchCard })));
  expect(pointsIn(deck)).toBe(120);
});

test('a pair is who sits across', () => {
  const view = { seats: ['a', 'b', 'c', 'd'].map((user_id) => ({ user_id, cards: 10, away: false })) };
  expect(suecaSides(view, 'b')).toEqual({ seated: true, mine: 1, pairs: [['a', 'c'], ['b', 'd']], partner: 'd' });
  expect(suecaSides(view, 'c')).toMatchObject({ mine: 0, partner: 'a' });
  expect(suecaSides(view, 'z')).toEqual({ seated: false, mine: 0, pairs: [['a', 'c'], ['b', 'd']], partner: undefined });
});

test('changing the pairs goes through the three there are, and leaves who waits where they wait', () => {
  const pairs = (p: string[]) => [[p[0], p[2]].sort().join(''), [p[1], p[3]].sort().join('')].sort().join(' ');
  const seen: string[] = [];
  let now = ['a', 'b', 'c', 'd', 'e'];
  for (let i = 0; i < 3; i++) {
    seen.push(pairs(now));
    now = turnPairs(now);
    expect(now[4]).toBe('e');
    expect(now[0]).toBe('a');
  }
  expect(new Set(seen).size).toBe(3);
  expect(now).toEqual(['a', 'b', 'c', 'd', 'e']);
  expect(turnPairs(['a', 'b'])).toEqual(['a', 'b']);
});
