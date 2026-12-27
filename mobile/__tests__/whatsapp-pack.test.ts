import { expect, mock, test } from 'bun:test';
import nacl from 'tweetnacl';

import type { ImportMeta, ImportRow } from '@/data/whatsapp/pack';

mock.module('expo-crypto', () => ({ getRandomBytes: (n: number) => crypto.getRandomValues(new Uint8Array(n)) }));
const { MAX_PART_BYTES, openMeta, openPart, sealMeta, sealPart, sealRows } = await import('@/data/whatsapp/pack');

const key = nacl.randomBytes(32);
const meta: ImportMeta = { v: 1, source: 'whatsapp', kind: 'direct', title: 'Ana', chatId: null, people: [{ name: 'Eu', me: true }, { name: 'Ana', userId: 'u1' }], count: 2, files: 1, first: 1, last: 2, importedAt: '2026-01-01T00:00:00Z' };
const rows: ImportRow[] = [
  { seq: 40, at: 1, sender: 0, kind: 'text', text: 'Olá 👋' },
  { seq: 41, at: 2, sender: 1, kind: 'image', text: '', file: 'a.jpg' },
  { seq: 42, at: 3, sender: 1, kind: 'text', text: 'Corrigida', edited: true },
  { seq: 43, at: 4, sender: -1, kind: 'system', text: 'criou este grupo' },
  { seq: 44, at: 5, sender: 0, kind: 'deleted', text: '' },
];

test('a descrição e as partes voltam iguais', () => {
  expect(openMeta('i1', sealMeta('i1', meta, key), key)).toEqual(meta);
  const part = { rows, files: [{ name: 'a.jpg', info: { mime: 'image/jpeg', size: 9, id: 'm1', key: 'k', nonce: 'n', w: 3, h: 4 } }] };
  expect(openPart('i1', 3, sealPart('i1', 3, part, key), key)).toEqual(part);
});

test('nada do que foi escrito se lê no que segue para o servidor', () => {
  const sealed = Buffer.from(sealPart('i1', 0, { rows, files: [] }, key)).toString('latin1');
  expect(sealed).not.toContain('Corrigida');
  expect(sealed).not.toContain('a.jpg');
});

test('outra chave, outra importação, outro lugar ou um byte trocado não abrem', () => {
  const sealed = sealPart('i1', 3, { rows, files: [] }, key);
  expect(openPart('i1', 3, sealed, nacl.randomBytes(32))).toBeNull();
  expect(openPart('i2', 3, sealed, key)).toBeNull();
  expect(openPart('i1', 4, sealed, key)).toBeNull();
  const broken = sealed.slice();
  broken[60] ^= 1;
  expect(openPart('i1', 3, broken, key)).toBeNull();
  expect(openPart('i1', 3, new Uint8Array(5), key)).toBeNull();
  expect(openMeta('i2', sealMeta('i1', meta, key), key)).toBeNull();
});

test('texto que não encolhe é repartido até caber', () => {
  const noise = (i: number) => Buffer.from(nacl.randomBytes(9000)).toString('base64') + i;
  const many: ImportRow[] = Array.from({ length: 120 }, (_, seq) => ({ seq, at: seq, sender: 0, kind: 'text', text: noise(seq) }));
  let from = 0;
  let n = 0;
  while (from < many.length) {
    const { data, taken } = sealRows('i1', n, many.slice(from), key);
    expect(taken).toBeGreaterThan(0);
    expect(data.length).toBeLessThanOrEqual(MAX_PART_BYTES);
    expect(openPart('i1', n, data, key)!.rows).toEqual(many.slice(from, from + taken));
    from += taken;
    n++;
  }
  expect(n).toBeGreaterThan(1);
});
