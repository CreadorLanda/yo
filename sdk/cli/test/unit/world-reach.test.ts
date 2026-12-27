import { describe, expect, test } from 'bun:test';
import { GROUNDS, writeWorld, type Land, type Thing, type WorldFile } from '../../../world/src/format.ts';
import { PIECES } from '../../../world/src/pieces/index.ts';
import { Doc } from '../../src/world/doc.ts';
import { hangs, hop, isThere, jumps, Reach, topOf } from '../../src/world/reach.ts';
import { Shapes, Space } from '../../src/world/space.ts';
import { outOfReach } from '../../src/world/wrong.ts';

const shapes = new Shapes(PIECES);
const flat = (high: (x: number, z: number) => number = () => 1, water: number | null = 0): Land => {
  const [side, cells] = [80, 80];
  const n = cells + 1;
  return { side, cells, water, beyond: 'hills', paint: new Uint8Array(n * n).fill(GROUNDS.indexOf('grass')), heights: Float32Array.from({ length: n * n }, (_, k) => high((k % n) - 40, Math.floor(k / n) - 40)) };
};
const world = (things: Thing[], land: Land | null = flat(), at: [number, number, number] = [0, 1, 0]): WorldFile => ({ name: 'x', land, sky: { look: 'noon', clouds: 0, haze: 0, wind: 0 }, starts: [{ at, turn: 0 }], things });
async function look(things: Thing[], land?: Land | null, at?: [number, number, number]) {
  const doc = new Doc(writeWorld(world(things, land, at)));
  const space = await Space.open(doc, shapes);
  const reach = new Reach(space);
  for (const _ of reach.run());
  return { doc, space, reach };
}
const pad = (id: string, at: [number, number, number], more: Partial<Thing> = {}): Thing => ({ id, piece: 'pad.round', at, ...more });

describe('how far a person gets', () => {
  test('the numbers are those of the kit: 1.6 m up, and 4.5 m far at a run', () => {
    expect(jumps(0)!).toBeGreaterThan(4);
    expect(jumps(0)!).toBeLessThan(4.6);
    expect(jumps(1.6)).not.toBeNull();
    expect(jumps(1.8)).toBeNull();
    expect(jumps(-6)!).toBeGreaterThan(jumps(0)!);
  });

  test('where one stands on a round thing is its edge', async () => {
    const { space, doc } = await look([pad('a', [5, 3, 0])]);
    const top = topOf(space, doc.thing('a')!)!;
    expect(top.r).toBeGreaterThan(1.1);
    expect(top.r).toBeLessThan(1.5);
    expect(top.middle[1]).toBeCloseTo(3.42, 1);
  });

  test('from one thing to the next, with what is missing', async () => {
    const { space, doc } = await look([pad('a', [0, 5, 0]), pad('b', [6, 5, 0]), pad('c', [12, 5, 0]), pad('d', [0, 8, 5])]);
    const [a, b, c, d] = doc.things;
    expect(isThere(hop(space, a, b))).toBe(true);
    const far = hop(space, a, c)!;
    expect(far.up).toBe(0);
    expect(far.far).toBeGreaterThan(4.5);
    expect(hop(space, a, d)!.up).toBeCloseTo(1.4, 1);
  });
});

test('hands that catch an edge take people higher than a jump', async () => {
  const { space, doc } = await look([pad('a', [0, 5, 0]), pad('b', [0, 7.7, 4]), pad('c', [4, 8.6, 0])]);
  const [a, b, c] = doc.things;
  expect(isThere(hop(space, a, b))).toBe(false);
  hangs(true);
  try {
    expect(isThere(hop(space, a, b))).toBe(true);
    expect(isThere(hop(space, a, c))).toBe(false);
  } finally {
    hangs(false);
  }
});

