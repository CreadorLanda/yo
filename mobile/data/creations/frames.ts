import type { Probe } from '@/data/web-games/probe';

/**
 * How well something under test runs, against what is asked of all of them
 * (docs/tech/creators.md, section 1.8). Pure.
 */
export type Second = { at: number; fps: number; worst: number; long: number; memory?: number };
export type Health = 'fine' | 'low' | 'bad';

export const HOLDS = {
  /** Pictures a second. Below the first it is seen, and below the second it is hard to play. */
  fps: { low: 50, bad: 30 },
  /** Bytes. A cheap phone closes a page that takes much more. */
  memory: { low: 256 * 2 ** 20, bad: 512 * 2 ** 20 },
  /** Until its first picture, in ms. */
  opens: { low: 5000, bad: 12_000 },
} as const;

export const SECONDS_MOST = 60;
/** One slow second is a new level being read. This many in a row are how it runs. */
const STEADY = 3;

export const withSecond = (all: readonly Second[], { fps, worst, long, memory }: Extract<Probe, { type: 'frames' }>, at: number): readonly Second[] =>
  [...all.slice(1 - SECONDS_MOST), { at, fps, worst, long, ...(memory ? { memory } : {}) }];

export const healthOf = (value: number, { low, bad }: { low: number; bad: number }): Health =>
  // For pictures more is better, and for the others it is worse: which one it is shows in the limits.
  low > bad ? (value < bad ? 'bad' : value < low ? 'low' : 'fine') : value > bad ? 'bad' : value > low ? 'low' : 'fine';

const WORSE: readonly Health[] = ['fine', 'low', 'bad'];
const worst = (all: readonly Health[]): Health => WORSE[Math.max(0, ...all.map((h) => WORSE.indexOf(h)))];

/** How it runs now: the last few seconds, all of them, so that a hiccup does not raise an alarm. */
export function runsHow(all: readonly Second[], opened: number | null): Health {
  const last = all.slice(-STEADY);
  const frames = last.length < STEADY ? 'fine' : healthOf(Math.max(...last.map((s) => s.fps)), HOLDS.fps);
  const memory = last[last.length - 1]?.memory;
  return worst([frames, memory ? healthOf(memory, HOLDS.memory) : 'fine', opened === null ? 'fine' : healthOf(opened, HOLDS.opens)]);
}

/** Of the last minute: what a report says of how it ran. */
export function sumOf(all: readonly Second[]): { fps: number; worst: number; long: number; memory?: number } | null {
  if (!all.length) return null;
  const memory = Math.max(0, ...all.map((s) => s.memory ?? 0));
  return {
    fps: Math.round(all.reduce((n, s) => n + s.fps, 0) / all.length),
    worst: Math.max(...all.map((s) => s.worst)),
    long: all.reduce((n, s) => n + s.long, 0),
    ...(memory ? { memory } : {}),
  };
}
