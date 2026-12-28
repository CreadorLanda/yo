import type { GameId, MakaCard, MakaColor, PlayCan, PlayMatch, PlayPerson, PlayTable, SuecaView, TableAccess } from '@/data/api/play';

/**
 * The parts of a game table that are decisions rather than pictures. Pure, so
 * they can be tested without a socket or a screen.
 */

/**
 * Maka's id, as the server stores it and as it goes in cards, stories and links.
 * It is the one it was released with: older apps know no other and fail to draw
 * one they do not know. Nobody sees it; our texts go by `gameWord`.
 */
export const MAKA = 'uno';

export const GAME_IDS: readonly GameId[] = [MAKA, 'burro', 'sueca', 'ludo', 'irrites', 'life', 'chess', 'checkers', 'connect4'];
/** The ones every installed app can draw. A server may hold the others back (data/play-offered.ts). */
export const RELEASED: readonly GameId[] = [MAKA, 'chess', 'checkers', 'connect4'];

/** How many people each game is dealt to. The server says the same (engine/*.go). */
export const GAME_PLAYERS: Record<GameId, { min: number; max: number }> = {
  [MAKA]: { min: 2, max: 4 },
  burro: { min: 2, max: 6 },
  sueca: { min: 4, max: 4 },
  ludo: { min: 2, max: 4 },
  irrites: { min: 2, max: 4 },
  chess: { min: 2, max: 2 },
  checkers: { min: 2, max: 2 },
  connect4: { min: 2, max: 2 },
  life: { min: 2, max: 6 },
};

/** Burro: how many cards each can be dealt. The server says the same. */
export const HAND_SIZE = { min: 3, max: 8 };

/**
 * A game id that came from outside: a card, a link, the server. Null is a game
 * this version of the app does not know, which may well exist in a newer one.
 */
export function readGameId(v: unknown): GameId | null {
  return GAME_IDS.find((id) => id === v) ?? null;
}

/** Leave out what this version of the app cannot play. */
export function knownGames<T extends { game: string }>(list: readonly T[]): (T & { game: GameId })[] {
  return list.flatMap((x) => {
    const game = readGameId(x.game);
    return game ? [{ ...x, game }] : [];
  });
}

/** How the i18n keys call a game: `play.about_…`, `play.reason_win_…`. */
export const gameWord = (id: GameId) => (id === MAKA ? 'maka' : id);

/** The i18n key of a game's name. */
export function gameNameKey(game: string): string {
  const id = readGameId(game);
  return id ? `play.game_${gameWord(id)}` : 'play.title';
}

/** The i18n key of who may sit. A table opened in a chat is for that chat, not for the host's friends. */
export function accessKey(table: { access: TableAccess; from_chat?: boolean }): string {
  return table.from_chat && table.access === 'friends' ? 'play.only_chat' : `play.access_${table.access}`;
}

const DOOR: Record<PlayCan, string> = {
  testing: 'webgames.testing',
  in: 'play.resume',
  join: 'play.join',
  ask: 'play.ask',
  pending: 'play.asked',
  declined: 'play.declined',
  full: 'play.full',
  friends_only: 'play.friends_only',
  closed: 'play.closed',
};

/** The i18n key of what a table's door says to someone: the way in, or why there is none. */
export function doorKey(table: { can: PlayCan; from_chat?: boolean }): string {
  return table.can === 'friends_only' && table.from_chat ? 'play.chat_only' : DOOR[table.can];
}

/**
 * What sharing a table in a story does to its door: nothing, open it to
 * requests, or no sharing at all. Contacts are of a table of mine, but not of
 * one that belongs to a chat, and only the host can open it up.
 */
export function sharing(table: { access: TableAccess; from_chat: boolean }, host: boolean, visibility: 'contacts' | 'public'): 'as_is' | 'opens' | 'no' {
  if (table.access !== 'friends') return 'as_is';
  if (!host) return table.from_chat ? 'no' : 'as_is';
  return table.from_chat || visibility === 'public' ? 'opens' : 'as_is';
}

/**
 * Keep the newer of two copies of a table. Updates come over the socket and
 * from fetches, and can cross; an older one must not undo a move on screen.
 */
export function newerTable(current: PlayTable | null, next: PlayTable): PlayTable {
  if (current && current.id === next.id && current.version > next.version) return current;
  return next;
}

/** What to call someone where there is little room: a sentence, a small tile. */
export function firstName(p?: { name: string; username: string }): string {
  return p ? p.name.trim().split(/\s+/)[0] || p.username : '';
}

/** Who is dealt into the game that is on, in playing order. */
export function playersOf(table: PlayTable): string[] {
  const view = table.match?.view;
  if (!view) return table.people.slice(0, table.max_players).map((p) => p.user_id);
  if ('seats' in view) return view.seats.map((s) => s.user_id);
  // A game this version does not know may say it some other way.
  return [...(view.players ?? [])];
}

