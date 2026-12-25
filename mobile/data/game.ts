/**
 * Verdade ou mentira (two truths and a lie) — the game engine.
 *
 * Runs 100% client-side on every participant's device. Messages of
 * message_type 'game' (chats) or game posts (channels) carry a JSON payload
 * with one event; each device replays the stream to derive the same state.
 * There is no server state and chat payloads are end-to-end encrypted.
 *
 * A round: a deterministic author (derived from seed + round + sorted ids)
 * writes three statements and commits to which one is the lie; everybody else
 * votes; the author reveals (lie + nonce, checked against the commitment);
 * then anybody moves the game on. Guessers who found the lie score 1, the
 * author scores 1 per guesser who was fooled.
 *
 * Fairness: see data/game-commit.ts. A modified client could still cheat;
 * the commitment only keeps the lie out of the other players' UI.
 *
 * Messages sent with the previous game ('truth-or-dare') still parse as
 * `null` here and are ignored by the replay.
 */

import { BOWLING_ID } from '@/data/bowling/match';
import { lieCommitment } from '@/data/game-commit';

export const GAME_ID = 'two-truths';
export const LEGACY_GAME_ID = 'truth-or-dare';

export const MAX_ROUNDS = 5;
export const STATEMENT_MAX = 140;
export const STATEMENT_COUNT = 3;

type Base = { kind: 'game'; game: typeof GAME_ID };

/** The single game message shape, serialised into the E2EE body. */
export type GameMessagePayload =
  | (Base & {
      action: 'start';
      seed: string;
      maxRounds: number;
      playerId?: string;
      playerIds?: string[];
    })
  | (Base & { action: 'join'; playerId: string })
  | (Base & {
      action: 'statements';
      playerId: string;
      round: number;
      statements: string[];
      /** hash(round:lieIndex:nonce), 64 hex chars — see lieCommitment. */
      commit: string;
    })
  | (Base & { action: 'vote'; playerId: string; round: number; index: number })
  | (Base & {
      action: 'reveal';
      playerId: string;
      round: number;
      lieIndex: number;
      nonce: string;
    })
  | (Base & { action: 'next'; playerId: string; round: number })
  /**
   * The author gives up the round without revealing anything — for a lost
   * secret (app reinstalled). No points, and the lie stays unknown.
   */
  | (Base & { action: 'skip'; playerId: string; round: number })
  /** Only a player of the game can end it. */
  | (Base & { action: 'end'; playerId: string });

export type GamePhase = 'lobby' | 'writing' | 'voting' | 'revealed' | 'ended';

export interface RoundResult {
  round: number;
  authorId: string;
  statements: string[];
  /** Null when the author skipped the round. */
  lieIndex: number | null;
  votes: Record<string, number>;
  /** Points earned this round, per player. */
  points: Record<string, number>;
}

export interface TwoTruthsState {
  active: boolean;
  seed: string;
  maxRounds: number;
  round: number;
  phase: GamePhase;
  /** Frozen roster for this stream. Channels build it through join events. */
  playerIds: string[];
  /** Author of the current round. */
  authorId: string | null;
  statements: string[] | null;
  commit: string | null;
  /** Current round votes: guesser id -> statement index. First vote wins. */
  votes: Record<string, number>;
  /** The lie, only once revealed and verified. */
  lieIndex: number | null;
  /** A reveal arrived that did not match the commitment (and was ignored). */
  revealRejected: boolean;
  /** The current round was given up by its author. */
  skipped: boolean;
  scoreboard: Record<string, number>;
  history: RoundResult[];
  ended: boolean;
  /** Everyone tied for the top score (empty when nobody scored). */
  winnerIds: string[];
  /** Sole winner, or null on a tie. */
  winnerId: string | null;
}

