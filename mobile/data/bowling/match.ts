import { MAX_ANGLE } from './aim';
import { MAX_AIM_X, MAX_HOOK, MAX_POWER, type Throw } from './physics';
import { FRAMES, PINS, viewGame } from './score';

/**
 * A bowling match in a chat, 2 to 6 players.
 *
 * Like the other game (data/game.ts) there is no server state: every move is an
 * end-to-end encrypted `game` message, and each phone replays them in order.
 * One message per turn, carrying its balls: the others simulate the same throws
 * and watch them, but the pins that fell are part of the message, so two phones
 * whose maths differ in the last decimal still agree on the score.
 *
 * A long match outgrows the page of messages a chat loads, so every turn also
 * carries the board it was played on. A phone that never saw the start picks
 * the match up from there.
 *
 * As with the other game, a modified client could cheat. What replay does
 * guarantee is that nobody can play for someone else or out of turn.
 */

export const BOWLING_ID = 'bowling';
export const MIN_PLAYERS = 2;
export const MAX_PLAYERS = 6;

export interface Ball extends Throw {
  /** Pins this ball knocked down, one bit per pin. */
  down: number;
}

export interface Board {
  /** In playing order. */
  playerIds: string[];
  /** Every ball so far, per player, in the same order. */
  rolls: number[][];
  /** Players who left or were taken out. */
  out: string[];
}

export type MatchEvent = { gameId: string; playerId: string } & (
  | { action: 'start'; seats: number }
  | { action: 'join' }
  | { action: 'begin'; board: Board }
  | { action: 'turn'; turn: number; balls: Ball[]; board: Board }
  | { action: 'leave' }
  /** Someone who stopped playing is taken out so the others can go on. */
  | { action: 'drop'; turn: number; target: string; board: Board }
);

export interface Turn {
  turn: number;
  playerId: string;
  balls: Ball[];
}

export interface MatchState extends Board {
  gameId: string;
  hostId: string;
  seats: number;
  phase: 'none' | 'lobby' | 'playing' | 'ended';
  /** Frames completed by everyone together; the number of the turn to come. */
  turn: number;
  currentId: string | null;
  /** Turns seen in the loaded messages, oldest first. */
  turns: Turn[];
  winnerIds: string[];
}

export const popcount = (mask: number) => {
  let n = 0;
  for (let m = mask; m; m &= m - 1) n++;
  return n;
};

export const toMask = (pins: readonly boolean[]) => pins.reduce((m, on, i) => (on ? m | (1 << i) : m), 0);

const FULL = (1 << PINS) - 1;
export const fromMask = (mask: number) => Array.from({ length: PINS }, (_, i) => (mask & (1 << i)) !== 0);

export function framesDone(rolls: readonly number[]): number {
  const v = viewGame(rolls);
  return v.done ? FRAMES : v.current;
}

/**
 * Play balls onto a player's sheet. Null when they do not fit: pins that were
 * not standing, or balls past the end of the frame.
 */
export function playBalls(
  rolls: readonly number[],
  balls: readonly Pick<Ball, 'down'>[],
): { rolls: number[]; standing: number; frameDone: boolean } | null {
  const before = framesDone(rolls);
  const next = [...rolls];
  let standing = FULL;
  let frameDone = false;
  for (const { down } of balls) {
    if (frameDone || before >= FRAMES || (down & ~standing) !== 0) return null;
    next.push(popcount(down));
    frameDone = framesDone(next) > before;
    standing = viewGame(next).rerack ? FULL : standing & ~down;
  }
  return { rolls: next, standing, frameDone };
}

const NONE: MatchState = {
  gameId: '', hostId: '', seats: 0, phase: 'none', playerIds: [], rolls: [], out: [],
  turn: 0, currentId: null, turns: [], winnerIds: [],
};

/** Everything that follows from the board alone. */
function settle(state: MatchState): MatchState {
  const done = state.rolls.map(framesDone);
  const active = state.playerIds.filter((id) => !state.out.includes(id));
  const doneOf = (id: string) => done[state.playerIds.indexOf(id)];
  // Fewest frames goes next, in playing order.
  const least = Math.min(...active.map(doneOf));
  const turn = done.reduce((a, b) => a + b, 0);
  if (active.length >= MIN_PLAYERS && least < FRAMES) {
    return { ...state, phase: 'playing', turn, currentId: active.find((id) => doneOf(id) === least)!, winnerIds: [] };
  }
  const score = (id: string) => viewGame(state.rolls[state.playerIds.indexOf(id)]).score;
  const best = Math.max(...active.map(score));
  return { ...state, phase: 'ended', turn, currentId: null, winnerIds: active.filter((id) => score(id) === best) };
}

