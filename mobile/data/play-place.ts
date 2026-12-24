import { useEffect, useSyncExternalStore } from 'react';
import { AppState } from 'react-native';

import {
  closeTable,
  getTable,
  heartbeatTable,
  joinTable,
  leaveTable,
  openAtPlace,
  placeGame,
  type GameId,
  type PlayTable,
  type PlaceKind,
} from '@/data/api/play';
import { ApiError } from '@/data/api/client';
import { getCurrentUser } from '@/data/auth-store';
import { newerTable, turnLeft } from '@/data/play-model';
import { rememberPeople } from '@/data/play-people';

/**
 * The game inside the call or the live this phone is in.
 *
 * It is the call's or the live's, not a table of its own: whoever is there
 * sees it appear, sits down if they may, and otherwise watches. The seat lasts
 * as long as the call does, whatever screen is on top, so it is kept here and
 * not in the screen that draws it.
 */

export type PlaceReaction = { id: string; userId: string; reaction: string };

export type PlaceGame = {
  kind: PlaceKind;
  /** The chat of a call, the live itself. */
  id: string;
  /** May choose, start and close the game. */
  canRun: boolean;
  /** May take a seat. In a live, only people on stage. */
  canSit: boolean;
  table: PlayTable | null;
  /** Got up to watch: not seated again until they ask. */
  standing: boolean;
  /** Server clock minus this phone's, in milliseconds. */
  skew: number;
  reactions: PlaceReaction[];
  /** The last game that closed here. A late update must not bring it back. */
  gone?: string;
};

/** Places at a table, players and those waiting their turn. */
export const PLACE_SEATS = 6;

export function emptyPlace(kind: PlaceKind, id: string): PlaceGame {
  return { kind, id, canRun: false, canSit: false, table: null, standing: false, skew: 0, reactions: [] };
}

export const seatedAt = (p: PlaceGame | null, me: string | undefined): boolean =>
  !!me && !!p?.table?.people.some((x) => x.user_id === me);

/** Take a newer picture of the table, or drop an older one. */
export function withTable(p: PlaceGame, table: PlayTable | null, closed?: string): PlaceGame {
  if (!table) {
    // Closing one game says nothing about the next one.
    if (closed && p.table && p.table.id !== closed) return p;
    return { ...p, table: null, standing: false, reactions: [], gone: closed ?? p.table?.id ?? p.gone };
  }
  if (table.id === p.gone) return p;
  const same = p.table?.id === table.id;
  const next = newerTable(p.table, table);
  if (next !== table) return p;
  return {
    ...p,
    table,
    standing: same && p.standing,
    reactions: same ? p.reactions : [],
    skew: Date.parse(table.now) - Date.now(),
  };
}

/** Apply a `play.*` event. The same object back means it was not about here. */
export function reducePlace(p: PlaceGame, type: string, payload: unknown): PlaceGame {
  const e = (payload ?? {}) as Record<string, unknown>;
  switch (type) {
    case 'play.place': {
      if (e.kind !== p.kind || e.place_id !== p.id) return p;
      return withTable(p, (e.table as PlayTable | null) ?? null, String(e.table_id ?? ''));
    }
    case 'play.table': {
      const table = e.table as PlayTable | undefined;
      return table && p.table?.id === table.id ? withTable(p, table) : p;
    }
    case 'play.reaction': {
      const id = String(e.id ?? '');
      if (!p.table || e.table_id !== p.table.id || p.reactions.some((r) => r.id === id)) return p;
      return {
        ...p,
        reactions: [...p.reactions, { id, userId: String(e.user_id), reaction: String(e.reaction) }].slice(-12),
      };
    }
  }
  return p;
}

/** Should this phone take a seat by itself now. */
export function shouldSit(p: PlaceGame, me: string | undefined): boolean {
  return !!p.table && p.canSit && !p.standing && !seatedAt(p, me) && p.table.people.length < PLACE_SEATS;
}

// ── the places this phone is in ─────────────────────────────────────────────

type Held = { game: PlaceGame; joining: boolean; retryAt: number; busy: () => boolean };

const places = new Map<string, Held>();
const listeners = new Set<() => void>();
const keyOf = (kind: PlaceKind, id: string) => `${kind}:${id}`;
const me = () => getCurrentUser()?.id;

function set(h: Held, next: PlaceGame): void {
  if (h.game === next) return;
  if (next.table) rememberPeople(next.table.people);
  h.game = next;
  listeners.forEach((l) => l());
  void settle(h);
}

/** Sit down when there is a game to sit at. */
async function settle(h: Held): Promise<void> {
  const table = h.game.table;
  if (!table || h.joining || Date.now() < h.retryAt || h.busy() || !shouldSit(h.game, me())) return;
  h.joining = true;
  try {
    const res = await joinTable(table.id);
    h.joining = false;
    if (res.table) set(h, withTable(h.game, res.table));
  } catch {
    // Full, closed, or off the stage in the meantime. Watching still works.
    h.joining = false;
    h.retryAt = Date.now() + 4000;
  }
}

async function load(h: Held): Promise<void> {
  try {
    const p = await placeGame(h.game.kind, h.game.id);
    const next = p.table ? withTable(h.game, p.table) : h.game.table ? withTable(h.game, null) : h.game;
    set(h, { ...next, canRun: p.can_run, canSit: p.can_sit });
  } catch (e) {
    // The call is not answered yet, or it is over: nothing to show.
    if (e instanceof ApiError && e.status === 404 && h.game.table) set(h, withTable(h.game, null));
  }
}