/** Pure, stable hash — must match across devices. */
function hashString(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/**
 * Deterministic player pick for a round.
 * `memberIds` must be sorted so every device orders the same way.
 */
export function pickPlayer(seed: string, round: number, memberIds: string[]): number {
  if (memberIds.length === 0) return -1;
  const h = hashString(`${seed}:${round}`);
  return h % memberIds.length;
}

/**
 * The next round's player, avoiding an immediate repeat.
 *
 * Stepping to the neighbour keeps every device in agreement, because the rule
 * is as deterministic as the pick it corrects.
 */
export function nextPlayer(
  seed: string,
  round: number,
  memberIds: string[],
  previousId: string | null,
): number {
  if (memberIds.length === 0) return -1;
  const idx = pickPlayer(seed, round, memberIds);
  if (memberIds.length > 1 && memberIds[idx] === previousId) {
    return (idx + 1) % memberIds.length;
  }
  return idx;
}

/** Sorted member ids — the deterministic-order requirement for the pick. */
export function sortedMemberIds(ids: string[]): string[] {
  return [...ids].sort();
}

/** Initial state for a fresh game. */
export function emptyState(): TwoTruthsState {
  return {
    active: false,
    seed: '',
    maxRounds: MAX_ROUNDS,
    round: 1,
    phase: 'lobby',
    playerIds: [],
    authorId: null,
    statements: null,
    commit: null,
    votes: {},
    lieIndex: null,
    revealRejected: false,
    skipped: false,
    scoreboard: {},
    history: [],
    ended: false,
    winnerIds: [],
    winnerId: null,
  };
}

function randomHex(bytes: number): string {
  const buf = new Uint8Array(bytes);
  const webCrypto = globalThis.crypto;
  if (webCrypto?.getRandomValues) {
    webCrypto.getRandomValues(buf);
  } else {
    // Hermes does not expose Web Crypto in this build. Keep the native
    // dependency out of the pure game engine's test graph.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const nativeCrypto = require('expo-crypto') as {
      getRandomBytes(length: number): Uint8Array;
    };
    buf.set(nativeCrypto.getRandomBytes(buf.length));
  }
  return Array.from(buf)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

/** Random seed, generated by the player who starts the game. */
export function newSeed(): string {
  return randomHex(16);
}

/** Random nonce for a round's commitment. Kept only on the author's device. */
export function newNonce(): string {
  return randomHex(16);
}

/**
 * Trim and validate the three statements: all present, at most
 * STATEMENT_MAX characters, and pairwise distinct (case-insensitive).
 * Returns the trimmed list, or null.
 */
export function normalizeStatements(raw: unknown): string[] | null {
  if (!Array.isArray(raw) || raw.length !== STATEMENT_COUNT) return null;
  const out: string[] = [];
  for (const s of raw) {
    if (typeof s !== 'string') return null;
    const v = s.trim();
    if (!v || v.length > STATEMENT_MAX) return null;
    out.push(v);
  }
  const seen = new Set(out.map((s) => s.toLocaleLowerCase()));
  if (seen.size !== STATEMENT_COUNT) return null;
  return out;
}

const COMMIT_RE = /^[0-9a-f]{64}$/;

function startRound(state: TwoTruthsState, previousAuthor: string | null) {
  state.statements = null;
  state.commit = null;
  state.votes = {};
  state.lieIndex = null;
  state.revealRejected = false;
  state.skipped = false;
  const idx =
    state.round === 1
      ? pickPlayer(state.seed, 1, state.playerIds)
      : nextPlayer(state.seed, state.round, state.playerIds, previousAuthor);
  state.authorId = idx >= 0 ? state.playerIds[idx] ?? null : null;
  state.phase = state.authorId ? 'writing' : 'lobby';
}

function finish(state: TwoTruthsState) {
  state.ended = true;
  state.phase = 'ended';
  state.authorId = null;
  const entries = Object.entries(state.scoreboard);
  const best = entries.reduce((m, [, v]) => Math.max(m, v), 0);
  state.winnerIds = best > 0 ? entries.filter(([, v]) => v === best).map(([id]) => id).sort() : [];
  state.winnerId = state.winnerIds.length === 1 ? state.winnerIds[0] : null;
}

/**
 * Replay the game event stream (chronological) into the current state.
 *
 * Anything that does not fit the state — wrong round, wrong player, repeated
 * event, bad commitment — is ignored, so duplicates and out-of-order events
 * cannot corrupt the game.
 *
 * @param payloads      parsed game payloads, chronological
 * @param memberIds     member ids, SORTED — drives deterministic picks
 */
export function replayGame(payloads: GameMessagePayload[], memberIds: string[]): TwoTruthsState {
  const state = emptyState();

  for (const p of payloads) {
    switch (p.action) {
      case 'start': {
        const fresh = emptyState();
        Object.assign(state, fresh);
        state.active = true;
        state.seed = p.seed;
        state.maxRounds = Math.min(Math.max(1, Math.floor(p.maxRounds)), MAX_ROUNDS);
        state.playerIds = sortedMemberIds(
          (p.playerIds?.length ? p.playerIds : memberIds).filter(Boolean),
        );
        if (p.playerId && !state.playerIds.includes(p.playerId)) {
          state.playerIds = sortedMemberIds([...state.playerIds, p.playerId]);
        }
        state.playerIds = [...new Set(state.playerIds)];
        if (state.playerIds.length >= 2) startRound(state, null);
        break;
      }
      case 'join': {
        if (!state.active || state.ended || state.phase !== 'lobby' || !p.playerId) break;
        if (!state.playerIds.includes(p.playerId)) {
          state.playerIds = sortedMemberIds([...state.playerIds, p.playerId]);
        }
        if (state.playerIds.length >= 2) startRound(state, null);
        break;
      }
      case 'statements': {
        if (!state.active || state.phase !== 'writing') break;
        if (p.round !== state.round || p.playerId !== state.authorId) break;
        const statements = normalizeStatements(p.statements);
        if (!statements || typeof p.commit !== 'string' || !COMMIT_RE.test(p.commit)) break;
        state.statements = statements;
        state.commit = p.commit;
        state.phase = 'voting';
        break;
      }
      case 'vote': {
        if (!state.active || state.phase !== 'voting' || p.round !== state.round) break;
        // The author knows the lie; letting them vote would be a free point.
        if (p.playerId === state.authorId || !state.playerIds.includes(p.playerId)) break;
        if (!Number.isInteger(p.index) || p.index < 0 || p.index >= STATEMENT_COUNT) break;
        // First vote wins: a vote cannot be changed after others have seen it.
        if (p.playerId in state.votes) break;
        state.votes[p.playerId] = p.index;
        break;
      }
      case 'reveal': {
        if (!state.active || state.phase !== 'voting' || p.round !== state.round) break;
        if (p.playerId !== state.authorId || !state.statements || !state.commit) break;
        if (!Number.isInteger(p.lieIndex) || p.lieIndex < 0 || p.lieIndex >= STATEMENT_COUNT) break;
        if (typeof p.nonce !== 'string' || !p.nonce) break;
        if (lieCommitment(state.round, p.lieIndex, p.nonce) !== state.commit) {
          // Flagged, not applied: the author may still send a valid reveal.
          state.revealRejected = true;
          break;
        }
        state.revealRejected = false;
        state.lieIndex = p.lieIndex;
        const points: Record<string, number> = {};
        for (const [guesser, vote] of Object.entries(state.votes)) {
          const winner = vote === p.lieIndex ? guesser : state.authorId;
          points[winner] = (points[winner] ?? 0) + 1;
        }
        for (const [id, pts] of Object.entries(points)) {
          state.scoreboard[id] = (state.scoreboard[id] ?? 0) + pts;
        }
        state.history.push({
          round: state.round,
          authorId: state.authorId,
          statements: state.statements,
          lieIndex: p.lieIndex,
          votes: { ...state.votes },
          points,
        });
        state.phase = 'revealed';
        break;
      }
      case 'next': {
        if (!state.active || state.phase !== 'revealed' || p.round !== state.round) break;
        if (!state.playerIds.includes(p.playerId)) break;
        if (state.round >= state.maxRounds) {
          finish(state);
          break;
        }
        const previous = state.authorId;
        state.round += 1;
        startRound(state, previous);
        break;
      }
      case 'skip': {
        if (!state.active || state.phase !== 'voting' || p.round !== state.round) break;
        // Only the author holds the secret, so only the author can give it up.
        if (p.playerId !== state.authorId || !state.statements) break;
        state.history.push({
          round: state.round,
          authorId: state.authorId,
          statements: state.statements,
          lieIndex: null,
          votes: { ...state.votes },
          points: {},
        });
        state.phase = 'revealed';
        state.skipped = true;
        break;
      }
      case 'end': {
        if (!state.active || state.ended || !state.playerIds.includes(p.playerId)) break;
        finish(state);
        break;
      }
    }
  }

  return state;
}

/** Whether every non-author player has voted this round. */
export function allVoted(state: TwoTruthsState): boolean {
  const guessers = state.playerIds.filter((id) => id !== state.authorId);
  return guessers.length > 0 && guessers.every((id) => id in state.votes);
}

/** Collect chronological game payloads from a list of raw messages. */
export function extractGamePayloads(
  messages: { attachment?: { kind: string } | null }[],
): GameMessagePayload[] {
  const out: GameMessagePayload[] = [];
  for (const m of messages) {
    const a = m.attachment;
    if (a && a.kind === 'game') {
      const parsed = parseGamePayload(a);
      if (parsed) out.push(parsed);
    }
  }
  return out;
}

/** A game event from the previous game (Truth or Dare): kept readable, never replayed. */
export function isLegacyGamePayload(value: unknown): boolean {
  return (
    !!value &&
    typeof value === 'object' &&
    (value as Record<string, unknown>).kind === 'game' &&
    (value as Record<string, unknown>).game === LEGACY_GAME_ID
  );
}

/**
 * Whether a game event should be hidden from the chat thread: only the
 * invite (`start`) is a bubble; moves are state, not conversation. Events of
 * the old game, and anything without an action, stay as they were.
 */
export function isHiddenGameEvent(value: unknown): boolean {
  if (!value || typeof value !== 'object') return false;
  const p = value as Record<string, unknown>;
  return p.kind === 'game' && (p.game === GAME_ID || p.game === BOWLING_ID) && p.action !== 'start';
}

const str = (v: unknown): v is string => typeof v === 'string' && v.length > 0;
const int = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v);

