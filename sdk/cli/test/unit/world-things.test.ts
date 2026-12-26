import { describe, expect, test } from 'bun:test';
import { readWorld, writeWorld, type Thing } from '../../../world/src/format.ts';
import { PIECES } from '../../../world/src/pieces/index.ts';
import { Doc } from '../../src/world/doc.ts';
import { luckOf } from '../../src/world/luck.ts';
import { dab, ramp, resized, slopeOf } from '../../src/world/ground.ts';
import { begin, place, RECIPES } from '../../src/world/recipes.ts';
import { Reach } from '../../src/world/reach.ts';
import { find } from '../../src/world/shelf.ts';
import { Shapes, Space } from '../../src/world/space.ts';
import { cut, group, heldOf, movedBy, paste, putHeld, readCut, rename, setDoes, turnedBy, withGroups } from '../../src/world/things.ts';
import { atOnce, goodPlace, inFile, outOfReach, weigh } from '../../src/world/wrong.ts';

const shapes = new Shapes(PIECES);
const file = (things: Thing[], more: object = {}) => writeWorld({ ...readWorld({ format: 'zwo.world', version: 1, land: { side: 80, cells: 64, water: 0, beyond: 'sea' }, starts: [{ at: [0, 0.6, 0], turn: 0 }], ...more }).world, things });
const make = (things: Thing[] = [], more?: object) => new Doc(file(things, more), () => 0, luckOf(4));

describe('the shelf', () => {
  test.each([
    ['árvore', 'tree.'],
    ['arvore', 'tree.'],
    ['tree', 'tree.'],
    ['saltar', 'pad.'],
    ['checkpoint', 'gate.check'],
    ['teleporte', 'portal'],
    ['carro', 'car.'],
    ['imbondeiro', 'tree.baobab'],
    ['imbondero', 'tree.baobab'],
    ['moeda', 'coin'],
    ['door', 'door.slide'],
  ])('%s', (said, id) => {
    expect(find(PIECES, said)[0].id.startsWith(id)).toBe(true);
  });
  test('a spring is among what jumps, and nothing is found for nonsense', () => {
    expect(find(PIECES, 'saltar').map((p) => p.id)).toContain('pad.spring');
    expect(find(PIECES, 'xyzzyqq')).toEqual([]);
    expect(find(PIECES, '').length).toBe(Object.keys(PIECES).length);
  });
});

describe('what is done to things', () => {
  test('copies know of each other, have their own numbers and go together', () => {
    const doc = make([
      { id: 'a', piece: 'door.slide', at: [0, 1, 0], name: 'porta', group: 'g', does: { opens: { by: [0, 3, 0], when: 'button' } } },
      { id: 'b', piece: 'button.floor', at: [2, 1, 0], group: 'g', does: { button: { for: 'porta' } } },
      { id: 'c', piece: 'gate.check', at: [4, 1, 0], does: { check: { n: 3 } } },
    ]);
    const [a, b, c] = paste(doc, readCut(JSON.stringify(cut(doc, ['a', 'b', 'c'])))!, [0, 0, 5], PIECES).map((id) => doc.thing(id)!);
    expect(a.name).toBe('porta 2');
    expect(b.does?.button).toEqual({ for: 'porta 2' });
    expect(c.does?.check).toEqual({ n: 4 });
    expect(a.group).toBe(b.group!);
    expect(a.group).not.toBe('g');
    expect(withGroups(doc, [a.id]).sort()).toEqual([a.id, b.id].sort());
    doc.undo();
    expect(doc.things.length).toBe(3);
  });
  test('another name goes to whoever spoke of the old one', () => {
    const doc = make([
      { id: 'a', piece: 'portal', at: [0, 1, 0], name: 'um' },
      { id: 'b', piece: 'portal', at: [9, 1, 0], does: { send: { to: 'um' } } },
    ]);
    rename(doc, 'a', 'gruta');
    expect(doc.thing('b')!.does!.send).toEqual({ to: 'gruta' });
  });
  test('turned around their middle and back they are where they were', () => {
    const doc = make([
      { id: 'a', piece: 'crate', at: [3, 1, 0], turn: 10 },
      { id: 'b', piece: 'crate', at: [-3, 1, 2] },
    ]);
    const was = doc.text;
    const held = heldOf(doc, ['a', 'b', '@0']);
    putHeld(doc, turnedBy(held, [0, 0, 0], 90), 'turn');
    // As the kit turns: from +z towards +x.
    expect(doc.thing('a')!.at).toEqual([0, 1, -3]);
    expect(doc.starts[0].turn).toBe(90);
    putHeld(doc, held, 'turn');
    expect(doc.text).toBe(was);
    putHeld(doc, movedBy(held, [1, 0, 0]), 'move');
    expect(doc.starts[0].at[0]).toBe(1);
  });
  test('together, and apart again', () => {
    const doc = make([{ id: 'a', piece: 'crate', at: [3, 1, 0] }, { id: 'b', piece: 'crate', at: [0, 1, 0] }]);
    expect(group(doc, ['a', 'b'])).toBe(true);
    expect(group(doc, ['a', 'b'])).toBe(false);
    expect(doc.thing('a')!.group).toBeUndefined();
  });
  test('what a piece does by itself is taken away with false, and is not written when it is as it comes', () => {
    const doc = make([{ id: 'a', piece: 'pad.spring', at: [0, 1, 0] }]);
    setDoes(doc, ['a'], 'bounce', null, PIECES);
    expect(doc.thing('a')!.does).toEqual({ bounce: false });
    setDoes(doc, ['a'], 'bounce', { high: 6 }, PIECES);
    expect(doc.thing('a')!.does).toBeUndefined();
  });
});

