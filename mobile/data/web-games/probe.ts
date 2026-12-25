/**
 * What the probe in the page of a game under test tells of it: what it writes
 * to its console, what broke in it, and how many pictures it draws
 * (server/internal/modules/webgames/closed/probe.js). It comes on the line of the
 * game, so a game can say it too: it is read as anything else a game says. Pure.
 */
export const LEVELS = ['debug', 'log', 'info', 'warn', 'error'] as const;
export type Level = (typeof LEVELS)[number];

export type Probe =
  | { type: 'log'; level: Level; text: string; stack?: string }
  /** In the last second: pictures, the longest wait between two in ms, how many waits were felt, and bytes where a browser tells. */
  | { type: 'frames'; fps: number; worst: number; long: number; memory?: number };

const TEXT_MOST = 4096;

const number = (v: unknown, most: number): number | undefined => (typeof v === 'number' && Number.isFinite(v) ? Math.min(most, Math.max(0, v)) : undefined);
const words = (v: unknown): string | undefined => (typeof v === 'string' && v ? v.slice(0, TEXT_MOST) : undefined);

/** Null for what is not of the probe. */
export function readProbe(m: Record<string, unknown>): Probe | null {
  if (m.type === 'frames') {
    const fps = number(m.fps, 1000);
    const memory = number(m.memory, 2 ** 45);
    return fps === undefined ? null : { type: 'frames', fps, worst: number(m.worst, 60_000) ?? 0, long: number(m.long, 1000) ?? 0, ...(memory ? { memory } : {}) };
  }
  // The SDK says an error by itself, in a version that carries no probe.
  if (m.type !== 'log' && m.type !== 'error') return null;
  const text = words(m.type === 'log' ? m.text : m.message);
  const stack = words(m.stack);
  const level = m.type === 'error' ? 'error' : (LEVELS as readonly unknown[]).includes(m.level) ? (m.level as Level) : 'log';
  return text || stack ? { type: 'log', level, text: text ?? '', ...(stack ? { stack } : {}) } : null;
}
