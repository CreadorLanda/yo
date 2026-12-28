import type { GameId, PlayCard, PlayPerson } from '@/data/api/play';
import { GAME_PLAYERS, gameNameKey, MAKA, RELEASED } from '@/data/play-model';
import type { GameKind } from '@/data/play-theme';

/**
 * What the games list shows, and how its tiles share the room. Pure: where the
 * list opens, a group, a call or a live, only changes what goes in.
 */

export type Fold = {
  id: GameKind;
  /** People this chat or call still needs before the game can be played. 0: it can. */
  lacks: number;
  /** A table of it open here. `missing`: how many it needs to begin, once you sit. */
  table?: { id: string; state: 'mine' | 'waiting' | 'playing'; people: PlayPerson[]; missing: number };
};

export const FOLD_PLAYERS: Record<GameKind, { min: number; max?: number }> = { ...GAME_PLAYERS, bowling: { min: 2, max: 6 }, truths: { min: 2 } };
/** The i18n key of a game's name, the two played in a chat's messages included. */
export const foldNameKey = (id: GameKind) => (id === 'truths' ? 'game.title' : id === 'bowling' ? 'bowling.title' : gameNameKey(id));
/** The i18n key of what a game is, in a few words. */
export const foldLineKey = (id: GameKind) =>
  id === MAKA ? 'play.fold_maka' : id === 'burro' ? 'play.fold_burro' : id === 'sueca' ? 'play.fold_sueca' : id === 'ludo' ? 'play.fold_ludo' : id === 'irrites' ? 'play.fold_irrites' : id === 'life' ? 'play.fold_life' : id === 'bowling' ? 'play.fold_bowling' : id === 'truths' ? 'play.fold_truths' : 'play.fold_duel';
const ORDER: readonly GameKind[] = [MAKA, 'burro', 'sueca', 'ludo', 'irrites', 'life', 'bowling', 'chess', 'checkers', 'connect4', 'truths'];

const stateOf = (t: PlayCard, me: string | undefined) =>
  t.people.some((p) => p.user_id === me) ? ('mine' as const) : t.status === 'playing' ? ('playing' as const) : ('waiting' as const);

/**
 * Which of several tables of one game to offer: mine, then one that waits, then
 * one that plays. One where there is no seat for me is not offered at all.
 */
export function tableFor(id: GameKind, tables: readonly PlayCard[], me: string | undefined): PlayCard | undefined {
  const open = tables.filter((t) => t.game === id && (t.can === 'in' || t.can === 'join'));
  return (['mine', 'waiting', 'playing'] as const).flatMap((s) => open.find((t) => stateOf(t, me) === s) ?? [])[0];
}

function tableOf(id: GameKind, tables: readonly PlayCard[], me: string | undefined): Fold['table'] {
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

export function foldsFor({ people, tables, me, truths = false, bowling = false, offered = RELEASED }: {
  /** How many are in the chat or in the call, you included. While that is unknown, nobody is said to be missing. */
  people: number | undefined;
  tables: readonly PlayCard[];
  me: string | undefined;
  /** Two truths and a lie is played here. Nowhere for now: what was played stays in its messages. */
  truths?: boolean;
  /** Bowling is played here: in a chat, never over a call or a live. */
  bowling?: boolean;
  /** The table games there are to start (`useOffered`). */
  offered?: readonly GameId[];
}): Fold[] {
  const here = (id: GameKind) => (id === 'truths' ? truths : id === 'bowling' ? bowling : offered.includes(id));
  // Between two people, a game for more is not one that lacks somebody: it is another kind of game.
  const fits = (id: GameKind) => people !== 2 || FOLD_PLAYERS[id].min <= 2 || !!tableOf(id, tables, me);
  return ORDER.filter((id) => here(id) && fits(id)).map((id) => ({
    id,
    lacks: people === undefined ? 0 : Math.max(0, FOLD_PLAYERS[id].min - people),
    table: tableOf(id, tables, me),
  }));
}

/** Below this the strip that closes the list gives it some of its height. */
export const LOW = 620;
/** Between two tiles, and between them and the edge of the screen. */
export const TILE_GAP = 10;
export const TILE_EDGE = 12;
/** The least a tile can be and still hold its pieces, its name and a line. */
const LEAST = 132;
/** Across a row, with large type: the words are beside the pieces. */
const LEAST_ACROSS = 104;
/** From this width on, three fit side by side. */
const WIDE = 560;
/** From this size of type on, two games no longer fit side by side. */
export const SHARES_UNTIL = 1.3;

/** How many tiles there are side by side. */
export const columnsFor = (width: number, fontScale: number) => (fontScale > SHARES_UNTIL ? 1 : width >= WIDE ? 3 : 2);

/**
 * The games in rows of tiles, all of one height, in the room there is. When
 * that would leave them too low for their words, each takes its least and the
 * list scrolls. A game left over has the first row to itself.
 */
export function tilesFor({ space, width, ids, fontScale }: { space: number; width: number; ids: readonly GameKind[]; fontScale: number }): {
  rows: GameKind[][];
  height: number;
  /** One to a row, its words beside its pieces. */
  across: boolean;
  scrolls: boolean;
} {
  const across = fontScale > SHARES_UNTIL;
  const columns = columnsFor(width, fontScale);
  const over = ids.length % columns;
  const rows = over ? [ids.slice(0, over)] : [];
  for (let i = over; i < ids.length; i += columns) rows.push(ids.slice(i, i + columns));
  const least = (across ? LEAST_ACROSS : LEAST) * Math.max(1, fontScale);
  const share = (space - TILE_EDGE * 2 - TILE_GAP * (rows.length - 1)) / rows.length;
  const most = Math.max(least, Math.min(228, ((width - TILE_EDGE * 2) / columns) * 1.2));
  return { rows: rows.map((r) => [...r]), height: Math.min(most, Math.max(least, share)), across, scrolls: share < least };
}

/** Narrower than this, for type at its own size, and the longest line under a name does not fit. */
const ONE_LINE = 155;
/** How many lines the words under a name may take in a tile `width` wide. */
export const tileLines = (width: number, fontScale: number) => (width / fontScale < ONE_LINE ? 2 : 1);

/**
 * Whether the cloth, `ay` tall by now, has brought a tile out: then its pieces
 * land. `top` is where the tile begins once the list is open, and `tall` how
 * tall the list is then. Further down than that nothing brings it: it is out
 * when the cloth is.
 */
export function isTileOut({ ay, top, h, tall, up }: { ay: number; top: number; h: number; tall: number; up: boolean }): boolean {
  'worklet';
  if (up) return ay > 60 && (ay > tall - 2 || top + Math.max(0, tall - ay) + h * 0.5 < tall);
  return ay > 96 && top + Math.min(0, ay - tall) + h * 0.45 > 0;
}

/** A game with tables, except the two that live in the chat itself. */
export const isTableGame = (id: GameKind): id is GameId => id !== 'truths' && id !== 'bowling';
