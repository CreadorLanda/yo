import type { GameId, PlayCard, PlayPerson } from '@/data/api/play';
import { GAME_PLAYERS } from '@/data/play-model';
import type { ClothId } from '@/data/play-theme';

/**
 * What the games list shows, and how tall each fold of it is. Pure: where the
 * list opens, a group, a call or a live, only changes what goes in.
 */

export type Fold = {
  id: ClothId;
  /** People this chat or call still needs before the game can be played. 0: it can. */
  lacks: number;
  /** A table of it open here. `missing`: how many it needs to begin, once you sit. */
  table?: { id: string; state: 'mine' | 'waiting' | 'playing'; people: PlayPerson[]; missing: number };
};

export const FOLD_PLAYERS: Record<ClothId, { min: number; max?: number }> = { ...GAME_PLAYERS, truths: { min: 2 } };
/** The i18n key of what a game is, in a few words. */
export const foldLineKey = (id: ClothId) => (id === 'maka' ? 'play.fold_maka' : id === 'truths' ? 'play.fold_truths' : 'play.fold_duel');
const ORDER: readonly ClothId[] = ['maka', 'chess', 'checkers', 'connect4', 'truths'];

/** Which of several tables of one game to offer: mine, then one that waits, then one that plays. */
function tableOf(id: ClothId, tables: readonly PlayCard[], me: string | undefined): Fold['table'] {
  const state = (t: PlayCard) =>
    t.people.some((p) => p.user_id === me) ? ('mine' as const) : t.status === 'playing' ? ('playing' as const) : ('waiting' as const);
  const open = tables.filter((t) => t.game === id);
  const best = (['mine', 'waiting', 'playing'] as const).flatMap((s) => open.find((t) => state(t) === s) ?? [])[0];
  if (!best) return undefined;
  const at = state(best);
  const seated = best.people.length + (at === 'mine' ? 0 : 1);
  return { id: best.id, state: at, people: best.people, missing: Math.max(0, FOLD_PLAYERS[id].min - seated) };
}

export function foldsFor({ people, tables, me, truths }: {
  /** How many are in the chat or in the call, you included. */
  people: number;
  tables: readonly PlayCard[];
  me: string | undefined;
  /** Two truths and a lie is played here. */
  truths: boolean;
}): Fold[] {
  return ORDER.filter((id) => id !== 'truths' || truths).map((id) => ({
    id,
    lacks: Math.max(0, FOLD_PLAYERS[id].min - people),
    table: tableOf(id, tables, me),
  }));
}

export type FoldRow = { ids: ClothId[]; h: number };

/** Below this the list is short of room: smaller names, tighter margins. */
export const TIGHT = 570;
/** Below this its lowest fold, two truths and a lie, takes a larger share: it has as many lines as the others. */
const SNUG = 640;
/** From this size of type on, two games no longer fit side by side. */
export const SHARES_UNTIL = 1.3;

/**
 * The rows of the list in the room there is. They share it out; when that
 * would leave one too low for its words, each takes its least and it scrolls.
 */
export function foldHeights({ space, ids, fontScale }: { space: number; ids: readonly ClothId[]; fontScale: number }): { rows: FoldRow[]; scrolls: boolean } {
  const shared = fontScale <= SHARES_UNTIL;
  const pair = ids.filter((id) => id === 'checkers' || id === 'connect4');
  const plan = [
    { ids: ids.filter((id) => id === 'maka'), share: 1, least: 112 },
    { ids: ids.filter((id) => id === 'chess'), share: 1, least: 112 },
    ...(shared ? [pair] : pair.map((id) => [id])).map((row) => ({ ids: row, share: 1.06, least: 118 })),
    { ids: ids.filter((id) => id === 'truths'), share: space < SNUG ? 0.62 : 0.56, least: 72 },
  ].filter((row) => row.ids.length > 0);
  const shares = plan.reduce((sum, row) => sum + row.share, 0);
  const fits = plan.every((row) => (space * row.share) / shares >= row.least * fontScale);
  return {
    rows: plan.map((row) => ({ ids: row.ids, h: fits ? (space * row.share) / shares : row.least * fontScale })),
    scrolls: !fits,
  };
}

/** A fold's id is a game with tables, except two truths and a lie, which lives in the chat itself. */
export const isTableGame = (id: ClothId): id is GameId => id !== 'truths';