describe('what people get to in a world', () => {
  test('one thing after the other, and not past the gap that is too wide', async () => {
    const { reach } = await look([pad('a', [5, 1.9, 0]), pad('b', [9, 3, 0]), pad('c', [13, 4, 0]), pad('d', [24, 5, 0]), { id: 'm', piece: 'coin', at: [13, 4.4, 0] }, { id: 'n', piece: 'coin', at: [24, 5.4, 0] }]);
    expect([...'abcm'].every((id) => reach.there.has(id))).toBe(true);
    expect(reach.there.has('d')).toBe(false);
    expect(reach.lacks.get('n')!.far + reach.lacks.get('n')!.up).toBeGreaterThan(1);
  });

  test('a spring, a ladder, something that comes to fetch them and a way through all count', async () => {
    const spring = await look([{ id: 's', piece: 'pad.spring', at: [4, 1, 0] }, pad('a', [7, 6, 0])]);
    expect(spring.reach.there.has('a')).toBe(true);
    const without = await look([pad('a', [7, 6, 0])]);
    expect(without.reach.there.has('a')).toBe(false);
    const ladder = await look([{ id: 'l', piece: 'ladder', at: [4, 1, 0] }, pad('a', [4, 4.6, 2.4])]);
    expect(ladder.reach.there.has('a')).toBe(true);
    const lift = await look([pad('u', [4, 1.4, 0], { does: { move: { by: [0, 6, 0], in: 4 } } }), pad('a', [8, 7, 0])]);
    expect(lift.reach.there.has('a')).toBe(true);
    const portal = await look([
      { id: 'p', piece: 'portal', at: [5, 1, 0], does: { send: { to: 'cima' } } },
      { ...pad('a', [20, 20, 0]), name: 'cima' },
      { id: 'm', piece: 'coin', at: [20, 20.4, 0] },
    ]);
    expect(portal.reach.there.has('m')).toBe(true);
  });

  test('a cliff is no way up, and a slope is', async () => {
    const mesa = (steep: number) => flat((x) => Math.min(9, Math.max(1, 1 + (x - 12) * steep)));
    const coin: Thing = { id: 'm', piece: 'coin', at: [32, 9, 0] };
    expect((await look([coin], mesa(6))).reach.there.has('m')).toBe(false);
    expect((await look([coin], mesa(0.7))).reach.there.has('m')).toBe(true);
    // And with a ladder beside it, the cliff is one.
    const up = await look([coin, { id: 'l', piece: 'ladder', at: [12.4, 1, 0], turn: 90, size: [1, 2, 1] }], mesa(6));
    expect(up.reach.there.has('m')).toBe(true);
  });

  test('a world with no ground at all', async () => {
    const { reach } = await look([pad('a', [0, 0, 0]), pad('b', [5, 0.5, 0]), { id: 'm', piece: 'coin', at: [5, 1, 0] }, pad('z', [30, 0, 0])], null, [0, 0.42, 0]);
    expect([reach.there.has('m'), reach.there.has('z')]).toEqual([true, false]);
  });

  test('four thousand things are looked at in little pieces', async () => {
    const things: Thing[] = Array.from({ length: 4000 }, (_, i) => {
      const at: [number, number, number] = [(i % 63) * 1.2 - 38, 1, Math.floor(i / 63) * 1.2 - 38];
      return i % 40 === 0 ? { id: `c${i}`, piece: 'coin', at: [at[0], 2, at[2]] } : i % 25 === 0 ? pad(`p${i}`, [at[0], 1.9, at[2]]) : { id: `t${i}`, piece: i % 3 ? 'tree.round' : 'crate', at };
    });
    const doc = new Doc(writeWorld(world(things)));
    const space = await Space.open(doc, shapes);
    space.under(0, 0);
    const reach = new Reach(space);
    let [longest, all] = [0, 0];
    for (let run = reach.run(), from = performance.now(); !run.next().done; from = performance.now()) {
      longest = Math.max(longest, performance.now() - from);
      all += performance.now() - from;
    }
    console.log(`4000 things: ${all.toFixed(0)} ms, the longest piece ${longest.toFixed(0)} ms`);
    expect(reach.there.has('c0')).toBe(true);
  }, 60_000);
});

test('a guide is nothing to stand on, and nothing to get to', async () => {
  const { space, reach } = await look([pad('a', [0, 1.4, 6], { guide: true }), { id: 'c', piece: 'coin', at: [0, 9, 0], guide: true }]);
  expect(reach.there.size).toBe(0);
  expect(outOfReach(space, reach)).toEqual([]);
  expect(topOf(space, space.doc.things[0])).toBeNull();
});
