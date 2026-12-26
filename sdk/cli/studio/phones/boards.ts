import { boardsOf, type Board } from '../game.ts';
import { host, keep } from '../host.ts';
import { store } from '../store.ts';
import { NAMES } from './people.ts';

/** The best of each phone on each board of the game, as the server would keep them. */
export const scores = store<{ all: Record<string, Record<number, number>> }>({ all: {} });

export type Line = { rank: number; phone: number; name: string; score: number; me: boolean };
const LIMIT = 20;

/** The board that was asked for. Without a name it is the only one there is, and with more of them none, as in the app. */
const boardOf = (id: unknown): Board | undefined => {
  const all = boardsOf();
  return id === undefined ? (all.length === 1 ? all[0] : undefined) : all.find((b) => b.id === id);
};
const better = (b: Board, x: number, y: number): number => (b.order === 'asc' ? x - y : y - x);

export function top(board: unknown, phone: number, limit: unknown = LIMIT): Line[] {
  const b = boardOf(board);
  if (!b) return [];
  return Object.entries(scores.get().all[b.id] ?? {})
    .map(([id, score]) => ({ phone: Number(id), score }))
    .sort((x, y) => better(b, x.score, y.score) || x.phone - y.phone)
    .slice(0, Math.min(100, Math.max(1, Math.floor(Number(limit)) || LIMIT)))
    .map(({ phone: id, score }, i) => ({ rank: i + 1, phone: id, name: NAMES[id - 1], score, me: id === phone }));
}

/** Keeps a score if it is that phone's best. Refused, with one word, for a board that is not in the manifest or a number that it says is not possible. */
export function submit(board: unknown, score: unknown, phone: number): { best: number; rank?: number } | { error: 'board' | 'score' } {
  const b = boardOf(board);
  if (!b) return { error: 'board' };
  if (typeof score !== 'number' || !Number.isFinite(score) || score < b.min || score > b.max) return { error: 'score' };
  const { all } = scores.get();
  const was = all[b.id]?.[phone];
  const best = was === undefined || better(b, score, was) < 0 ? score : was;
  scores.set({ all: { ...all, [b.id]: { ...all[b.id], [phone]: best } } });
  return { best, rank: top(b.id, phone, 100).find((l) => l.me)?.rank };
}
export const clear = (): void => scores.set({ all: {} });
export function wipe(board: string): void {
  const { [board]: _gone, ...all } = scores.get().all;
  scores.set({ all });
}

export function begin(): void {
  const saved = host.get().saved?.boards;
  if (typeof saved === 'object' && saved !== null) {
    const all: Record<string, Record<number, number>> = {};
    for (const [id, of] of Object.entries(saved as Record<string, unknown>))
      if (typeof of === 'object' && of !== null)
        all[id] = Object.fromEntries(Object.entries(of).filter(([p, v]) => NAMES[Number(p) - 1] && typeof v === 'number')) as Record<number, number>;
    scores.set({ all });
  }
  scores.hear(() => keep('boards', scores.get().all));
}