/** Parse persisted payloads without trusting their JSON shape. */
export function parseGamePayload(value: unknown): GameMessagePayload | null {
  if (!value || typeof value !== 'object') return null;
  const p = value as Record<string, unknown>;
  if (p.kind !== 'game' || p.game !== GAME_ID || typeof p.action !== 'string') return null;
  const base = { kind: 'game', game: GAME_ID } as const;

  switch (p.action) {
    case 'start':
      if (!str(p.seed) || typeof p.maxRounds !== 'number' || !Number.isFinite(p.maxRounds)) return null;
      return {
        ...base,
        action: 'start',
        seed: p.seed,
        maxRounds: p.maxRounds,
        ...(typeof p.playerId === 'string' ? { playerId: p.playerId } : {}),
        ...(Array.isArray(p.playerIds)
          ? { playerIds: p.playerIds.filter((id): id is string => typeof id === 'string') }
          : {}),
      };
    case 'join':
      return str(p.playerId) ? { ...base, action: 'join', playerId: p.playerId } : null;
    case 'statements': {
      const statements = normalizeStatements(p.statements);
      if (!str(p.playerId) || !int(p.round) || !statements) return null;
      if (typeof p.commit !== 'string' || !COMMIT_RE.test(p.commit)) return null;
      return { ...base, action: 'statements', playerId: p.playerId, round: p.round, statements, commit: p.commit };
    }
    case 'vote':
      if (!str(p.playerId) || !int(p.round) || !int(p.index)) return null;
      return { ...base, action: 'vote', playerId: p.playerId, round: p.round, index: p.index };
    case 'reveal':
      if (!str(p.playerId) || !int(p.round) || !int(p.lieIndex) || !str(p.nonce)) return null;
      return { ...base, action: 'reveal', playerId: p.playerId, round: p.round, lieIndex: p.lieIndex, nonce: p.nonce };
    case 'next':
      if (!str(p.playerId) || !int(p.round)) return null;
      return { ...base, action: 'next', playerId: p.playerId, round: p.round };
    case 'skip':
      if (!str(p.playerId) || !int(p.round)) return null;
      return { ...base, action: 'skip', playerId: p.playerId, round: p.round };
    case 'end':
      return str(p.playerId) ? { ...base, action: 'end', playerId: p.playerId } : null;
    default:
      return null;
  }
}