/** Still has something to lose by leaving: dealt in, and neither out of cards nor out of the game. */
export function stillPlaying(table: PlayTable, me: string): boolean {
  if (table.status !== 'playing' || !playersOf(table).includes(me)) return false;
  const view = table.match?.view;
  const seat = view && 'seats' in view ? view.seats.find((s) => s.user_id === me) : undefined;
  return !(seat && (('place' in seat && seat.place > 0) || ('gone' in seat && seat.gone)));
}

/** A match that stopped because someone is missing, and goes on by itself when they are all here. */
export function waitingMatch(table: PlayTable): SuecaView | null {
  const view = table.match?.view;
  return table.status === 'lobby' && view && 'phase' in view && view.phase === 'wait' ? view : null;
}

/** What leaving a running game does to it. */
export const leaveKey = (table: PlayTable) => (table.game === 'sueca' ? 'play.leave_body_lasting' : 'play.leave_body');

/** Two strangers can play it: the queue puts no more than that together. */
export const forTwo = (game: GameId) => GAME_PLAYERS[game].min <= 2;

/** Refused because the game had already moved on: what is on screen now says it all. */
export const LATE_MOVES: readonly string[] = ['game_over', 'stale_move', 'no_game_running'];

/** The seats of a game and who has them, empty ones last. More may be at the table: they watch. */
export function seatsOf<T>(game: GameId, people: readonly T[]): (T | null)[] {
  return Array.from({ length: GAME_PLAYERS[game].max }, (_, i) => people[i] ?? null);
}

/** People in the order their faces are shown: the others first, me last. */
export function facesOf(table: PlayTable, me: string): PlayPerson[] {
  const mine = table.people.filter((p) => p.user_id === me);
  const seat = mine[0]?.seat ?? -1;
  // From the seat after mine, the way they sit around the table.
  const after = table.people.filter((p) => p.user_id !== me && p.seat > seat);
  const before = table.people.filter((p) => p.user_id !== me && p.seat <= seat);
  return [...after, ...before, ...mine];
}

/**
 * How much of the turn is left, 1 to 0, and in how many milliseconds it ends.
 * `skew` is the server's clock minus this phone's.
 */
export function turnLeft(match: PlayMatch | undefined, now: number, skew: number): { part: number; ms: number } | null {
  if (!match || match.over || !match.turn_started_at || !match.turn_deadline) return null;
  const start = Date.parse(match.turn_started_at);
  const end = Date.parse(match.turn_deadline);
  // The clock on screen ticks by itself: it can be a moment behind the turn.
  const ms = Math.max(0, Math.min(end - (now + skew), Math.max(0, end - start)));
  return { ms, part: end > start ? Math.min(1, ms / (end - start)) : 0 };
}

/** What the clock of one side of a duel reads, in milliseconds. */
export function bankOf(match: PlayMatch, side: number, now: number, skew: number): number {
  const view = match.view;
  if (!('bank_ms' in view)) return 0;
  const running = !match.over && match.turn === view.players[side];
  if (!running) return view.bank_ms[side];
  return turnLeft(match, now, skew)?.ms ?? view.bank_ms[side];
}