const boardOf = (s: Board): Board => ({ playerIds: s.playerIds, rolls: s.rolls, out: s.out });

export function replayMatch(events: readonly MatchEvent[]): MatchState {
  let s = NONE;
  const seen = new Set<string>();

  const adopt = (e: MatchEvent, board: Board) => {
    s = settle({ ...NONE, ...board, gameId: e.gameId, hostId: board.playerIds[0], seats: board.playerIds.length });
  };

  for (const e of events) {
    if (e.action === 'start') {
      if (seen.has(e.gameId)) continue;
      seen.add(e.gameId);
      s = { ...NONE, gameId: e.gameId, hostId: e.playerId, seats: e.seats, phase: 'lobby', playerIds: [e.playerId], rolls: [[]] };
      continue;
    }
    if (e.gameId !== s.gameId) {
      // Either a late move of a match that was replaced, or one whose start is
      // further back than the loaded messages.
      if (seen.has(e.gameId) || !('board' in e) || !e.board.playerIds.includes(e.playerId)) continue;
      seen.add(e.gameId);
      adopt(e, e.board);
    } else if ('turn' in e && s.phase === 'playing' && e.turn > s.turn) {
      // Moves in between were deleted or have disappeared. The board is taken
      // only from somebody at this table, and only with the same people at it.
      if (!s.playerIds.includes(e.playerId) || e.board.playerIds.join() !== s.playerIds.join()) continue;
      const turns = s.turns;
      adopt(e, e.board);
      s = { ...s, turns };
    }

    switch (e.action) {
      case 'join':
        if (s.phase !== 'lobby' || s.playerIds.includes(e.playerId) || s.playerIds.length >= s.seats) break;
        s = { ...s, playerIds: [...s.playerIds, e.playerId], rolls: [...s.rolls, []] };
        // A full table has nobody left to wait for.
        if (s.playerIds.length === s.seats) s = settle(s);
        break;
      case 'begin':
        if (s.phase !== 'lobby' || !s.playerIds.includes(e.playerId) || s.playerIds.length < MIN_PLAYERS) break;
        s = settle(s);
        break;
      case 'turn': {
        if (s.phase !== 'playing' || e.playerId !== s.currentId || e.turn !== s.turn) break;
        const seat = s.playerIds.indexOf(e.playerId);
        const played = playBalls(s.rolls[seat], e.balls);
        if (!played?.frameDone) break;
        s = settle({
          ...s,
          rolls: s.rolls.map((r, i) => (i === seat ? played.rolls : r)),
          turns: [...s.turns, { turn: e.turn, playerId: e.playerId, balls: e.balls }],
        });
        break;
      }
      case 'leave':
        if (s.phase === 'lobby' && s.playerIds.includes(e.playerId)) {
          const playerIds = s.playerIds.filter((id) => id !== e.playerId);
          s = playerIds.length
            ? { ...s, playerIds, rolls: playerIds.map(() => []), hostId: playerIds[0] }
            : NONE;
        } else if (s.phase === 'playing' && s.playerIds.includes(e.playerId) && !s.out.includes(e.playerId)) {
          s = settle({ ...s, out: [...s.out, e.playerId] });
        }
        break;
      case 'drop':
        if (s.phase !== 'playing' || e.turn !== s.turn || e.target !== s.currentId) break;
        if (!s.playerIds.includes(e.playerId) || s.out.includes(e.playerId)) break;
        s = settle({ ...s, out: [...s.out, e.target] });
        break;
    }
  }
  return s;
}

/** The sheets as they stood before turn `shown` of the seen ones was played. */
export function rollsBefore(state: MatchState, shown: number): number[][] {
  const later = state.turns.slice(shown);
  return state.rolls.map((rolls, i) => {
    const hidden = later.reduce((n, t) => (t.playerId === state.playerIds[i] ? n + t.balls.length : n), 0);
    return hidden ? rolls.slice(0, -hidden) : rolls;
  });
}

/** The move for a finished frame. */
export function turnEvent(state: MatchState, playerId: string, balls: Ball[]): MatchEvent {
  return { action: 'turn', gameId: state.gameId, playerId, turn: state.turn, balls, board: boardOf(state) };
}

export function dropEvent(state: MatchState, playerId: string): MatchEvent | null {
  if (!state.currentId) return null;
  return { action: 'drop', gameId: state.gameId, playerId, turn: state.turn, target: state.currentId, board: boardOf(state) };
}

/**
 * How far down the lane the oil goes, in metres. It is where the ball stops
 * sliding and the hook takes hold, and it can be seen on the lane. Each match
 * has its own, the same for everyone in it, and it dries a little every frame:
 * a throw that worked at the start has to be found again.
 */
