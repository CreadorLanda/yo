import { afterEach, expect, test } from 'bun:test';
import { bytes, counted } from '../load';

const real = globalThis.fetch;
afterEach(() => void (globalThis.fetch = real));

test('a large file says how much of it is here, while it comes', async () => {
  const said: number[] = [];
  const parts = [1, 2, 3, 4].map((n) => new Uint8Array(1000).fill(n));
  globalThis.fetch = (async () => new Response(new ReadableStream({ start: (c) => (parts.forEach((p) => c.enqueue(p)), c.close()) }))) as unknown as typeof fetch;
  const all = new Uint8Array(await bytes('x.bin', 4000, (part) => said.push(part)));
  expect(said).toEqual([0.25, 0.5, 0.75, 0.98]);
  expect([all.length, all[0], all[1500], all[3999]]).toEqual([4000, 1, 2, 4]);
});

test('one that is not there is said', async () => {
  globalThis.fetch = (async () => new Response(null, { status: 404 })) as unknown as typeof fetch;
  expect(bytes('x.bin', 1, () => {})).rejects.toThrow('x.bin: 404');
});

test('what comes together never goes back, and ends whole', () => {
  const said: number[] = [];
  const next = counted((part) => said.push(part));
  const [a, b] = [next(0.8), next(0.2)];
  a(0.5), b(1), a(0.25), a(1);
  expect(said.map((x) => +x.toFixed(2))).toEqual([0.4, 0.6, 0.6, 1]);
});
