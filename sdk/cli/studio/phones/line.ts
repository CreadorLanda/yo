import type { What } from '../game.ts';

/** What a game asks of the app and is answered, by its number (contract, 5.2). */
export type Ask = { id: number; what: What; card?: unknown; score?: unknown; board?: unknown; limit?: unknown };
export type More = ({ type: 'ask' } & Ask) | { type: 'room'; do: unknown[] } | { type: 'progress'; done: number } | { type: 'exit' };

const WHATS: readonly string[] = ['player', 'share', 'invite', 'score', 'scores', 'join', 'leave'] satisfies What[];
/** The same as the app measures (mobile/data/web-games/bridge.ts). */
const SAID_MOST = 80 * 1024;

export function parsed(raw: unknown): unknown {
  if (typeof raw !== 'string' || raw.length > SAID_MOST) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

/** What came with rooms, of all that a game says. The rest is read by the app's own bridge. */
export function readMore(raw: unknown): More | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const m = raw as Record<string, unknown>;
  switch (m.type) {
    case 'ask': {
      const { id, what, card, score, board, limit } = m;
      return typeof id === 'number' && Number.isFinite(id) && WHATS.includes(what as string) ? { type: 'ask', id, what: what as What, card, score, board, limit } : null;
    }
    case 'room':
      return Array.isArray(m.do) ? { type: 'room', do: m.do } : null;
    case 'progress':
      return typeof m.done === 'number' ? { type: 'progress', done: Math.min(1, Math.max(0, m.done || 0)) } : null;
    case 'exit':
      return { type: 'exit' };
    default:
      return null;
  }
}