async function beat(h: Held): Promise<void> {
  const table = h.game.table;
  if (!table) return;
  if (seatedAt(h.game, me())) {
    try {
      const { version } = await heartbeatTable(table.id);
      if (h.game.table?.id === table.id && version > h.game.table.version) await load(h);
    } catch (e) {
      if (e instanceof ApiError && e.status === 404) await load(h);
    }
    return;
  }
  void settle(h);
  // Only watching: nothing to report, but a turn that ended long ago without
  // news means an update was lost.
  const left = turnLeft(table.match, Date.now() - 4000, h.game.skew);
  if (left?.ms === 0) await load(h);
}

/**
 * Follow the game of a call or a live until the returned function is called,
 * which also gives the seat back. `busy` is true while this person plays at a
 * table of their own, which sitting down here would lose.
 */
export function holdPlace(kind: PlaceKind, id: string, busy: () => boolean): () => void {
  const key = keyOf(kind, id);
  const h: Held = { game: emptyPlace(kind, id), joining: false, retryAt: 0, busy };
  places.set(key, h);
  listeners.forEach((l) => l());
  void load(h);
  const timer = setInterval(() => void beat(h), 12000);
  const app = AppState.addEventListener('change', (s) => {
    if (s === 'active') void load(h);
  });
  return () => {
    clearInterval(timer);
    app.remove();
    if (places.get(key) !== h) return;
    places.delete(key);
    listeners.forEach((l) => l());
    if (h.game.table && seatedAt(h.game, me())) void leaveTable(h.game.table.id).catch(() => {});
  };
}

export function usePlaceKeeper(kind: PlaceKind, id: string | undefined, on: boolean, busy: () => boolean): void {
  useEffect(() => {
    if (!on || !id) return;
    return holdPlace(kind, id, busy);
  }, [kind, id, on, busy]);
}

export const getPlace = (kind: PlaceKind, id: string): PlaceGame | null => places.get(keyOf(kind, id))?.game ?? null;

export function usePlace(kind: PlaceKind, id: string): PlaceGame | null {
  const read = () => getPlace(kind, id);
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    read,
    read,
  );
}

/**
 * What someone may do here changed: called to the stage, or off it. The screen
 * can know before the server has written it down, so an answer that does not
 * match is asked for again.
 */
export async function refreshPlace(kind: PlaceKind, id: string, onStage: boolean): Promise<void> {
  const h = places.get(keyOf(kind, id));
  for (const wait of [0, 700, 2000]) {
    if (wait) await new Promise((r) => setTimeout(r, wait));
    if (!h || places.get(keyOf(kind, id)) !== h) return;
    await load(h);
    if (h.game.canSit === onStage) return;
  }
}

/** After the socket was down, whatever was missed. */
export function refreshPlaces(): void {
  for (const h of places.values()) void load(h);
}

/** Returns true when the event was about a game in one of these places. */
export function handlePlaceEvent(type: string, payload: unknown): boolean {
  let mine = type === 'play.place';
  for (const h of places.values()) {
    const next = reducePlace(h.game, type, payload);
    if (next === h.game) continue;
    set(h, next);
    mine = true;
  }
  return mine;
}

export function dropPlaceReaction(id: string): void {
  for (const h of places.values()) {
    if (h.game.reactions.some((r) => r.id === id)) {
      set(h, { ...h.game, reactions: h.game.reactions.filter((r) => r.id !== id) });
    }
  }
}

// ── what someone does ───────────────────────────────────────────────────────

export async function startPlace(kind: PlaceKind, id: string, game: GameId): Promise<void> {
  const h = places.get(keyOf(kind, id));
  const p = await openAtPlace(kind, id, game);
  if (h) set(h, { ...withTable(h.game, p.table), canRun: p.can_run, canSit: p.can_sit });
}

/** End the game for everyone, and go back to only talking. */
export async function closePlace(p: PlaceGame): Promise<void> {
  if (!p.table) return;
  await closeTable(p.table.id);
  const h = places.get(keyOf(p.kind, p.id));
  if (h) set(h, withTable(h.game, null, p.table.id));
}

/** Give the seat to someone else and keep watching. */
export async function standAtPlace(p: PlaceGame): Promise<void> {
  const h = places.get(keyOf(p.kind, p.id));
  if (!p.table || !h) return;
  set(h, { ...h.game, standing: true });
  await leaveTable(p.table.id);
  await load(h);
}

export async function sitAtPlace(p: PlaceGame): Promise<void> {
  const h = places.get(keyOf(p.kind, p.id));
  if (!p.table || !h) return;
  const res = await joinTable(p.table.id);
  set(h, { ...(res.table ? withTable(h.game, res.table) : h.game), standing: false });
}

/** Read the table again, after a move the server refused. */
export async function rereadPlace(p: PlaceGame): Promise<void> {
  const h = places.get(keyOf(p.kind, p.id));
  if (!p.table || !h) return;
  try {
    set(h, withTable(h.game, await getTable(p.table.id)));
  } catch {
    await load(h);
  }
}

/** Forget everything, on sign-out. */
export function resetPlaces(): void {
  places.clear();
  listeners.forEach((l) => l());
}
