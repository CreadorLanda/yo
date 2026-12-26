import { useSyncExternalStore } from 'react';

import {
  findMatch,
  getTable,
  heartbeatTable,
  inviteToTable,
  joinTable,
  leaveTable,
  openTable,
  patchPlaySettings,
  isWebTable,
  playHome,
  setPlayFavorite,
  type GameId,
  type PlayHome,
  type PlaySettings,
  type PlayTable,
  type WebOfTable,
} from '@/data/api/play';
import { ApiError } from '@/data/api/client';
import { getCurrentUser } from '@/data/auth-store';
import { noticeWanted } from '@/data/notif-only';
import { refreshChatTables } from '@/data/play-chat';
import { newerTable, readGameId } from '@/data/play-model';
import { rememberPeople } from '@/data/play-people';
import { handlePlaceEvent, refreshPlaces, resetPlaces } from '@/data/play-place';

/**
 * The game table this phone is at, what is open around it, and what someone
 * wants to tell it.
 *
 * A store because the socket lives elsewhere: an invitation arrives on any
 * screen, and an update for the table on screen comes through the same
 * handler as a new message.
 */

export type PlayNotice = {
  id: number;
  kind: 'invite' | 'wanted' | 'accepted' | 'declined';
  game: GameId;
  /** The game when it runs in a page, and then `game` says nothing. */
  web?: WebOfTable;
  tableId?: string;
  /** Empty for a stranger. */
  from: string;
};

export type PlayReaction = { id: string; userId: string; reaction: string };

type State = {
  home: PlayHome | null;
  homeFailed: boolean;
  table: PlayTable | null;
  /** Server clock minus this phone's, in milliseconds. */
  skew: number;
  /** Set when the table on screen is over for this person. */
  ended: 'closed' | 'kicked' | null;
  reactions: PlayReaction[];
  notice: PlayNotice | null;
  /** The queue found someone: go there. */
  matched: string | null;
};

const EMPTY: State = {
  home: null,
  homeFailed: false,
  table: null,
  skew: 0,
  ended: null,
  reactions: [],
  notice: null,
  matched: null,
};

let state: State = EMPTY;
let noticeSeq = 0;
const listeners = new Set<() => void>();

function patch(next: Partial<State>): void {
  state = { ...state, ...next };
  listeners.forEach((l) => l());
}

function subscribe(l: () => void): () => void {
  listeners.add(l);
  return () => listeners.delete(l);
}

export const getPlay = (): State => state;
export const usePlay = (): State => useSyncExternalStore(subscribe, getPlay, getPlay);

/**
 * The table of a game that runs in a page (data/web-games/at-table.ts). It is
 * told of from there, once there is one: what carries its moves is not to be
 * loaded by whoever only looks at a list.
 */
type AlsoAt = { id: () => string | undefined; event: (type: string, payload: unknown) => boolean; catchUp: () => void };
let also: AlsoAt | null = null;
export function alsoAt(it: AlsoAt): void {
  also = it;
}

// ── the home screen ──

export async function refreshPlayHome(): Promise<void> {
  try {
    const home = await playHome();
    patch({
      home: { ...home, games: home.games.filter((g) => readGameId(g.id)), tables: home.tables.filter((card) => isWebTable(card) || readGameId(card.game)) },
      homeFailed: false,
    });
  } catch {
    // What was there stays; only an empty screen has to say it failed.
    patch({ homeFailed: true });
  }
}

/** Mark a game a favourite, which is also asking to hear about it. */
export async function toggleFavorite(game: GameId): Promise<void> {
  const before = state.home;
  if (!before) return;
  const on = !before.games.find((g) => g.id === game)?.favorite;
  const set = (value: boolean) =>
    state.home &&
    patch({ home: { ...state.home, games: state.home.games.map((g) => (g.id === game ? { ...g, favorite: value } : g)) } });
  set(on);
  try {
    await setPlayFavorite(game, on);
  } catch (e) {
    set(!on);
    throw e;
  }
}

export async function changePlaySettings(change: Partial<PlaySettings>): Promise<void> {
  const settings = await patchPlaySettings(change);
  if (state.home) patch({ home: { ...state.home, settings } });
}

// ── the table ──

function takeTable(table: PlayTable): void {
  rememberPeople(table.people);
  patch({ table: newerTable(state.table, table), skew: Date.parse(table.now) - Date.now(), ended: null });
}

export function showTable(table: PlayTable): void {
  // An invitation to this table is answered by being at it.
  const notice = state.notice?.tableId === table.id ? null : state.notice;
  patch({ table, skew: Date.parse(table.now) - Date.now(), ended: null, reactions: [], matched: null, notice });
}

/** Open a table for this friend and call them to it. Answers with the table to go to. */
export async function challenge(game: GameId, user: string): Promise<string> {
  const table = await openTable({ game, access: 'friends' });
  showTable(table);
  await inviteToTable(table.id, [user]);
  return table.id;
}

