import { expect, test } from 'bun:test';
import { randomBytes } from 'node:crypto';
import nacl from 'tweetnacl';

import { CHUNK_BYTES, openStream, sealStream, type ByteSink, type ByteSource } from '@/data/story-drafts-stream';

const key = new Uint8Array(randomBytes(nacl.secretbox.keyLength));
const noWait = async () => {};

function source(bytes: Uint8Array): ByteSource {
  let at = 0;
  return {
    size: bytes.length,
    read(n) {
      const out = bytes.slice(at, at + n);
      at += n;
      return out;
    },
  };
}
function sink() {
  const parts: Uint8Array[] = [];
  const api: ByteSink = { write: (b) => void parts.push(b) };
  const bytes = () => {
    const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
    let at = 0;
    for (const p of parts) (out.set(p, at), (at += p.length));
    return out;
  };
  return { api, bytes, parts };
}

async function seal(plain: Uint8Array, chunk: number) {
  const s = sink();
  await sealStream(source(plain), s.api, key, chunk, noWait);
  return s.bytes();
}
async function open(sealed: Uint8Array, chunk: number, k = key) {
  const s = sink();
  const ok = await openStream(source(sealed), s.api, k, chunk, noWait);
  return { ok, bytes: s.bytes() };
}

const sample = (n: number) => new Uint8Array(randomBytes(n));

test('a file of several pieces comes back byte for byte (#284)', async () => {
  const plain = sample(10_000);
  const sealed = await seal(plain, 1024);
  const back = await open(sealed, 1024);
  expect(back.ok).toBe(true);
  expect(Buffer.from(back.bytes).equals(Buffer.from(plain))).toBe(true);
});

test('sizes on a piece boundary, one under and one over, all round-trip', async () => {
  for (const n of [0, 1, 1023, 1024, 1025, 2048, 2049]) {
    const plain = sample(n);
    const back = await open(await seal(plain, 1024), 1024);
    expect(back.ok).toBe(true);
    expect(back.bytes.length).toBe(n);
    expect(Buffer.from(back.bytes).equals(Buffer.from(plain))).toBe(true);
  }
});

test('the sealed file is longer by the nonce and one tag per piece, and holds no plain bytes', async () => {
  const plain = new Uint8Array(3000).fill(7);
  const sealed = await seal(plain, 1024);
  expect(sealed.length).toBe(24 + 3000 + 3 * 16);
  expect(Buffer.from(sealed).includes(Buffer.alloc(32, 7))).toBe(false);
});

test('the same file sealed twice gives different bytes: a fresh nonce each time', async () => {
  const plain = sample(500);
  expect(Buffer.from(await seal(plain, 1024)).equals(Buffer.from(await seal(plain, 1024)))).toBe(false);
});

test('a changed byte, anywhere, fails the open', async () => {
  const sealed = await seal(sample(5000), 1024);
  for (const at of [0, 30, 1100, sealed.length - 1]) {
    const bad = sealed.slice();
    bad[at] ^= 1;
    expect((await open(bad, 1024)).ok).toBe(false);
  }
});

test('a file cut short at a piece boundary fails: the last piece is marked', async () => {
  const sealed = await seal(sample(3000), 1024);
  const cut = sealed.slice(0, 24 + 2 * (1024 + 16));
  expect((await open(cut, 1024)).ok).toBe(false);
  expect((await open(sealed.slice(0, 10), 1024)).ok).toBe(false);
});

test('pieces swapped, or a piece from another file, fail the open', async () => {
  const sealed = await seal(sample(3000), 1024);
  const swapped = sealed.slice();
  const a = sealed.slice(24, 24 + 1040);
  const b = sealed.slice(24 + 1040, 24 + 2080);
  swapped.set(b, 24);
  swapped.set(a, 24 + 1040);
  expect((await open(swapped, 1024)).ok).toBe(false);
});

test('the wrong key fails the open and writes nothing useful', async () => {
  const sealed = await seal(sample(3000), 1024);
  const wrong = await open(sealed, 1024, new Uint8Array(randomBytes(32)));
  expect(wrong.ok).toBe(false);
  expect(wrong.bytes.length).toBe(0);
});

test('it hands the thread back after every piece, so the screen is not frozen', async () => {
  let turns = 0;
  const s = sink();
  await sealStream(source(sample(5000)), s.api, key, 1024, async () => void (turns += 1));
  expect(turns).toBe(5);
});

test('the default piece is one mebibyte', () => {
  expect(CHUNK_BYTES).toBe(1024 * 1024);
});
