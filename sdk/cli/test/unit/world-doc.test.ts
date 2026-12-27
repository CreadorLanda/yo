import { describe, expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { readWorld, writeWorld, type Thing } from '../../../world/src/format.ts';
import { between, merged, same } from '../../src/world/change.ts';
import { Doc } from '../../src/world/doc.ts';

const LARGO = writeWorld(readWorld(readFileSync(path.join(import.meta.dir, '../../../world/worlds/largo.world.json'), 'utf8')).world);
/** The same numbers each time, out of one. */
function luck(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const open = (text = LARGO, seed = 1) => new Doc(text, () => 0, luck(seed));
/** As somebody would write it by hand: the same world in other letters. */
const byHand = JSON.stringify(JSON.parse(LARGO), null, 2);

describe('a world that is being made', () => {
  test('a file that was only opened is not another one', () => {
    expect(open(byHand).text).toBe(byHand);
    expect(open(byHand).waits).toBe(false);
  });

  test('one gesture is one step, and undoing it gives the file back byte by byte', () => {
    const doc = open(byHand);
    const id = doc.things[3].id;
    doc.begin('move');
    for (let i = 1; i <= 30; i++) doc.put({ ...doc.thing(id)!, at: [i / 10, 2, 0] });
    expect(doc.end()).toBe(true);
    expect(doc.thing(id)!.at).toEqual([3, 2, 0]);
    expect(doc.waits).toBe(true);
    expect(doc.undo()).toBe(true);
    expect(doc.text).toBe(byHand);
    expect(doc.undo()).toBe(false);
    doc.redo();
    expect(doc.thing(id)!.at).toEqual([3, 2, 0]);
  });

  test('a change of one thing is a change of one line', () => {
    const doc = open();
    doc.put({ ...doc.things[4], turn: 33 });
    const [a, b] = [LARGO.split('\n'), doc.text.split('\n')];
    expect(b.length).toBe(a.length);
    expect(b.filter((l, i) => l !== a[i]).length).toBe(1);
  });

  test('a gesture that is given up leaves nothing behind', () => {
    const doc = open();
    doc.choose([doc.things[0].id]);
    doc.begin('move');
    doc.put({ ...doc.things[0], at: [50, 0, 50] });
    doc.remove([doc.things[1].id]);
    doc.shape('heights', (land) => {
      land.heights.fill(9);
      return [0, 0, land.cells, land.cells];
    });
    doc.cancel();
    expect(doc.text).toBe(LARGO);
    expect(doc.canUndo).toBeNull();
    expect(doc.chosen.size).toBe(1);
  });

  test('what is chosen comes back with what was done to it', () => {
    const doc = open();
    const [a, b] = doc.things;
    doc.choose([a.id, b.id]);
    doc.remove(doc.chosen);
    expect(doc.chosen.size).toBe(0);
    doc.undo();
    expect([...doc.chosen]).toEqual([a.id, b.id]);
  });

  test('presses of an arrow that come close together are one step', () => {
    let now = 0;
    const doc = new Doc(LARGO, () => now);
    const id = doc.things[0].id;
    const nudge = () => doc.step('move', () => doc.put({ ...doc.thing(id)!, at: [doc.thing(id)!.at[0] + 1, 0, 0] }), 'nudge');
    nudge();
    now += 200;
    nudge();
    now += 5000;
    nudge();
    doc.undo();
    doc.undo();
    expect(doc.text).toBe(LARGO);
  });

  test('a thousand changes of any kind, undone and done again', () => {
    for (const seed of [1, 2, 3]) {
      const next = luck(seed);
      const doc = open(byHand, seed);
      const at = (n: number) => Math.floor(next() * n);
      const texts = [doc.text];
      let where = 0;
      const some = () => doc.things[at(doc.things.length)];
      const kinds: (() => void)[] = [
        () => doc.put({ id: doc.fresh(), piece: 'coin', at: [at(80) - 40, 1, at(80) - 40] }),
        () => doc.put({ id: doc.fresh(), piece: 'crate', at: [0, 1, 0] }, 'put', at(doc.things.length)),
        () => some() && doc.put({ ...some(), at: [next() * 9, next() * 9, next() * 9], turn: at(700) - 300 }),
        () => some() && doc.put({ ...some(), does: { move: { by: [0, at(5) + 1, 0], in: 2 } } }),
        () => doc.remove([some()?.id, some()?.id].filter(Boolean)),
        () => doc.set({ sky: { ...doc.sky, haze: Math.round(next() * 100) / 100 } }),
        () => doc.set({ starts: [...doc.starts, { at: [at(9), 0, 0] as [number, number, number], turn: 0 }].slice(-16) }),
        () => doc.remove(['@0', some()?.id].filter(Boolean)),
        () => doc.setLand(doc.land && { ...doc.land, water: at(4) }),
        () => {
          const land = doc.land;
          if (land && next() < 0.2) doc.setLand({ side: 40, cells: 20, water: null, beyond: 'nothing', heights: new Float32Array(21 * 21).fill(at(5)), paint: new Uint8Array(21 * 21) });
        },
        () =>
          doc.shape('heights', ({ heights, cells }) => {
            const [i, j] = [at(cells - 6), at(cells - 6)];
            for (let b = j; b < j + 6; b++) for (let a = i; a < i + 6; a++) heights[b * (cells + 1) + a] += next() - 0.4;
            return [i, j, i + 5, j + 5];
          }),
        () =>
          doc.shape('paint', ({ paint, cells }) => {
            const i = at(cells);
            paint[i * (cells + 1) + i] = at(12);
            return [i, i, i, i];
          }),
        // Several at once, as a gesture is.
        () =>
          doc.step('copy', () => {
            for (let k = 0; k < 4; k++) kinds[at(kinds.length - 1)]();
          }),
      ];
      for (let n = 0; n < 1000; n++) {
        const how = next();
        if (how < 0.2 && where) {
          doc.undo();
          expect(doc.text === texts[--where]).toBe(true);
        } else if (how < 0.3 && where < texts.length - 1) {
          doc.redo();
          expect(doc.text === texts[++where]).toBe(true);
        } else {
          const version = doc.canUndo && doc.text;
          kinds[at(kinds.length)]();
          if (doc.canRedo !== null) continue;
          if (doc.text === version && doc.text === texts[where] && !stepped(doc, where)) continue;
          texts.length = ++where;
          texts.push(doc.text);
        }
      }
      while (doc.undo()) where--;
      expect(where).toBe(0);
      expect(doc.text).toBe(byHand);
      while (doc.redo());
      expect(doc.text === texts.at(-1)).toBe(true);
      // What was made is what is read again.
      expect(writeWorld(readWorld(doc.text).world)).toBe(doc.text);
    }
    // A busy computer has all the time it needs.
  }, 60_000);
});
const stepped = (doc: Doc, where: number) => (doc as unknown as { done: number }).done !== where;

describe('the file, changed by somebody else', () => {
  const change = (text: string, how: (things: Thing[]) => Thing[]) => {
    const { world } = readWorld(text);
    return writeWorld({ ...world, things: how([...world.things]) });
  };

  test('comes in as one step that can be undone', () => {
    const doc = open(byHand);
    const theirs = change(LARGO, (t) => [...t.slice(1), { id: 'nova', piece: 'coin', at: [1, 2, 3] }]);
    expect(doc.outside(theirs)).toBe(true);
    expect(doc.text).toBe(theirs);
    expect(doc.waits).toBe(false);
    expect(doc.canUndo).toBe('outside');
    doc.undo();
    expect(doc.text).toBe(byHand);
    expect(doc.waits).toBe(true);
    doc.redo();
    expect(doc.text).toBe(theirs);
  });

  test('what was done here and not written yet stays, beside what was done there', () => {
    const doc = open();
    const [a, b, c] = doc.things;
    doc.put({ ...a, at: [1, 1, 1] });
    doc.remove([b.id]);
    const theirs = change(LARGO, (t) => t.map((it) => (it.id === a.id ? { ...it, color: 'coral' } : it.id === c.id ? { ...it, at: [9, 9, 9] } : it)));
    doc.outside(theirs);
    expect(doc.thing(a.id)).toMatchObject({ at: [1, 1, 1], color: 'coral' });
    expect(doc.thing(b.id)).toBeUndefined();
    expect(doc.thing(c.id)!.at).toEqual([9, 9, 9]);
    expect(doc.waits).toBe(true);
    // Undoing goes back over what they did, and then over what was done here.
    while (doc.undo());
    expect(doc.text).toBe(LARGO);
  });

  test('one that is broken is not written over, and does not take away what is here', () => {
    const doc = open();
    doc.put({ ...doc.things[0], at: [7, 7, 7] });
    doc.outside(LARGO.slice(0, 500));
    expect(doc.broken?.rule).toBe('json.broken');
    expect(doc.things[0].at).toEqual([7, 7, 7]);
    expect(doc.waits).toBe(false);
    const fixed = change(LARGO, (t) => t.map((it, i) => (i === 1 ? { ...it, color: 'mint' } : it)));
    doc.outside(fixed);
    expect(doc.broken).toBeNull();
    expect(doc.things[0].at).toEqual([7, 7, 7]);
    expect(doc.things[1].color).toBe('mint');
  });

  test('its own words, that come back from the disk, are nothing new', () => {
    const doc = open();
    doc.put({ ...doc.things[0], at: [7, 7, 7] });
    const { text } = doc;
    doc.saved(text);
    expect(doc.outside(text)).toBe(false);
    expect(doc.waits).toBe(false);
  });

  test('from one world to another and to a third, whatever their order', () => {
    const next = luck(9);
    const { world } = readWorld(LARGO);
    const mixed = (n: number): Thing[] => [...world.things].sort(() => next() - 0.5).slice(0, n).map((t) => (next() < 0.3 ? { ...t, at: [next(), 0, 0] } : t));
    for (let k = 0; k < 60; k++) {
      const doc = open(writeWorld({ ...world, things: mixed(40) }), k);
      const to = writeWorld({ ...world, things: mixed(50) });
      const was = doc.text;
      doc.outside(to);
      expect(doc.text === to).toBe(true);
      doc.undo();
      expect(doc.text === was).toBe(true);
      expect(between(readWorld(to).world, readWorld(to).world)).toEqual([]);
    }
  });

  test('two people who shape the ground in two places both find it shaped', () => {
    const base = readWorld(LARGO).world;
    const [mine, theirs] = [readWorld(LARGO).world, readWorld(LARGO).world];
    mine.land!.heights[5] = 3;
    theirs.land!.heights[900] = 4;
    theirs.land!.paint[7] = 6;
    const all = merged(base, mine, theirs);
    expect([all.land!.heights[5], all.land!.heights[900], all.land!.paint[7]]).toEqual([3, 4, 6]);
    expect(same(all.things, base.things)).toBe(true);
  });
});
