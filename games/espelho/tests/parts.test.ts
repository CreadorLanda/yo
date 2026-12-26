import { describe, expect, test } from 'bun:test';
import { MOVED, anyLook, PAIRS, readLook, writeLook } from '../../../sdk/world/src/look';
import { chosen, forPicture, keyOf, PARTS, withOne } from '../src/parts';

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
      list.names.forEach((_, n) => {
        // Glasses have a place of their own, and these two numbers are read as that.
        if (list.id === 'wear' && n in MOVED) return;
        const it = withOne(nzinga, list, n);
        expect(chosen(it, list)).toBe(n);
        expect(readLook(writeLook(it))).toEqual(it);
        for (const other of lists) if (other !== list) expect(chosen(it, other)).toBe(chosen(nzinga, other));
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
});
