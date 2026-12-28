// A goal small enough to travel in a message: the play, and each line that was
// drawn. Whoever gets it sees the very same goal, since a match has no luck in it.
import { Vector3 } from 'three';
import { LEVELS } from './levels';
import { Match, type Cue, type Level } from './match';
import { makePath, N, type Path } from './path';
import { clamp } from './shape';
import { isLook } from '../../../sdk/world/src/look.ts';
import { readBody, type Body } from './who';

export type Line = { t: number; k: Path['kind']; to: number; b: [number, number, number]; s: number; l: string };
/** Whoever scored it, to be seen scoring it. */
export type As = { look: string; body: Body };
export type Sent = { v: 1; play: number; caps: number; lines: Line[]; as?: As };
export type Brought = { level: Level; caps: number; lines: Line[]; as: As | null };
/** The most that a card can bring, in letters. A goal of many passes has no room for who scored it. */
const ROOM = 4000;

/** How far to a side a line can be written down, in metres. */
const WIDE = 12;
/** So many passes in one play, so that it still fits in a message. */
export const PASSES = 18;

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

/** Lines from another phone, that are still being drawn there. Null when they make no sense. */
export const readLines = (raw: unknown): Line[] | null =>
  Array.isArray(raw) && raw.length <= PASSES + 1 && raw.every(isLine) ? (raw as Line[]) : null;

const KINDS: Path['kind'][] = ['shot', 'pass', 'ground'];
/** A line under the finger, in few numbers, so that it can go from one to the next on another phone. */
export const live = (p: Path): number[] =>
  [p.b.x, p.b.y, p.b.z, p.speed, KINDS.indexOf(p.kind), ...Array.from({ length: 9 }, (_, i) => p.lat[i * 4])].map((v) => Math.round(v * 1000) / 1000);
export function readLive(raw: unknown, from: Vector3): Path | null {
  if (!Array.isArray(raw) || raw.length !== 14 || !raw.every((v) => Number.isFinite(v) && Math.abs(v as number) < 100)) return null;
  const [x, y, z, speed, kind, ...few] = raw as number[],
    lat = Array.from({ length: N + 1 }, (_, i) => {
      const k = Math.min(7, i >> 2),
        u = i / 4 - k;
      return few[k] + (few[k + 1] - few[k]) * u;
    });
  return makePath(from, new Vector3(x, y, z), lat, clamp(speed, 5, 40), KINDS[Math.round(kind)] ?? 'shot');
}

/** The line as it would arrive in a message. It is what is played, so that whoever gets it sees the same goal to the millimetre. */
export const settle = (p: Path): Path => read(write(0, p), p.a);

export function pack(l: Level, caps: number, drawn: Match['drawn'], as?: As): Sent {
  const it: Sent = { v: 1, play: l.id, caps, lines: drawn.map((d) => write(d.at, d.path)) },
    whole = { ...it, as };
  return as && JSON.stringify(whole).length < ROOM ? whole : it;
}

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
  if (!s || s.v !== 1 || !level || !Array.isArray(s.lines) || !s.lines.length || s.lines.length > PASSES + 1 || !s.lines.every(isLine)) return null;
  const caps = ends(level, s.lines);
  if (caps === null) return null;
  const body = readBody(s.as?.body);
  return { level, as: body && isLook(s.as?.look) ? { look: s.as.look, body } : null, caps: clamp(Math.floor(Number(s.caps) || 0), 0, caps), lines: s.lines };
}

/**
 * Plays it out, before anybody watches. Answers with how many caps the goal in
 * it is worth, or with nothing when it has no end: the picture would wait for ever.
 */
function ends(level: Level, lines: Line[]): number | null {
  let caps: number | null = null;
  const m = new Match(level, (e) => {
    if (e.kind === 'goal') caps = e.caps.filter(Boolean).length;
    // Another phone may count the last decimal otherwise, and a goal there be none here.
    else if (e.kind === 'miss') caps ??= 1;
  });
  m.script = cues(lines);
  const last = lines[lines.length - 1].t + 20 * 120;
  while (caps === null && m.ticks < last) m.step(1 / 120);
  return Number.isFinite(m.ball.p.length() + m.me.yaw) ? caps : null;
}

/** The lines again, each at its step. A line starts where the ball is by then. */
export const cues = (lines: Line[]): Cue[] => lines.map((l) => ({ at: l.t, path: (from) => read(l, from) }));
