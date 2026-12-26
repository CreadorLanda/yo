import * as SecureStore from 'expo-secure-store';

import type { ChessView, PlayMatch, PlayMove } from '@/data/api/play';

/**
 * A game of chess against Hélio, who is a chess program with the name of one of
 * the founders. The phone keeps the game and sends all of it with each move;
 * the server answers with his (`playFounder`).
 */
export const HELIO = 'helio';

/** Whose colour I have, and every move so far, as chess programs write them. */
export type HelioGame = { white: boolean; moves: string[] };

const KEY = 'zwo.helio.v1';
const A_MOVE = /^[a-h][1-8][a-h][1-8][qrbn]?$/;

/** The game that was left in the middle. */
export async function loadHelio(): Promise<HelioGame | null> {
  try {
    const it = JSON.parse((await SecureStore.getItemAsync(KEY)) ?? 'null') as { white?: unknown; moves?: unknown } | null;
    const moves = typeof it?.moves === 'string' ? it.moves.split(' ').filter(Boolean) : [];
    return it && moves.length && moves.every((m) => A_MOVE.test(m)) ? { white: it.white !== false, moves } : null;
  } catch {
    return null;
  }
}

/** Null once it is over. A game longer than what a phone keeps in one place is only not there next time. */
export function keepHelio(game: HelioGame | null): void {
  const text = game && JSON.stringify({ white: game.white, moves: game.moves.join(' ') });
  (text && text.length < 2000 ? SecureStore.setItemAsync(KEY, text) : SecureStore.deleteItemAsync(KEY)).catch(() => {});
}

const square = (sq: number) => `${'abcdefgh'[sq % 8]}${8 - Math.floor(sq / 8)}`;
/** A move of the board as he reads it. */
export const written = (move: PlayMove): string => `${square(Number(move.from))}${square(Number(move.to))}${typeof move.promo === 'string' ? move.promo : ''}`;

/** What he says, by when he says it. The words are in `play.helio_…`, one after the other. */
export const SAYINGS = { start: 2, back: 1, during: 6, fast: 2, takes: 3, given: 2, checks: 2, checked: 1, won: 2, resigned: 1, drawn: 1, lost: 1 } as const;
export type Saying = { when: keyof typeof SAYINGS; n: number };
const say = (when: Saying['when'], at: number): Saying => ({ when, n: (at % SAYINGS[when]) + 1 });

/** Between one thing and the next, when nothing happens that is worth a word. */
const EVERY = 3;

/**
 * What he has to say of the game after his move, or null to leave the last thing
 * standing: somebody who never stops talking is not heard.
 */
export function sayingOf(before: ChessView | null, match: PlayMatch): Saying | null {
  const view = match.view as ChessView;
  const mine = Math.ceil(view.plies / 2);
  if (match.over) return say(!match.winner ? 'drawn' : match.winner === HELIO ? 'won' : 'lost', mine);
  if (view.plies < 2) return say('start', 0);
  if (view.check) return say('checks', mine);
  const mineWhite = view.side === 0;
  // What was taken since: a capital is a piece of white.
  const gone = [...view.taken.slice(before?.taken.length ?? view.taken.length)];
  const ofMine = (p: string) => (p === p.toUpperCase()) === mineWhite;
  const big = (p: string) => p.toLowerCase() !== 'p';
  if (gone.some((p) => ofMine(p) && big(p))) return say('takes', mine);
  if (gone.some((p) => !ofMine(p) && big(p))) return say('given', mine);
  // His answer to a check of mine says so in the notation.
  if (view.moves.at(-2)?.endsWith('+')) return say('checked', mine);
  if (mine % EVERY) return null;
  const turn = mine / EVERY;
  return turn % 2 ? say('fast', (turn - 1) / 2) : say('during', turn / 2 - 1);
}