describe('the ground', () => {
  test('a slow brush lifts its soft edge too, and undoing it puts everything back', () => {
    const doc = make();
    const was = doc.text;
    doc.begin('shape');
    for (let i = 0; i < 60; i++) doc.shape('heights', (land) => dab(land, { tool: 'up', at: [0, 0], r: 10, much: 0.5, dt: 1 / 60 }));
    doc.end();
    const land = doc.land!;
    const row = Array.from({ length: 9 }, (_, i) => land.heights[32 * 65 + 32 + i] - 0.6);
    expect(row[0]).toBeGreaterThan(1.5);
    for (let i = 1; i < 8; i++) expect(row[i]).toBeLessThan(row[i - 1]);
    expect(row[7]).toBeGreaterThan(0);
    doc.undo();
    expect(doc.text).toBe(was);
  });
  test('a ramp is a straight way up that can be walked', () => {
    const doc = make();
    doc.shape('heights', (land) => dab(land, { tool: 'up', at: [20, 0], r: 8, much: 1, dt: 3 }));
    doc.shape('heights', (land, was) => ramp(land, was.heights, [0, 0], [20, 0], 4));
    const { heights } = doc.land!;
    const at = (x: number) => heights[32 * 65 + Math.round((x / 80 + 0.5) * 64)];
    expect(at(10)).toBeCloseTo((at(0) + at(20)) / 2, 0);
    expect(slopeOf(doc.land!, heights, [0, 0], [20, 0])).toBeGreaterThan(5);
  });
  test('a larger one keeps the middle where it was', () => {
    const { land } = place('island', 3, 100);
    const more = resized(land!, 140);
    expect(more.side / more.cells).toBeCloseTo(land!.side / land!.cells, 1);
    const mid = (l: typeof more) => l.heights[(l.heights.length - 1) / 2];
    expect(mid(more)).toBeCloseTo(mid(land!), 1);
  });
  test.each(RECIPES.map((r) => [r]))('%s: people begin on dry ground, and nothing in it is wrong', async (recipe) => {
    for (const seed of [1, 2, 3, 4]) {
      const doc = make([{ id: 'casa', piece: 'house.small', at: [0, 0.6, 0] }]);
      doc.remove(['casa']);
      begin(doc, recipe, seed);
      const space = await Space.open(doc, shapes);
      expect(atOnce(space, 'pt').map((w) => w.say.pt)).toEqual([]);
      expect(inFile(doc, PIECES)).toEqual([]);
      const n = doc.things.length;
      // Another throw of the die takes the place of the last one.
      begin(doc, recipe, seed);
      expect(doc.things.length).toBe(n);
      doc.undo();
      doc.undo();
      expect(doc.things.length).toBe(0);
    }
  }, 60_000);
});

describe('what is wrong', () => {
  const all = async (doc: Doc) => {
    const space = await Space.open(doc, shapes);
    const look = () => {
      const reach = new Reach(space);
      for (const _ of reach.run());
      return [...atOnce(space, 'pt'), ...outOfReach(space, reach)];
    };
    return { space, look };
  };
  test('each one is found once, and one touch puts it right', async () => {
    const doc = make([
      { id: 'c1', piece: 'gate.check', at: [5, 0.6, 5], does: { check: { n: 2 } } },
      { id: 'c2', piece: 'gate.check', at: [5, 0.6, 12], does: { check: { n: 2 } } },
      { id: 'door', piece: 'door.slide', at: [-5, 0.6, 5], does: { opens: { by: [0, 3, 0], when: 'button' } } },
      { id: 'p1', piece: 'portal', at: [-9, 0.6, -9] },
      { id: 'p2', piece: 'portal', at: [9, 0.6, -9] },
      { id: 'house', piece: 'house.small', at: [15, 0.6, 15] },
      { id: 'coin', piece: 'coin', at: [15, 1, 15] },
      { id: 'high', piece: 'coin', at: [-15, 9, 0] },
      { id: 'far', piece: 'pad.round', at: [20, 8, -20] },
    ]);
    doc.set({ starts: [{ at: [0, -3, 39], turn: 0 }, ...doc.starts] });
    const { look } = await all(doc);
    const found = look();
    expect(found.map((w) => w.rule).sort()).toEqual(['check.twice', 'door.button', 'portal.nowhere', 'portal.nowhere', 'reach.no', 'start.bad', 'take.inside']);
    expect(found.find((w) => w.rule === 'reach.no')!.say.pt).toMatch(/^Ninguém chega a Moeda: faltam \d/);
    for (let i = 0; i < 12; i++) {
      const [first] = look();
      if (!first) break;
      expect(doc.step('fix', () => first.fix!.does(doc))).toBe(true);
    }
    expect(look().map((w) => w.say.pt)).toEqual([]);
    while (doc.undo());
    expect(look().length).toBe(7);
  });
  test('a place to begin that has room', async () => {
    const { space } = await all(make([{ id: 'r', piece: 'rock.round', at: [0, 0.6, 0], size: 3 }]));
    const at = goodPlace(space, [0, 0.6, 0])!;
    expect(space.room(at)).toEqual([]);
  });
  test('a wood of a thousand trees is too much for a phone, and ten are not', async () => {
    const trees = (n: number) => make(Array.from({ length: n }, (_, i) => ({ id: `t${i}`, piece: 'tree.round', at: [(i % 32) * 2.2 - 35, 0.6, Math.floor(i / 32) * 2.2 - 35] as [number, number, number] })));
    const much = async (n: number) => {
      const run = weigh((await all(trees(n))).space);
      for (;;) {
        const it = run.next();
        if (it.done) return it.value.much;
      }
    };
    expect(await much(10)).toBeLessThan(0.5);
    expect(await much(1000)).toBeGreaterThan(1);
  });
});
