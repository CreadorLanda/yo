import { expect, test } from 'bun:test';

import { filmSeconds, isReelFull, MAX_PARTS, REEL_SPEEDS, reelMs, reelOf, type ReelPart } from '../data/reel-parts';

/** A reel filmed in parts, each at its own speed (#719). */
const part = (seconds: number, speed: ReelPart['speed'] = 1, uri = `file://${seconds}-${speed}.mp4`): ReelPart => ({ uri, durationMs: seconds * 1000, speed, width: 1080, height: 1920 });

test('a fast part takes less of the reel than it took to film, and a slow one more', () => {
  expect(reelMs([part(15, 3)])).toBe(5000);
  expect(reelMs([part(3, 0.3)])).toBeCloseTo(10_000);
  expect(reelMs([part(10), part(15, 3), part(5, 0.5)])).toBe(25_000);
});

test('what is left to film counts at the speed it is filmed at', () => {
  expect(filmSeconds([], 1)).toBe(60);
  expect(filmSeconds([], 3)).toBe(180);
  expect(filmSeconds([part(30)], 2)).toBe(60);
  expect(filmSeconds([part(30)], 0.5)).toBe(15);
  expect(filmSeconds([part(90)], 1)).toBe(0);
});

test('whatever the speed, filling what is left fills the minute and no more', () => {
  for (const speed of REEL_SPEEDS) {
    const all = [part(20), part(filmSeconds([part(20)], speed), speed)];
    expect(reelMs(all)).toBeCloseTo(60_000);
    expect(isReelFull(all)).toBe(true);
  }
});

test('it is full when there is nothing left worth filming, or too many parts', () => {
  expect(isReelFull([])).toBe(false);
  expect(isReelFull([part(59)])).toBe(false);
  expect(isReelFull([part(59.8)])).toBe(true);
  expect(isReelFull(Array.from({ length: MAX_PARTS }, () => part(1)))).toBe(true);
});

test('one part as it was filmed is a video like any other, and does not go through the server', () => {
  expect(reelOf([part(12)])).toMatchObject({ kind: 'video', durationMs: 12_000, width: 1080 });
  expect(reelOf([part(12)]).parts).toBeUndefined();
  expect(reelOf([part(12, 2)])).toMatchObject({ durationMs: 6000, parts: [{ speed: 2 }] });
  expect(reelOf([part(12), part(4)]).parts).toHaveLength(2);
});

test('it never says that it is longer than a reel may be', () => {
  expect(reelOf([part(61)]).durationMs).toBe(60_000);
});

test('the app and the server agree on how many parts and how fast', async () => {
  const join = await Bun.file('../server/internal/platform/videoprep/join.go').text();
  const of = (name: string) => Number(new RegExp(`${name}\\s*=\\s*([\\d.]+)`).exec(join)?.[1]);
  expect(of('MaxClips')).toBe(MAX_PARTS);
  expect(Math.min(...REEL_SPEEDS)).toBeGreaterThanOrEqual(of('MinClipSpeed'));
  expect(Math.max(...REEL_SPEEDS)).toBeLessThanOrEqual(of('MaxClipSpeed'));
});
