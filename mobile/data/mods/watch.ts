import { useSyncExternalStore } from 'react';

import type { Level } from '@/data/mods/host';

/**
 * What a mod writes to its console and how it is doing, for whoever makes it
 * (developer mode, and the comments of whoever tests it). Only in memory, and only
 * the last lines.
 */
export type Line = { n: number; at: number; level: Level; text: string; times: number };
export type Health = { memory: number; busy: number; /** Milliseconds from asking for a picture to having it, of the last ones. */ frames: readonly number[] };

const LINES_MOST = 500;
const FRAMES_MOST = 120;
const none: readonly Line[] = [];
const lines = new Map<string, readonly Line[]>();
const frames = new Map<string, number[]>();
const ears = new Set<(id: string, line: Line) => void>();
const looks = new Set<() => void>();
let n = 0;

export function modLog(id: string, level: Level, text: string): void {
  const was = lines.get(id) ?? none;
  const last = was[was.length - 1];
  const same = last && last.level === level && last.text === text;
  const line: Line = same ? { ...last, at: Date.now(), times: last.times + 1 } : { n: ++n, at: Date.now(), level, text, times: 1 };
  lines.set(id, [...(same ? was.slice(0, -1) : was.slice(-LINES_MOST + 1)), line]);
  for (const f of ears) f(id, line);
  for (const f of looks) f();
}
export function modFrame(id: string, ms: number): void {
  let all = frames.get(id);
  if (!all) frames.set(id, (all = []));
  all.push(ms);
  if (all.length > FRAMES_MOST) all.shift();
}
export const modFrames = (id: string): readonly number[] => frames.get(id) ?? [];

export const onModLog = (f: (id: string, line: Line) => void): (() => void) => {
  ears.add(f);
  return () => void ears.delete(f);
};
const listen = (f: () => void) => {
  looks.add(f);
  return () => void looks.delete(f);
};
export const useModLines = (id: string): readonly Line[] => useSyncExternalStore(listen, () => lines.get(id) ?? none, () => none);

export function clearModLines(id?: string): void {
  if (id === undefined) {
    lines.clear();
    frames.clear();
  } else {
    lines.delete(id);
    frames.delete(id);
  }
  for (const f of looks) f();
}
