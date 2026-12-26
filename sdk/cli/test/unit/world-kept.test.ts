import { describe, expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { MOST, readWorld, type Thing } from '../../../world/src/format.ts';
import { Doc } from '../../src/world/doc.ts';
import { luckOf as luck } from '../../src/world/luck.ts';

/** What this kit does not understand is never lost by a gesture on something else. */
const at = (x: number, y = 0, z = 0) => [x, y, z] as [number, number, number];
const file = (more: object, things: unknown[]) => JSON.stringify({ format: 'zwo.world', version: 1, name: 'A', ...more, things });
const open = (text: string, seed = 1) => new Doc(text, () => 0, luck(seed));
const said = (doc: Doc) => JSON.parse(doc.text) as { things: Record<string, unknown>[]; starts: unknown[]; land: Record<string, unknown>; [k: string]: unknown };
const coin: Thing = { id: 'new1', piece: 'coin', at: at(1, 1, 1) };

describe('what is not understood', () => {
  test('fields of a newer kit stay where they are, and what is changed beside them is changed', () => {
    const glows = { id: 'b', piece: 'bench', at: at(2), glow: 3, does: { teleports: { to: 'x' }, spin: { in: 3, wobble: 2 } }, with: { shine: 4 }, tags: ['a', 7, 'b'] };
    const doc = open(file({ fog: { near: 3 }, regions: [{ a: 1 }], sky: { look: 'noon', stars: 9 } }, [{ id: 'a', piece: 'coin', at: at(0) }, glows]));
    doc.put({ ...doc.thing('b')!, at: at(3), tags: ['a', 'b', 'new'] });
    doc.set({ sky: { ...doc.sky, look: 'night' } });
    expect(said(doc)).toMatchObject({ fog: { near: 3 }, regions: [{ a: 1 }], sky: { look: 'night', stars: 9 } });
    expect(said(doc).things[1]).toEqual({ ...glows, at: at(3), tags: ['a', 'b', 'new', 7] });
    // Taking a doing away takes that one, and leaves those that nobody here knows.
    doc.put({ ...doc.thing('b')!, does: undefined });
    expect(said(doc).things[1].does).toEqual({ teleports: { to: 'x' } });
    while (doc.undo());
    expect(said(doc).things[1]).toEqual(glows);
  });

  test('a thing that cannot be read stays in its place, and its name is not given to another', () => {
    const bad = [{ id: 'x', piece: 'crate', place: at(1) }, { id: 'y', piece: 'Tree.Palm', at: at(1) }, 7, { id: 'z', piece: 'coin', at: [1, 2, '3'] }];
    const doc = open(file({}, [bad[0], { id: 'a', piece: 'coin', at: at(0) }, bad[1], bad[2], { id: 'b', piece: 'coin', at: at(5) }, bad[3]]));
    doc.put(coin);
    expect(said(doc).things.map((t) => t.id ?? t)).toEqual(['x', 'a', 'y', 7, 'b', 'z', 'new1']);
    doc.remove(['a']);
    for (const it of bad) expect(said(doc).things).toContainEqual(it as never);
    expect(doc.room).toBe(MOST.things - 2 - 4);
  });

  test('what was written by hand keeps its shape until it is changed', () => {
    const hand = { id: 'a', piece: 'coin', at: at(0), size: 1, turn: 725, still: true };
    const doc = open(file({}, [hand, { piece: 'coin', at: at(1) }]));
    doc.put(coin);
    expect(said(doc).things.slice(0, 2)).toEqual([hand, { id: 't1', piece: 'coin', at: at(1) }]);
    expect(said(doc).sky).toBeUndefined();
    doc.put({ ...doc.thing('a')!, turn: 90 });
    expect(said(doc).things[0]).toEqual({ ...hand, turn: 90 });
  });

  test('more things than fit are all still in the file, and no more can be put', () => {
    const many = Array.from({ length: 4300 }, (_, i) => ({ id: `q${i.toString(36)}`, piece: 'coin', at: at(i % 90) }));
    const doc = open(file({}, many));
    let full = 0;
    doc.full = () => full++;
    doc.put(coin);
    expect([doc.things.length, full, doc.waits]).toEqual([MOST.things, 1, false]);
    doc.put({ ...doc.things[0], at: at(7) });
    expect(said(doc).things).toHaveLength(4300);
    expect(said(doc).things.slice(1)).toEqual(many.slice(1));
    const fits = open(file({}, many.slice(0, 3999)));
    fits.putAll([coin, { ...coin, id: 'new2' }]);
    expect(fits.things.length).toBe(MOST.things);
  });

  test('a file of a newer kit, or a ground that cannot be read, is not written before somebody says so', () => {
    for (const more of [{ version: 2 }, { land: { side: 32, cells: 16, water: 0, beyond: 'sea', heights: 'AAAA' } }]) {
      const doc = open(file(more, [{ id: 'a', piece: 'coin', at: at(0) }]));
      doc.put(coin);
      expect([doc.asks?.level, doc.broken, doc.waits]).toEqual(['error', null, false]);
      doc.allow();
      expect(doc.waits).toBe(true);
      expect(said(doc)).toMatchObject(more);
      expect(said(doc).things).toHaveLength(2);
    }
  });

  test('ground of a kind that is not known stays where nobody painted', () => {
    const paint = new Uint8Array(17 * 17);
    [paint[3], paint[40]] = [200, 201];
    const doc = open(file({ land: { side: 32, cells: 16, water: null, beyond: 'hills', soil: 'deep', paint: Buffer.from(paint).toString('base64') } }, []));
    doc.shape('paint', (l) => {
      l.paint[40] = 2;
      l.paint[41] = 2;
      return [0, 0, 16, 16];
    });
    const { land } = said(doc);
    const now = Buffer.from(land.paint as string, 'base64');
    expect([now[3], now[40], now[41], land.soil]).toEqual([200, 2, 2, 'deep']);
  });

  test('what somebody else wrote meanwhile brings its own, and what they left alone stays', () => {
    const doc = open(file({}, [{ id: 'a', piece: 'coin', at: at(0), glow: 1 }, { id: 'b', piece: 'coin', at: at(1), glow: 2 }]));
    doc.put({ ...doc.thing('a')!, at: at(9) });
    doc.outside(file({ fog: 1 }, [{ id: 'a', piece: 'coin', at: at(0), glow: 5 }]));
    expect(said(doc)).toMatchObject({ fog: 1, things: [{ id: 'a', at: at(9), glow: 5 }] });
    doc.undo();
    expect(said(doc).things.find((t) => t.id === 'b')).toEqual({ id: 'b', piece: 'coin', at: at(1), glow: 2 });
  });

  test('whatever is done in a world with strange things in it, they are there and it reads the same', () => {
    const largo = JSON.parse(readFileSync(path.join(import.meta.dir, '../../../world/worlds/largo.world.json'), 'utf8')) as { things: Record<string, unknown>[] };
    for (let seed = 1; seed <= 12; seed++) {
      const next = luck(seed);
      const strange = structuredClone(largo) as typeof largo & Record<string, unknown>;
      strange.fog = { near: seed };
      strange.things = strange.things.flatMap((t, i) => {
        const it = next() < 0.2 ? { ...t, glow: i, does: { ...(t.does as object), [`new${i}`]: { a: 1 } } } : t;
        return next() < 0.05 ? [it, { id: `lost${i}`, piece: 'coin', place: i }] : [it];
      });
      const doc = open(JSON.stringify(strange), seed);
      const gone = new Set<string>();
      for (let k = 0; k < 120; k++) {
        const t = doc.things[Math.floor(next() * doc.things.length)];
        const how = next();
        if (how < 0.4) doc.put({ ...t, at: at(next() * 20, 1, next() * 20) });
        else if (how < 0.55) doc.put({ ...t, does: next() < 0.5 ? undefined : { spin: { in: 4 } } });
        else if (how < 0.7) doc.put({ ...coin, id: doc.fresh() });
        else if (how < 0.8) doc.remove([t.id]);
        else if (how < 0.93) doc.undo();
        else doc.redo();
      }
      for (const t of strange.things) if (!('place' in t) && !doc.thing(String(t.id))) gone.add(String(t.id));
      const now = new Map(said(doc).things.map((t) => [String(t.id), t]));
      for (const t of strange.things) {
        if (gone.has(String(t.id))) continue;
        const it = now.get(String(t.id))!;
        if ('place' in t) expect(it).toEqual(t);
        if ('glow' in t) expect(it).toMatchObject({ glow: t.glow, does: { [`new${String(t.glow)}`]: { a: 1 } } });
      }
      expect(said(doc).fog).toEqual({ near: seed });
      expect(readWorld(doc.text).world).toEqual(readWorld(JSON.parse(doc.text)).world);
      expect(readWorld(doc.text).world.things).toEqual(doc.world.things);
      while (doc.undo());
      expect(doc.text).toBe(JSON.stringify(strange));
    }
  });
});

describe('the rules', () => {
  test('sentences that are not known stay, and those that are are changed', () => {
    const doc = open(file({ rules: { wins: { who: 'most' }, tide: { every: 30 }, lives: { n: 3, colour: 'coral' } } }, [coin]));
    // What the one coin gives is what counts, though nobody wrote it.
    expect(doc.rules).toEqual({ wins: { who: 'most', of: 'moedas' }, lives: { n: 3 } });
    doc.setRules({ lives: { n: 5 } });
    expect(said(doc).rules).toEqual({ wins: { who: 'most' }, tide: { every: 30 }, lives: { n: 5, colour: 'coral' } });
    doc.setRules({ lives: undefined });
    expect(said(doc).rules).toEqual({ wins: { who: 'most' }, tide: { every: 30 } });
    doc.undo();
    doc.outside(doc.text.replace('"every": 30', '"every": 20').replace('"most"', '"last"'));
    expect(doc.rules).toEqual({ wins: { who: 'last' }, lives: { n: 5 } });
  });
});
