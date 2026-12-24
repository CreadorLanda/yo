import type { GameId, PlayCard, PlayPerson } from '@/data/api/play';
import { GAME_PLAYERS, MAKA } from '@/data/play-model';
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

export const FOLD_PLAYERS: Record<ClothId, { min: number; max?: number }> = { ...GAME_PLAYERS, bowling: { min: 2, max: 6 }, truths: { min: 2 } };
/** The i18n key of what a game is, in a few words. */
export const foldLineKey = (id: ClothId) =>
  id === MAKA ? 'play.fold_maka' : id === 'bowling' ? 'play.fold_bowling' : id === 'truths' ? 'play.fold_truths' : 'play.fold_duel';
const ORDER: readonly ClothId[] = [MAKA, 'bowling', 'chess', 'checkers', 'connect4', 'truths'];

const stateOf = (t: PlayCard, me: string | undefined) =>
  t.people.some((p) => p.user_id === me) ? ('mine' as const) : t.status === 'playing' ? ('playing' as const) : ('waiting' as const);

/**
 * Which of several tables of one game to offer: mine, then one that waits, then
 * one that plays. One where there is no seat for me is not offered at all.
 */
export function tableFor(id: ClothId, tables: readonly PlayCard[], me: string | undefined): PlayCard | undefined {
  const open = tables.filter((t) => t.game === id && (t.can === 'in' || t.can === 'join'));
  return (['mine', 'waiting', 'playing'] as const).flatMap((s) => open.find((t) => stateOf(t, me) === s) ?? [])[0];
}

function tableOf(id: ClothId, tables: readonly PlayCard[], me: string | undefined): Fold['table'] {
  const best = tableFor(id, tables, me);
  if (!best) return undefined;
  const at = stateOf(best, me);
  const seated = best.people.length + (at === 'mine' ? 0 : 1);
  return { id: best.id, state: at, people: best.people, missing: Math.max(0, FOLD_PLAYERS[id].min - seated) };
}

/** How many can play in a group. Unknown until its members have loaded, and a bot does not sit at a table. */
export function peopleIn(members: readonly { isBot?: boolean }[] | undefined): number | undefined {
  return members?.length ? members.filter((m) => !m.isBot).length : undefined;
}

export function foldsFor({ people, tables, me, truths, bowling = false }: {
  /** How many are in the chat or in the call, you included. While that is unknown, nobody is said to be missing. */
  people: number | undefined;
  tables: readonly PlayCard[];
  me: string | undefined;
  /** Two truths and a lie is played here. */
  truths: boolean;
  /** Bowling is played here: in a chat, never over a call or a live. */
  bowling?: boolean;
}): Fold[] {
  return ORDER.filter((id) => (id !== 'truths' || truths) && (id !== 'bowling' || bowling)).map((id) => ({
    id,
    lacks: people === undefined ? 0 : Math.max(0, FOLD_PLAYERS[id].min - people),
    table: tableOf(id, tables, me),
  }));
}

export type FoldRow = { ids: ClothId[]; h: number };

/** Below this the strip that closes the list gives it some of its height. */
export const LOW = 620;
/** With rows lower than this, smaller names and tighter margins. */
const TIGHT = 154;
/** Below this its lowest fold, two truths and a lie, takes a larger share: it has as many lines as the others. */
const SNUG = 640;
/** From this size of type on, two games no longer fit side by side. */
export const SHARES_UNTIL = 1.3;

/**
 * The rows of the list in the room there is. They share it out; when that
 * would leave one too low for its words, each takes its least and it scrolls.
 */
export function foldHeights({ space, ids, fontScale }: { space: number; ids: readonly ClothId[]; fontScale: number }): { rows: FoldRow[]; scrolls: boolean; tight: boolean } {
  const shared = fontScale <= SHARES_UNTIL;
  const pair = ids.filter((id) => id === 'checkers' || id === 'connect4');
  const plan = [
    { ids: ids.filter((id) => id === MAKA), share: 1, least: 112 },
    { ids: ids.filter((id) => id === 'bowling'), share: 1, least: 112 },
    { ids: ids.filter((id) => id === 'chess'), share: 1, least: 112 },
    ...(shared ? [pair] : pair.map((id) => [id])).map((row) => ({ ids: row, share: 1.06, least: 118 })),
    { ids: ids.filter((id) => id === 'truths'), share: ids.includes('bowling') ? 0.7 : space < SNUG ? 0.62 : 0.56, least: 84 },
  ].filter((row) => row.ids.length > 0);
  const shares = plan.reduce((sum, row) => sum + row.share, 0);
  const fits = plan.every((row) => (space * row.share) / shares >= row.least * fontScale);
  return {
    rows: plan.map((row) => ({ ids: row.ids, h: fits ? (space * row.share) / shares : row.least * fontScale })),
    scrolls: !fits,
    tight: !fits || space / shares < TIGHT,
  };
}

/** A fold's id is a game with tables, except the two that live in the chat itself. */
export const isTableGame = (id: ClothId): id is GameId => id !== 'truths' && id !== 'bowling';