export function clockText(ms: number): string {
  const s = Math.ceil(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

const COLOR_ORDER: Record<MakaColor, number> = { r: 0, y: 1, g: 2, b: 3 };
const VALUE_ORDER = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9', 'skip', 'reverse', '+2', 'wild', '+4'];

/** A hand the way people hold it: by colour, then value, wild cards last. */
export function sortHand(hand: readonly MakaCard[]): MakaCard[] {
  const rank = (c: MakaCard) => (c.color ? COLOR_ORDER[c.color] : 4) * 100 + VALUE_ORDER.indexOf(c.value);
  return [...hand].sort((a, b) => rank(a) - rank(b) || a.id - b.id);
}

/** The others in a hand that are the same as one of them, whatever their colour. None for a card of any colour. */
export function equals(hand: readonly MakaCard[], id: number): MakaCard[] {
  const card = hand.find((c) => c.id === id);
  return card?.color ? hand.filter((c) => c.id !== id && c.value === card.value) : [];
}

/** The ways to put down a card and all its equals: one for each colour that can end on top. The first of each can go down now. */
export function setsOf(hand: readonly MakaCard[], id: number, playable: readonly number[]): MakaCard[][] {
  const card = hand.find((c) => c.id === id);
  const rest = equals(hand, id);
  if (!card || !rest.length) return [];
  const all = [card, ...rest];
  const ways: MakaCard[][] = [];
  for (const last of all) {
    const first = last === card ? rest.find((c) => playable.includes(c.id)) : card;
    if (!first || ways.some((w) => w[w.length - 1].color === last.color)) continue;
    ways.push([first, ...all.filter((c) => c !== first && c !== last), last]);
  }
  return ways;
}

/**
 * How cards share a row. They overlap to fit, never so much that the corner
 * telling them apart is covered; past that the row scrolls.
 */
export function handLayout(count: number, width: number, card: number): { step: number; total: number; scrolls: boolean } {
  if (count <= 1) return { step: card, total: card, scrolls: false };
  const least = card * 0.42;
  const roomy = card * 0.86;
  const fit = (width - card) / (count - 1);
  const step = Math.max(least, Math.min(roomy, fit));
  const total = card + step * (count - 1);
  return { step, total, scrolls: total > width + 0.5 };
}

/** The rows and columns that show this many faces largest in a space. */
export function faceGrid(count: number, width: number, height: number, gap: number): { columns: number; w: number; h: number } {
  let best = { columns: 1, w: 0, h: 0, area: -1 };
  for (let columns = 1; columns <= Math.max(1, count); columns += 1) {
    const rows = Math.ceil(count / columns);
    const w = (width - gap * (columns - 1)) / columns;
    const h = (height - gap * (rows - 1)) / rows;
    if (w <= 0 || h <= 0) continue;
    // A face wants to be about as wide as it is tall: score the largest
    // three-by-four picture that fits, not the raw area of the tile.
    const area = Math.min(w, h * 1.1) * Math.min(h, w * 1.45);
    if (area > best.area) best = { columns, w, h, area };
  }
  return { columns: best.columns, w: best.w, h: best.h };
}

/** Where each of `count` faces is, in the space they are laid out in: rows in the middle of it, the last one too. */
export function tilesAt(count: number, { columns, w, h }: { columns: number; w: number; h: number }, space: { w: number; h: number }, gap: number): { x: number; y: number; w: number; h: number }[] {
  const rows = Math.ceil(count / columns);
  const top = (space.h - rows * h - (rows - 1) * gap) / 2;
  return Array.from({ length: count }, (_, i) => {
    const row = Math.floor(i / columns);
    const here = Math.min(columns, count - row * columns);
    const left = (space.w - here * w - (here - 1) * gap) / 2;
    return { x: left + (i % columns) * (w + gap), y: top + row * (h + gap), w, h };
  });
}

/** Did this person win, lose, draw, or only watch. */
export function outcomeFor(table: PlayTable, me: string): 'won' | 'lost' | 'draw' | 'watched' | null {
  const match = table.match;
  if (!match?.over) return null;
  if (match.winner === me || match.winners?.includes(me)) return 'won';
  const played = playersOf(table).includes(me);
  if (!match.winner) return played ? 'draw' : 'watched';
  return played ? 'lost' : 'watched';
}

/** The squares of a board as this side sees them: its own pieces nearest. */
export function boardOrder(side: number): number[] {
  const squares = Array.from({ length: 64 }, (_, i) => i);
  return side === 1 ? squares.reverse() : squares;
}

const WORTH: Record<string, number> = { p: 1, n: 3, b: 3, r: 5, q: 9 };

/** What each side has captured, and who is ahead by how much. */
export function chessTaken(taken: string): { byWhite: string[]; byBlack: string[]; lead: number } {
  const order = (a: string, b: string) => WORTH[b.toLowerCase()] - WORTH[a.toLowerCase()];
  const all = [...taken];
  const byBlack = all.filter((c) => c === c.toUpperCase()).sort(order);
  const byWhite = all.filter((c) => c !== c.toUpperCase()).sort(order);
  const sum = (list: string[]) => list.reduce((n, c) => n + WORTH[c.toLowerCase()], 0);
  return { byWhite, byBlack, lead: sum(byWhite) - sum(byBlack) };
}

export type Placed = { key: string; piece: string; sq: number };

/**
 * Give each piece a name that survives a move. The server sends boards, not
 * movements, so the piece that left a square is matched to where it went.
 */
export function trackPieces(before: Placed[], board: string, last: readonly number[]): Placed[] {
  const free = new Map(before.map((p) => [p.sq, p]));
  const out: Placed[] = [];
  const homeless: { piece: string; sq: number }[] = [];
  for (let sq = 0; sq < board.length; sq += 1) {
    const piece = board[sq];
    if (piece === '.') continue;
    const was = free.get(sq);
    if (was && was.piece === piece) {
      out.push(was);
      free.delete(sq);
    } else homeless.push({ piece, sq });
  }
  for (const h of homeless) {
    // Where the last move started, when it ended here; otherwise any piece of
    // the same kind that lost its square (the rook in castling).
    const cameFrom = h.sq === last[last.length - 1] ? free.get(last[0]) : undefined;
    const was = cameFrom ?? [...free.values()].find((p) => p.piece === h.piece);
    if (was) free.delete(was.sq);
    out.push({ key: was?.key ?? `${h.piece}${h.sq}`, piece: h.piece, sq: h.sq });
  }
  // Two pieces must never share a name, however a board was reached.
  const seen = new Set<string>();
  return out
    .map((p) => {
      let key = p.key;
      while (seen.has(key)) key += '+';
      seen.add(key);
      return { ...p, key };
    })
    .sort((a, b) => (a.key < b.key ? -1 : 1));
}

/** The pieces that left the board between two positions, where they were. */
export function gonePieces(before: readonly Placed[], after: readonly Placed[]): Placed[] {
  const here = new Set(after.map((p) => p.key));
  return before.filter((p) => !here.has(p.key));
}
