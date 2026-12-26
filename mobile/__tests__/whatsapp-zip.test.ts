import { describe, expect, test } from 'bun:test';
import { zipSync } from 'fflate';

import { bytesOf, listZip, readEntry } from '@/data/whatsapp/zip';

const enc = (s: string) => new TextEncoder().encode(s);
const dec = (b: Uint8Array | null) => (b ? new TextDecoder().decode(b) : null);

describe('zip lido aos poucos', () => {
  const zipped = zipSync({
    '_chat.txt': enc('Olá '.repeat(500)),
    'média/foto.jpg': [enc('foto'), { level: 0 }],
    '__MACOSX/._chat.txt': enc('x'),
  });

  test('lista e abre cada ficheiro, comprimido ou não', () => {
    const src = bytesOf(zipped);
    const list = listZip(src);
    expect(list.map((e) => e.name)).toEqual(['_chat.txt', 'média/foto.jpg']);
    expect(dec(readEntry(src, list[0], 1e6))).toBe('Olá '.repeat(500));
    expect(dec(readEntry(src, list[1], 1e6))).toBe('foto');
  });

  test('só lê os pedaços de que precisa', () => {
    const big = zipSync({ 'a.bin': [new Uint8Array(3_000_000), { level: 0 }], '_chat.txt': enc('oi') });
    let read = 0;
    const src = { size: big.length, read: (o: number, n: number) => ((read += n), big.subarray(o, o + n)) };
    const chat = listZip(src).find((e) => e.name === '_chat.txt')!;
    expect(dec(readEntry(src, chat, 1e6))).toBe('oi');
    expect(read).toBeLessThan(100_000);
  });

  test('o que passa do limite não se abre', () => {
    const src = bytesOf(zipped);
    expect(readEntry(src, listZip(src)[0], 100)).toBeNull();
  });

  test('um tamanho falso não enche a memória', () => {
    const list = listZip(bytesOf(zipped));
    const lie = { ...list[0], size: 10 };
    let out: Uint8Array | null = null;
    try {
      out = readEntry(bytesOf(zipped), lie, 1e6);
    } catch {
      out = null;
    }
    expect(out === null || out.length <= 10).toBe(true);
  });

  test('o que não é um zip diz que não é', () => {
    expect(() => listZip(bytesOf(enc('texto qualquer, nada de zip aqui')))).toThrow('not_a_zip');
    expect(() => listZip(bytesOf(new Uint8Array(0)))).toThrow('not_a_zip');
    expect(() => listZip(bytesOf(zipped.subarray(0, 60)))).toThrow();
  });
});
