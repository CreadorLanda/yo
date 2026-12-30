import { expect, test } from 'bun:test';
import { Keeper, MOST, OF } from '../src/grade';

/** A phone that needs so long for each grade, and shows no more than so many pictures a second. */
const run = (k: Keeper, cost: number[], shows = 60, seconds = 60, calm = true) => {
  const seen = new Set<number>();
  for (let t = 0; t < seconds * 1000; ) {
    const beat = 1000 / shows,
      ms = Math.ceil(cost[k.at] / beat - 1e-9) * beat;
    k.frame(ms, calm);
    seen.add(k.at);
    t += ms;
  }
  return seen;
};

test('a large phone gets everything, and only while nobody drives', () => {
  const k = new Keeper(3);
  expect(k.at).toBe(3);
  run(k, [2, 3, 4, 6, 10], 60, 60, false);
  expect(k.at).toBe(3);
  run(k, [2, 3, 4, 6, 10]);
  expect(k.at).toBe(MOST);
});

test('a phone goes to what it can draw and stays there', () => {
  const k = new Keeper(3);
  run(k, [9, 14, 22, 40, 90]);
  expect(k.at).toBe(1);
  expect([...run(k, [9, 14, 22, 40, 90])]).toEqual([1]);
});

test('one that crawls is not kept waiting', () => {
  const k = new Keeper(3);
  run(k, [60, 200, 400, 900, 2000], 60, 8);
  expect(k.at).toBe(0);
});

test('one that takes five seconds for each picture gets less too, and one that was put aside for a while does not', () => {
  const k = new Keeper(2);
  for (let i = 0; i < 9; i++) k.frame(5000, true);
  expect(k.at).toBe(0);
  const j = new Keeper(3, 3);
  for (let i = 0; i < 400; i++) j.frame(i % 50 ? 16.7 : 60_000, true);
  expect(j.at).toBe(3);
});

test('one that is hot or saves its battery shows thirty, and gets back what was taken for nothing', () => {
  // It fell to squares here, and stayed there for a week (an iPhone 13 Pro).
  for (const kind of ['strong', 'middle'] as const) {
    const k = new Keeper(OF[kind], OF[kind]);
    run(k, [4, 6, 8, 10, 14], 30, 30);
    expect([k.at, k.most]).toEqual([OF[kind], OF[kind]]);
    run(k, [4, 6, 8, 10, 14], 30, 60);
    expect(k.at).toBe(OF[kind]);
  }
});

test('no phone goes over what its kind is asked for', () => {
  const k = new Keeper(OF.strong, OF.strong);
  run(k, [2, 3, 4, 6, 10]);
  expect(k.at).toBe(OF.strong);
});

test('a phone of 120 pictures a second does not fall to 60 for more to see', () => {
  const k = new Keeper(3);
  run(k, [2, 3, 5, 7, 12], 120);
  expect([k.at, k.most]).toEqual([3, 3]);
});

test('a phone that was never seen', () => {
  expect(OF).toEqual({ weak: 0, middle: 1, strong: 2, whole: 3 });
});
