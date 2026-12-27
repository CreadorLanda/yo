import type { Level } from '@/data/web-games/probe';

/** The console of something under test: the last of what it said, and how to find a line in it. Pure. */
export type Line = {
  key: number;
  /** When it was said, in ms. The last time, for one that was said again and again. */
  at: number;
  level: Level;
  text: string;
  stack?: string;
  /** How many times in a row it was said. */
  times: number;
  /** Not of the game: from here on it is another version. */
  turn?: number;
};

export type Shows = 'all' | 'error' | 'warn';

export const LINES_MOST = 1000;

type Said = Pick<Line, 'level' | 'text' | 'stack'>;

/** One more line at the end. The same one again is counted, and does not push the others out. */
export function withLine(lines: readonly Line[], said: Said, at: number): readonly Line[] {
  const last = lines[lines.length - 1];
  if (last && last.turn === undefined && last.level === said.level && last.text === said.text && last.stack === said.stack) {
    return [...lines.slice(0, -1), { ...last, at, times: last.times + 1 }];
  }
  return [...lines.slice(1 - LINES_MOST), { key: (last?.key ?? 0) + 1, at, times: 1, level: said.level, text: said.text, ...(said.stack ? { stack: said.stack } : {}) }];
}

/** It opened anew, with what was saved on the computer. */
export function withTurn(lines: readonly Line[], turn: number, at: number): readonly Line[] {
  const last = lines[lines.length - 1];
  // Nothing was said since: one mark is enough.
  const before = last?.turn === undefined ? lines : lines.slice(0, -1);
  return [...before.slice(1 - LINES_MOST), { key: (last?.key ?? 0) + 1, at, times: 1, level: 'info', text: '', turn }];
}

const plain = (text: string) => text.toLocaleLowerCase().normalize('NFD').replace(/\p{M}/gu, '');

export function found(lines: readonly Line[], shows: Shows, q: string): readonly Line[] {
  const words = plain(q.trim());
  if (shows === 'all' && !words) return lines;
  return lines.filter((l) => {
    if (l.turn !== undefined) return false;
    if (shows !== 'all' && l.level !== shows) return false;
    return !words || plain(`${l.text}\n${l.stack ?? ''}`).includes(words);
  });
}

export const countOf = (lines: readonly Line[], level: Level): number => lines.reduce((n, l) => (l.level === level && l.turn === undefined ? n + l.times : n), 0);

/** Where in the package it was said, for the end of a line: `game.js:120:14`. The address around it is ours, and long. */
export function placeOf(stack: string | undefined): string | null {
  const [, path, line, column] = /\/[gm]\/[^/]+\/[^/]+\/([^\s:?#)]+)[^\s:)]*:(\d+)(?::(\d+))?/.exec(stack ?? '') ?? [];
  return path ? `${path}:${line}${column ? `:${column}` : ''}` : null;
}

/** Its steps, with our addresses taken out of them. */
export const stackOf = (stack: string): string => stack.replace(/https?:\/\/[^\s/]+\/[gm]\/[^/\s]+\/[^/\s]+\//g, '').replace(/\?[^\s:)]*(?=:\d)/g, '');

const two = (n: number) => String(n).padStart(2, '0');
export function clockOf(at: number): string {
  const d = new Date(at);
  return `${two(d.getHours())}:${two(d.getMinutes())}:${two(d.getSeconds())}`;
}

/** All of it as text, to be sent to somebody or kept. */
export const asText = (lines: readonly Line[]): string =>
  lines
    .map((l) => (l.turn !== undefined ? `--- ${l.turn} ---` : [`${clockOf(l.at)} ${l.level.padEnd(5)} ${l.text}${l.times > 1 ? ` (x${l.times})` : ''}`, ...(l.stack ? [stackOf(l.stack).replace(/^/gm, '    ')] : [])].join('\n')))
    .join('\n');