/** Sit down. 'requested' means the host was asked and has to answer. */
export async function sitDown(id: string): Promise<'seated' | 'requested'> {
  const res = await joinTable(id);
  if (!res.table) return 'requested';
  showTable(res.table);
  return 'seated';
}

export async function refreshTable(id: string): Promise<void> {
  try {
    takeTable(await getTable(id));
  } catch (e) {
    if (e instanceof ApiError && e.status === 404 && state.table?.id === id) patch({ ended: state.ended ?? 'closed' });
  }
}

/** Say this phone is still here, and catch up if an update was missed. */
export async function beatTable(id: string): Promise<void> {
  try {
    const { version } = await heartbeatTable(id);
    if (state.table?.id === id && version > state.table.version) await refreshTable(id);
  } catch (e) {
    if (e instanceof ApiError && e.status === 404 && state.table?.id === id) patch({ ended: state.ended ?? 'closed' });
  }
}

export function standUp(id: string): void {
  if (state.table?.id === id) patch({ table: null, reactions: [], ended: null });
  void leaveTable(id).catch(() => {});
}

export function dropReaction(id: string): void {
  patch({ reactions: state.reactions.filter((r) => r.id !== id) });
}

// ── looking for someone ──

/** One look at the queue. Returns the table when there is one. */
export async function lookForMatch(game: GameId): Promise<{ tableId?: string; waiting: number }> {
  const res = await findMatch(game);
  return { tableId: res.table_id ?? state.matched ?? undefined, waiting: res.waiting };
}

export function clearMatched(): void {
  if (state.matched) patch({ matched: null });
}

export function dismissPlayNotice(id?: number): void {
  if (state.notice && (id === undefined || state.notice.id === id)) patch({ notice: null });
}

/** Handles `play.*` events. Returns true when the event was one of them. */
export function handlePlayEvent(type: string | undefined, payload: unknown): boolean {
  if (!type?.startsWith('play.')) return false;
  if (also?.event(type, payload)) return true;
  // The game in the call or the live on this phone is not a table of its own.
  if (handlePlaceEvent(type, payload)) return true;
  const p = (payload ?? {}) as Record<string, unknown>;
  const tableId = typeof p.table_id === 'string' ? p.table_id : undefined;
  const notify = (kind: PlayNotice['kind']) =>
    patch({
      notice: { id: ++noticeSeq, kind, game: p.game as GameId, web: (p.web as WebOfTable | undefined) ?? undefined, tableId, from: typeof p.from === 'string' ? p.from : '' },
    });

  // Games are off, or only some of them: it waits in the activity tab.
  const wanted = () => noticeWanted(getCurrentUser()?.id, 'games', { kind: 'game', id: String(p.game ?? '') });

  switch (type) {
    case 'play.table': {
      const table = p.table as PlayTable | undefined;
      // Only the table on screen: an update can arrive just after leaving.
      if (table && state.table?.id === table.id) takeTable(table);
      return true;
    }
    case 'play.reaction': {
      const id = String(p.id ?? '');
      if (tableId !== state.table?.id || state.reactions.some((r) => r.id === id)) return true;
      patch({
        reactions: [...state.reactions, { id, userId: String(p.user_id), reaction: String(p.reaction) }].slice(-12),
      });
      return true;
    }
    case 'play.closed':
      if (tableId && tableId === state.table?.id) patch({ ended: p.reason === 'kicked' ? 'kicked' : 'closed' });
      return true;
    case 'play.matched':
      if (tableId) patch({ matched: tableId });
      return true;
    case 'play.invite':
      // Not over a game: going would lose it, and the table stays in the list.
      if (tableId !== state.table?.id && state.table?.status !== 'playing' && wanted()) notify('invite');
      void refreshChatTables();
      return true;
    case 'play.wanted':
      if (!state.table && wanted()) notify('wanted');
      return true;
    case 'play.answer':
    case 'play.web.answer':
      notify(p.accepted ? 'accepted' : 'declined');
      return true;
    // Of a game that runs in a page. They have other names so that an app from before them leaves them alone.
    case 'play.web.invite':
      if (tableId !== also?.id() && state.table?.status !== 'playing' && wanted()) notify('invite');
      void refreshChatTables();
      return true;
    case 'play.home':
      void refreshPlayHome();
      void refreshChatTables();
      return true;
  }
  return true;
}

/** The socket is back: whatever happened meanwhile. */
export function catchUpPlay(): void {
  if (state.table) void refreshTable(state.table.id);
  also?.catchUp();
  refreshPlaces();
}

/** Playing at a table of one's own, which sitting anywhere else would lose. */
export const playingElsewhere = (): boolean => state.table?.status === 'playing' || !!also?.id();

/** Forget everything, on sign-out. */
export function resetPlay(): void {
  resetPlaces();
  patch(EMPTY);
}
