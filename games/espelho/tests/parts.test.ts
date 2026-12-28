import { describe, expect, test } from 'bun:test';
import { anyLook, PAIRS, readLook, writeLook } from '../../../sdk/world/src/look';
import { chosen, cutOf, forPicture, keyOf, numbersOf, PARTS, said, thrown, withOne } from '../src/parts';
import { tallOf } from '../src/tall';

const lists = PARTS.flatMap((p) => p.lists);
const nzinga = readLook('1.s2h7k0f3t8b0o4w5n10.D9553F.F1E7D2');

describe('what can be chosen in front of the mirror', () => {
  test('everything has a name in both languages, and no two in a list are called the same', () => {
    for (const { id, names } of lists)
      for (const lang of ['pt', 'en'] as const) {
        const all = names.map((n) => n[lang]);
        expect(all.every((n) => n.trim() === n && n.length > 1), id).toBe(true);
        expect(new Set(all).size, `${id} ${lang}`).toBe(all.length);
      }
  });

  test('each choice changes that and nothing else, and is the one that is chosen then', () => {
    for (const list of lists)
      numbersOf(list).forEach((n) => {
        const it = withOne(nzinga, list, n);
        expect(chosen(it, list)).toBe(n);
        expect(writeLook(readLook(writeLook(it)))).toBe(writeLook(it));
        for (const other of lists) if (other !== list && !(list.id === 'bottom' && other.id === 'top')) expect(chosen(it, other)).toBe(chosen(nzinga, other));
      });
  });

  test('a hat does not hide the hair in the pictures of hair, and stays on the person', () => {
    const hair = lists.find((l) => l.id === 'hair')!;
    const straw = { ...nzinga, wear: 3 };
    expect(forPicture(straw, hair, 4)).toMatchObject({ hair: 4, wear: 0 });
    expect(forPicture({ ...nzinga, wear: 5 }, hair, 4).wear).toBe(5);
    expect(withOne(straw, hair, 4).wear).toBe(3);
  });

  test('the colours of hair are shown on hair', () => {
    const colour = lists.find((l) => l.id === 'hairColor')!;
    expect(forPicture({ ...nzinga, hair: 0 }, colour, 2).hair).toBe(3);
  });

  test('glasses are in their own place, and not on the head too', () => {
    const [wear, glasses] = [lists.find((l) => l.id === 'wear')!, lists.find((l) => l.id === 'glasses')!];
    const names = (l: typeof wear) => numbersOf(l).map((n) => l.names[n].pt);
    expect(names(wear).filter((n) => names(glasses).includes(n))).toEqual([]);
    const both = withOne(withOne(nzinga, wear, 1), glasses, 2);
    expect(both).toMatchObject({ wear: 1, glasses: 2 });
  });

  test('a die changes clothes and hair, and leaves the body, the skin and the beard that somebody has', () => {
    const it = readLook('1.s2h7k0f3t8b0o4w1n10e2m4j1c3.D9553F.F1E7D2');
    for (let i = 0; i < 100; i++) {
      expect(thrown(it)).toMatchObject({ skin: 2, build: 3, beard: 4, number: 10 });
      expect(thrown(nzinga).beard ?? 0).toBe(0);
    }
    // What they had on is not left on.
    expect(new Set(Array.from({ length: 100 }, () => thrown(it).glasses ?? 0)).has(0)).toBe(true);
  });

  test('what they say that they are is asked first, and keeps all that somebody had made', () => {
    expect(PARTS[0].lists[0].id).toBe('gender');
    expect(numbersOf(PARTS[0].lists[0])).toEqual([1, 2, 3]);
    for (const n of [1, 2, 3]) {
      expect(said(nzinga, n, false)).toEqual({ ...nzinga, gender: n });
      expect(writeLook(said(nzinga, n, false))).toBe(writeLook(nzinga).replace(/\.D9/, `g${n}.D9`));
    }
  });

  test('somebody new begins with a character of theirs, always the same one, and nothing is out of reach', () => {
    const him = said(nzinga, 1, true);
    expect(said(nzinga, 1, true)).toEqual(him);
    expect(him).toMatchObject({ gender: 1, skin: nzinga.skin, main: nzinga.main });
    expect(said(nzinga, 3, true)).toEqual({ ...nzinga, gender: 3 });
    for (let i = 0; i < 300; i++) {
      const it = said(anyLook(), 1, true);
      expect([7, 8]).not.toContain(it.top);
      expect([3, 4, 8]).not.toContain(it.bottom);
      expect(thrown(it).gender).toBe(1);
      expect(thrown({ ...nzinga, gender: 2 }).beard ?? 0).toBe(0);
    }
    const top = lists.find((l) => l.id === 'top')!;
    expect(numbersOf(top)).toContain(7);
    expect(withOne(him, top, 7)).toMatchObject({ top: 7, gender: 1 });
  });

  test('no two pictures of different people are taken for the same one', () => {
    const skin = lists.find((l) => l.id === 'skin')!;
    const with_ = (more: object) => keyOf({ ...nzinga, ...more }, skin, 1);
    expect(new Set([with_({}), with_({ glasses: 2 }), with_({ beard: 1 }), with_({ earrings: 1 }), with_({ build: 1 })]).size).toBe(5);
  });

  test('a picture is made again only when it would be another one', () => {
    const [skin, shoes] = [lists.find((l) => l.id === 'skin')!, lists.find((l) => l.id === 'shoes')!];
    expect(keyOf({ ...nzinga, skin: 6 }, skin, 1)).toBe(keyOf(nzinga, skin, 1));
    expect(keyOf({ ...nzinga, skin: 6 }, shoes, 1)).not.toBe(keyOf(nzinga, shoes, 1));
  });

  test('none of the colours that a die throws is without a name', () => {
    const colours = lists.find((l) => l.id === 'colors')!;
    for (let i = 0; i < 200; i++) expect(chosen(anyLook(), colours)).toBeGreaterThanOrEqual(0);
    expect(colours.names).toHaveLength(PAIRS.length);
  });

  test('who chooses shorts or a skirt under a dress takes the dress off, and trousers go under it', () => {
    const bottom = lists.find((l) => l.id === 'bottom')!;
    // Nzinga has a dress on.
    for (const n of [0, 1, 3, 4, 8]) expect(withOne(nzinga, bottom, n)).toMatchObject({ bottom: n, top: 0 });
    for (const n of [2, 5, 6, 7, 9]) expect(withOne(nzinga, bottom, n)).toMatchObject({ bottom: n, top: 8 });
    // So no two pictures of the list are the same person.
    expect(new Set(bottom.names.map((_, n) => keyOf(nzinga, bottom, n))).size).toBe(bottom.names.length);
  });

  test('a tail is seen from behind, and the rest from the front', () => {
    const hair = lists.find((l) => l.id === 'hair')!;
    const tail = hair.names.findIndex((n) => n.en === 'Ponytail');
    expect(cutOf(hair, tail).from).toBeGreaterThan(90);
    expect(cutOf(hair, 1)).toBe(hair.cut);
  });

  test('what a newer app wrote stays, except where something else is chosen', () => {
    const newer = readLook('1.s2h222k0f3t8b0o4w5n10x4.D9553F.F1E7D2');
    const list = (id: string) => lists.find((l) => l.id === id)!;
    expect(writeLook(withOne(newer, list('shoes'), 1))).toBe('1.s2h222k0f3t8b0o1w0n10e1x4.D9553F.F1E7D2');
    expect(writeLook(withOne(newer, list('hair'), 1))).toBe('1.s2h1k0f3t8b0o4w0n10e1x4.D9553F.F1E7D2');
  });

  test('how tall somebody is has their hair and their hat in it', () => {
    const at = (hair: number, wear: number) => tallOf({ ...nzinga, hair, wear });
    expect(at(0, 0)).toBeLessThan(at(4, 0));
    expect(at(4, 0)).toBeLessThan(at(4, 16));
    expect(at(4, 16)).toBeGreaterThan(1.9);
  });
});
