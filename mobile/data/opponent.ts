import { useSyncExternalStore } from 'react';

/** Somebody to play against. */
export type Rival = { id: string; name: string; avatar?: string };

type Asked = { rivals: readonly Rival[]; answer: (ids: string[] | null) => void };

let asked: Asked | null = null;
const listeners = new Set<() => void>();
const set = (next: Asked | null) => {
  asked = next;
  listeners.forEach((l) => l());
};

/**
 * Against whom, at a game for two where there are more: the seat went to whoever
 * was quicker. The one chosen, nobody (`[]`) for whoever comes first, or null when
 * they thought better of it. With one other there is nothing to ask.
 */
export function askRival(rivals: readonly Rival[]): Promise<string[] | null> {
  if (rivals.length < 2) return Promise.resolve([]);
  asked?.answer(null);
  return new Promise((done) => {
    const mine: Asked = {
      rivals,
      answer: (ids) => {
        if (asked === mine) set(null);
        done(ids);
      },
    };
    set(mine);
  });
}

/** What the sheet on the screen asks now. */
export const rivalAsked = (): Asked | null => asked;
export const useRivalAsked = (): Asked | null =>
  useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    rivalAsked,
    () => null,
  );

/** The players as the server wants them: whoever asks, and the one they chose. Nothing when the seats are for whoever comes. */
export const playersWith = (me: string | undefined, rival: readonly string[]): string[] | undefined => (me && rival.length ? [me, ...rival] : undefined);

/** Sign-out. */
export const resetRival = (): void => asked?.answer(null);
