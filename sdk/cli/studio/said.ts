import type { About } from './explain.ts';

/**
 * What the probe in the closed page tells of a game: what it writes to the
 * console, what broke in it and how many pictures it draws
 * (server/internal/modules/webgames/closed/probe.js). It comes on the line of the
 * game, so it is read as anything else a game says: into a shape that is known,
 * and no longer than it should be.
 */
export type Level = 'debug' | 'log' | 'info' | 'warn' | 'error';
export type Said =
  /** `about` and `what` are the Studio's own: see explain.ts. */
  | { kind: 'line'; level: Level; text: string; stack?: string; folder?: string; about?: About; what?: string; near?: string }
  | { kind: 'frames'; fps: number; worst: number; long: number; memory?: number };

const LEVELS: readonly string[] = ['debug', 'log', 'info', 'warn', 'error'];
const TEXT_MOST = 4096;
const number = (v: unknown, most: number): number | undefined =>
  typeof v === 'number' && Number.isFinite(v) ? Math.min(most, Math.max(0, v)) : undefined;
const text = (v: unknown, most = TEXT_MOST): string | undefined => (typeof v === 'string' && v ? v.slice(0, most) : undefined);

/** Null for whatever the game itself says. */
export function hear(raw: unknown): Said | null {
  // Looked at before it is read: a game may say a hundred things a second.
  if (typeof raw !== 'string' || raw.length > 40_000 || !/^\{"type":"(log|frames)"/.test(raw)) return null;
  let m: Record<string, unknown>;
  try {
    m = JSON.parse(raw) as Record<string, unknown>;
  } catch {
    return null;
  }
  if (m.type === 'frames') {
    const fps = number(m.fps, 1000);
    return fps === undefined
      ? null
      : {
          kind: 'frames',
          fps: Math.round(fps),
          worst: number(m.worst, 60_000) ?? 0,
          long: number(m.long, 10_000) ?? 0,
          memory: number(m.memory, 2 ** 50),
        };
  }
  return {
    kind: 'line',
    level: (LEVELS.includes(m.level as string) ? m.level : 'log') as Level,
    text: text(m.text) ?? '',
    stack: text(m.stack, 8000),
  };
}
