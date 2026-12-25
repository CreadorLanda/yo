// A goal small enough to travel in a message: the play, and each line that was
// drawn. Whoever gets it sees the very same goal, since a match has no luck in it.
import { Vector3 } from 'three';
import { LEVELS } from './levels';
import type { Cue, Level, Match } from './match';
import { makePath, N, type Path } from './path';
import { clamp } from './shape';

type Line = { t: number; k: Path['kind']; to: number; b: [number, number, number]; s: number; l: string };
export type Sent = { v: 1; play: number; caps: number; lines: Line[] };
export type Brought = { level: Level; caps: number; lines: Line[] };

/** How far to a side a line can be written down, in metres. */
const WIDE = 12;

const write = (t: number, p: Path): Line => ({
  t,
  k: p.kind,
  to: p.to,
  b: [p.b.x, p.b.y, p.b.z].map((v) => Math.round(v * 1000)) as Line['b'],
  s: Math.round(p.speed * 100),
  // Two bytes for each point, less than half a millimetre.
  l: btoa(
    Array.from(p.lat, (v) => {
      const n = Math.round(clamp((v / WIDE) * 0.5 + 0.5) * 65535);
      return String.fromCharCode(n >> 8, n & 255);
    }).join(''),
  ),
});
function read(l: Line, from: Vector3): Path {
  let raw = '';
  try {
    raw = atob(l.l);
  } catch {
    /* a straight line, then */
  }
  const lat = Array.from({ length: N + 1 }, (_, k) =>
    2 * k + 1 < raw.length ? (((raw.charCodeAt(2 * k) << 8) | raw.charCodeAt(2 * k + 1)) / 65535 - 0.5) * 2 * WIDE : 0,
  );
  return makePath(from, new Vector3(l.b[0] / 1000, l.b[1] / 1000, l.b[2] / 1000), lat, l.s / 100, l.k, Number(l.to) || 0);
}

/** The line as it would arrive in a message. It is what is played, so that whoever gets it sees the same goal to the millimetre. */
export const settle = (p: Path): Path => read(write(0, p), p.a);

export const pack = (l: Level, caps: number, drawn: Match['drawn']): Sent => ({
  v: 1,
  play: l.id,
  caps,
  lines: drawn.map((d) => write(d.at, d.path)),
});

const isLine = (l: Partial<Line> | null): l is Line =>
  !!l &&
  Number.isFinite(l.t) &&
  l.t! >= 0 &&
  l.t! <= 72000 &&
  (l.k === 'shot' || l.k === 'pass' || l.k === 'ground') &&
  Array.isArray(l.b) &&
  l.b.length === 3 &&
  l.b.every((v) => Number.isFinite(v) && Math.abs(v) < 60000) &&
  l.s! >= 500 &&
  l.s! <= 4000 &&
  typeof l.l === 'string' &&
  l.l.length <= 90;

/** What came with the message that opened the game. Anyone can write one, so nothing in it is taken for granted. */
export function unpack(d: unknown): Brought | null {
  const s = d as Partial<Sent> | null | undefined;
  const level = LEVELS.find((l) => l.id === s?.play);
  if (!s || s.v !== 1 || !level || !Array.isArray(s.lines) || !s.lines.length || s.lines.length > 6 || !s.lines.every(isLine)) return null;
  return { level, caps: clamp(Math.floor(Number(s.caps) || 0), 0, 3), lines: s.lines };
}

/** The lines again, each at its step. A line starts where the ball is by then. */
export const cues = (lines: Line[]): Cue[] => lines.map((l) => ({ at: l.t, path: (from) => read(l, from) }));
