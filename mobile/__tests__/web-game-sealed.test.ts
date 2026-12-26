import { describe, expect, test } from 'bun:test';
import nacl from 'tweetnacl';

import { keyFrom, makeKey, opener, openKey, sealer } from '@/data/web-games/sealed';

const table = 'table-1';
const at = (who: string, t = table) => sealer({ table: t, who });

describe('what goes over the wire of a table', () => {
  const key = makeKey(1);

  test('opens for whoever has the key, as said by whoever said it', () => {
    const nzinga = at('nzinga');
    const [packet] = nzinga.seal(key, 'room', '{"olá":"mundo"}');
    const beto = opener({ table });
    expect(beto.kidOf(packet)).toBe(key.kid);
    expect(beto.open('nzinga', key, packet)).toEqual({ inside: 'room', text: '{"olá":"mundo"}' });
    // Neither as somebody else's, nor at another table, nor with another key.
    expect(opener({ table }).open('beto', key, packet)).toBeNull();
    expect(opener({ table: 'table-2' }).open('nzinga', key, packet)).toBeNull();
    expect(opener({ table }).open('nzinga', makeKey(1), packet)).toBeNull();
  });

  test('says nothing of what is in it', () => {
    const secret = 'the king of hearts';
    const [a] = at('nzinga').seal(key, 'room', secret);
    const [b] = at('nzinga').seal(key, 'room', secret);
    const text = (x: Uint8Array) => String.fromCharCode(...x);
    expect(text(a)).not.toContain('king');
    // The same words are never the same bytes.
    expect(text(a.slice(5))).not.toBe(text(b.slice(5)));
  });

  test('is heard once, whoever sends it again', () => {
    const nzinga = at('nzinga');
    const beto = opener({ table });
    const all = Array.from({ length: 50 }, (_, i) => nzinga.seal(key, 'room', `${i}`)[0]);
    expect(all.map((p) => beto.open('nzinga', key, p)?.text)).toEqual(all.map((_, i) => `${i}`));
    for (const p of all) expect(beto.open('nzinga', key, p)).toBeNull();
    // Her game is opened anew, and what she said before is not taken for new.
    const again = at('nzinga');
    expect(beto.open('nzinga', key, again.seal(key, 'room', 'back')[0])?.text).toBe('back');
    for (const p of all) expect(beto.open('nzinga', key, p)).toBeNull();
    expect(beto.open('nzinga', key, again.seal(key, 'room', 'here')[0])?.text).toBe('here');
  });

  test('what comes fast may come in any order, and not from long ago', () => {
    const nzinga = at('nzinga');
    const beto = opener({ table });
    const all = Array.from({ length: 1200 }, (_, i) => nzinga.seal(key, 'room', `${i + 1}`)[0]);
    expect(beto.open('nzinga', key, all[9])?.text).toBe('10');
    expect(beto.open('nzinga', key, all[3])?.text).toBe('4');
    expect(beto.open('nzinga', key, all[1199])?.text).toBe('1200');
    expect(beto.open('nzinga', key, all[800])?.text).toBe('801');
    expect(beto.open('nzinga', key, all[600])).toBeNull();
  });

  test('something large goes in parts, and arrives whole or not at all', () => {
    const nzinga = at('nzinga');
    const text = Array.from({ length: 30_000 }, (_, i) => String.fromCodePoint(0x4e00 + (i % 500))).join('');
    const parts = nzinga.seal(key, 'room', text);
    expect(parts.length).toBe(7);
    expect(Math.max(...parts.map((p) => p.length))).toBeLessThan(15_000);
    const beto = opener({ table });
    parts.slice(0, -1).forEach((p) => expect(beto.open('nzinga', key, p)).toBeNull());
    expect(beto.open('nzinga', key, parts.at(-1)!)?.text).toBe(text);
    // One of them is missing.
    const yara = opener({ table });
    [...parts.slice(0, 3), ...parts.slice(4)].forEach((p) => expect(yara.open('nzinga', key, p)).toBeNull());
    expect(yara.open('nzinga', key, nzinga.seal(key, 'card', 'next')[0])).toEqual({ inside: 'card', text: 'next' });
  });

  test('nonsense opens as nothing', () => {
    const beto = opener({ table });
    const [good] = at('nzinga').seal(key, 'room', 'x');
    for (let i = 0; i < good.length; i++) {
      const bad = good.slice();
      bad[i] ^= 1;
      expect(beto.kidOf(bad) === key.kid ? beto.open('nzinga', key, bad) : null).toBeNull();
      expect(beto.open('nzinga', key, good.slice(0, i))).toBeNull();
    }
    expect(beto.kidOf(new Uint8Array())).toBeNull();
    expect(beto.kidOf(new Uint8Array(200))).toBeNull();
    expect(beto.open('nzinga', key, good)?.text).toBe('x');
  });

  test('a key is of the right length, and has a name that gives nothing of it away', () => {
    expect(keyFrom(new Uint8Array(31), 1)).toBeNull();
    const bytes = nacl.randomBytes(32);
    expect(keyFrom(bytes, 1)).toEqual(keyFrom(bytes, 1));
    expect(keyFrom(bytes, 1)!.kid).toHaveLength(6);
    expect(Buffer.from(bytes).toString('base64url')).not.toContain(keyFrom(bytes, 1)!.kid);
    // In a live, anybody who watches has it.
    expect(openKey('a')).toEqual(openKey('a'));
    expect(openKey('a').kid).not.toBe(openKey('b').kid);
  });
});
