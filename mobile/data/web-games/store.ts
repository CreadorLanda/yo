import { useEffect, useSyncExternalStore } from 'react';

import { api, ApiError, getBaseUrl } from '@/data/api/client';
import { getCurrentUser } from '@/data/auth-store';
import { putInBox } from '@/data/web-games/bridge';
import { keep, readKept, wipeKept } from '@/data/web-games/keep';
import { readWebGames, type WebGame, type WebPlay } from '@/data/web-games/model';
import { nameWebGames } from '@/data/web-games/names';

/**
 * The games that run in a closed page (#753), as this phone knows them: the
 * list, which stays so that they open without a network, and the box of small
 * things each one keeps, for each account.
 */
const LIST = 'list';
/** A list this old is asked for again, the next time somebody looks. */
const FRESH_MS = 10 * 60_000;

let games: WebGame[] | null = null;
let asked: Promise<void> | null = null;
let askedAt = 0;
const listeners = new Set<() => void>();

function parsed(text: string | null): unknown {
  try {
    return text ? JSON.parse(text) : null;
  } catch {
    return null;
  }
}

function list(answer: unknown): void {
  games = readWebGames(answer, getBaseUrl());
  nameWebGames(games);
}

/** Every game there is, or null while nothing is known: no answer yet, and none kept from before. */
export function webGames(): WebGame[] | null {
  if (!games) {
    const kept = parsed(readKept(LIST));
    if (kept) list(kept);
  }
  return games;
}

export const webGame = (id: string): WebGame | undefined => webGames()?.find((g) => g.id === id);

/** `now`: what is known here is wrong, so its age does not matter. */
export function loadWebGames({ now = false } = {}): Promise<void> {
  if (!now && asked && Date.now() - askedAt < FRESH_MS) return asked;
  askedAt = Date.now();
  const mine = api.get<unknown>('/api/webgames').then(
    (answer) => {
      const text = JSON.stringify(answer);
      if (text === readKept(LIST) && games) return;
      keep(LIST, text);
      list(answer);
      listeners.forEach((l) => l());
    },
    (err) => {
      // A server older than this has none, and will not have in the next minutes.
      if (err instanceof ApiError && err.status === 404) {
        games ??= [];
        listeners.forEach((l) => l());
      } else if (asked === mine) asked = null;
    },
  );
  asked = mine;
  return mine;
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

export function useWebGames(): WebGame[] | null {
  useEffect(() => void loadWebGames(), []);
  return useSyncExternalStore(subscribe, webGames, webGames);
}

/** Sign-out. */
export function resetWebGames(): void {
  games = null;
  nameWebGames([]);
  asked = null;
  opened = null;
  wipeKept();
  listeners.forEach((l) => l());
}

export type Box = {
  all: () => Record<string, unknown>;
  put: (key: string, value: unknown) => void;
  /** Writes it down, if there is anything new. */
  save: () => void;
};

/** What a game keeps on this phone, for whoever is signed in when it opens. */
export function openBox(id: string): Box {
  const who = getCurrentUser()?.id?.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 64);
  const name = `box-${who}-${id}`;
  const was = who ? parsed(readKept(name)) : null;
  let box = (typeof was === 'object' && was !== null && !Array.isArray(was) ? was : {}) as Record<string, unknown>;
  let changed = false;
  return {
    all: () => box,
    put: (key, value) => {
      const next = putInBox(box, key, value);
      if (!next) return;
      box = next;
      changed = true;
    },
    save: () => {
      if (!changed || !who) return;
      changed = false;
      keep(name, JSON.stringify(box));
    },
  };
}

/** What a game was opened with: a play from a message, and who sent it. Too much for an address. */
export type Opened = { play?: WebPlay; from?: string };
let opened: { id: string; what?: Opened } | null = null;

export function openWith(id: string, what?: Opened): void {
  opened = { id, what };
}

export const openedWith = (id: string): Opened | undefined => (opened?.id === id ? opened.what : undefined);