export function laneOil(gameId: string, frame: number): number {
  let h = 2166136261;
  for (let i = 0; i < gameId.length; i++) h = Math.imul(h ^ gameId.charCodeAt(i), 16777619);
  h = Math.imul(h ^ (h >>> 15), 2246822507);
  return 3.2 + (((h ^ (h >>> 13)) >>> 0) / 2 ** 32) * 0.9 - 0.05 * frame;
}

/** What the physics is fed: rounded, so the wire carries exactly what was thrown. */
export function roundThrow(t: Throw): Throw {
  const r = (v: number) => Math.round(v * 1e4) / 1e4;
  return { x: r(t.x), angle: r(t.angle), power: r(t.power), hook: r(t.hook) };
}

// ── Reading messages, without trusting their shape ─────────────────────────

const isId = (v: unknown): v is string => typeof v === 'string' && v.length > 0 && v.length <= 64;
const isCount = (v: unknown, max: number): v is number =>
  typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= max;
const isObject = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object';

function parseBoard(v: unknown): Board | null {
  if (!isObject(v) || !Array.isArray(v.playerIds) || !Array.isArray(v.rolls) || !Array.isArray(v.out)) return null;
  const { playerIds, rolls, out } = v;
  if (playerIds.length < MIN_PLAYERS || playerIds.length > MAX_PLAYERS || rolls.length !== playerIds.length) return null;
  if (!playerIds.every(isId) || new Set(playerIds).size !== playerIds.length) return null;
  if (!out.every((id) => playerIds.includes(id))) return null;
  if (!rolls.every((r) => Array.isArray(r) && r.length <= 21 && r.every((n) => isCount(n, PINS)))) return null;
  return { playerIds, rolls: rolls as number[][], out: [...new Set(out as string[])] };
}

export function parseBall(v: unknown): Ball | null {
  if (!isObject(v) || !isCount(v.down, FULL)) return null;
  const { x, angle, power, hook, down } = v;
  const within = (n: unknown, most: number) => typeof n === 'number' && Math.abs(n) <= most;
  if (!within(x, MAX_AIM_X) || !within(angle, MAX_ANGLE) || !within(hook, MAX_HOOK)) return null;
  if (!within(power, MAX_POWER) || (power as number) < 0) return null;
  return { x, angle, power, hook, down } as Ball;
}

export function parseMatchEvent(v: unknown): MatchEvent | null {
  if (!isObject(v) || !isId(v.gameId) || !isId(v.playerId)) return null;
  const base = { gameId: v.gameId, playerId: v.playerId };
  switch (v.action) {
    case 'start':
      return isCount(v.seats, MAX_PLAYERS) && v.seats >= MIN_PLAYERS ? { ...base, action: 'start', seats: v.seats } : null;
    case 'join':
      return { ...base, action: 'join' };
    case 'leave':
      return { ...base, action: 'leave' };
    case 'begin': {
      const board = parseBoard(v.board);
      return board ? { ...base, action: 'begin', board } : null;
    }
    case 'turn': {
      const board = parseBoard(v.board);
      if (!board || !isCount(v.turn, MAX_PLAYERS * FRAMES) || !Array.isArray(v.balls) || v.balls.length > 3) return null;
      const balls = v.balls.map(parseBall);
      return balls.every((b): b is Ball => b !== null) ? { ...base, action: 'turn', turn: v.turn, balls, board } : null;
    }
    case 'drop': {
      const board = parseBoard(v.board);
      if (!board || !isCount(v.turn, MAX_PLAYERS * FRAMES) || !isId(v.target)) return null;
      return { ...base, action: 'drop', turn: v.turn, target: v.target, board };
    }
    default:
      return null;
  }
}

/**
 * The match's moves out of a chat's messages, oldest first. A move counts only
 * when its message really came from the player it names, and one that failed to
 * send does not count at all: the others never got it.
 */
export function extractMatchEvents(
  messages: readonly {
    attachment?: { kind: string } | null;
    fromMe: boolean;
    senderId?: string;
    status?: string;
    deletedAt?: string;
  }[],
  meId: string | null,
): MatchEvent[] {
  const out: MatchEvent[] = [];
  for (const m of messages) {
    const a = m.attachment as { kind: string; game?: unknown; match?: unknown } | null | undefined;
    if (a?.kind !== 'game' || a.game !== BOWLING_ID || m.status === 'failed' || m.deletedAt) continue;
    const e = parseMatchEvent(a.match);
    if (e && e.playerId === (m.fromMe ? meId : m.senderId)) out.push(e);
  }
  return out;
}
