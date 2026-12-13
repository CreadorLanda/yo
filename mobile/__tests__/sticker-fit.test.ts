import { expect, test } from 'bun:test';

import { QUALITY_STEPS, containRect, fitUnderLimit } from '@/data/sticker-fit';
import { MAX_STATIC_BYTES, STICKER_DIMENSION } from '@/data/sticker-format';

test('a wide picture keeps all of it: fitted to the width, centred, never cropped', () => {
  const r = containRect(2000, 1000);
  expect(r).toEqual({ x: 0, y: 128, width: 512, height: 256 });
});

test('a tall picture is fitted to the height', () => {
  expect(containRect(1000, 4000)).toEqual({ x: 192, y: 0, width: 128, height: 512 });
});

test('a square picture fills the canvas, and a small one is scaled up to it', () => {
  expect(containRect(3000, 3000)).toEqual({ x: 0, y: 0, width: 512, height: 512 });
  expect(containRect(64, 64)).toEqual({ x: 0, y: 0, width: 512, height: 512 });
});

test('whatever the picture, the rectangle stays on the canvas and keeps the ratio', () => {
  for (const [w, h] of [[1, 5000], [5000, 1], [333, 777], [4032, 3024], [513, 512]]) {
    const r = containRect(w, h);
    expect(r.width).toBeGreaterThanOrEqual(1);
    expect(r.height).toBeGreaterThanOrEqual(1);
    expect(r.x).toBeGreaterThanOrEqual(0);
    expect(r.y).toBeGreaterThanOrEqual(0);
    expect(r.x + r.width).toBeLessThanOrEqual(STICKER_DIMENSION);
    expect(r.y + r.height).toBeLessThanOrEqual(STICKER_DIMENSION);
    expect(Math.max(r.width, r.height)).toBe(STICKER_DIMENSION);
  }
});

test('a picture with no size does not divide by zero', () => {
  expect(containRect(0, 0)).toEqual({ x: 0, y: 0, width: 512, height: 512 });
});

test('the best quality that fits wins, and it stops searching there', () => {
  const tried: number[] = [];
  const out = fitUnderLimit((q) => {
    tried.push(q);
    return new Uint8Array(q * 1500); // 90 -> 135000 B, 60 -> 90000 B
  });
  expect(out.quality).toBe(60);
  expect(out.bytes?.length).toBe(90000);
  expect(tried).toEqual([90, 80, 70, 60]);
});

test('a limit hit exactly is accepted, one byte over is not', () => {
  expect(fitUnderLimit(() => new Uint8Array(MAX_STATIC_BYTES)).quality).toBe(90);
  const over = fitUnderLimit(() => new Uint8Array(MAX_STATIC_BYTES + 1));
  expect(over.bytes).toBeNull();
});

test('when nothing fits it says so, trying every quality once', () => {
  let calls = 0;
  const out = fitUnderLimit(() => {
    calls += 1;
    return new Uint8Array(MAX_STATIC_BYTES * 2);
  });
  expect(out).toEqual({ bytes: null, quality: null });
  expect(calls).toBe(QUALITY_STEPS.length);
});

test('an encoder that fails or returns nothing is skipped, not trusted', () => {
  const out = fitUnderLimit((q) => (q > 50 ? null : new Uint8Array(0)));
  expect(out.bytes).toBeNull();
});

import { MAX_SOURCE_SIDE, shrinkTarget } from '@/data/sticker-fit';

test('a big photo is shrunk by its longest side alone, so the ratio cannot break (#275)', () => {
  expect(shrinkTarget(4032, 3024)).toEqual({ width: 1024 });
  expect(shrinkTarget(3024, 4032)).toEqual({ height: 1024 });
  // Never both sides: that is what squashed a photo whose reported size was pre-rotation.
  for (const [w, h] of [[4032, 3024], [3024, 4032], [5000, 5000], [100000, 1]]) {
    expect(Object.keys(shrinkTarget(w, h)!)).toHaveLength(1);
  }
});

test('a picture already small enough is left alone, and one with no size is too', () => {
  expect(shrinkTarget(MAX_SOURCE_SIDE, 300)).toBeNull();
  expect(shrinkTarget(640, 480)).toBeNull();
  expect(shrinkTarget(0, 0)).toBeNull();
  expect(shrinkTarget(Number.NaN, 100)).toBeNull();
});
