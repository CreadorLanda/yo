import { useEffect, useSyncExternalStore } from 'react';

import { ApiError, getBaseUrl } from '@/data/api/client';
import { getCreation, getCreator, getGalleryHome, listBlockedCreations, listFavorites, listGallery, setCreationBlocked, setCreatorBlocked, setFavorite, type ListQuery } from '@/data/api/creations';
import { ageDoor, type Declared } from '@/data/creations/age';
import { isRaw, readCreation, readHome, readItems, readMaker, readPage, readWords, type Creation, type Home, type Item, type Maker, type Words } from '@/data/creations/model';
import { holdAccount } from '@/data/creations/sitting';
import { keep, readKept } from '@/data/web-games/keep';

/**
 * The gallery as this phone last saw it: its first page, each creation that was
 * looked at, and what this person keeps or wants to see no more of. What is
 * here is shown at once, and asked for again behind it.
 */
const HOME = 'gallery';
const FRESH_MS = 5 * 60_000;

/** `away`: nobody answered. `none`: this server has no gallery, or not for this person. */
export type HomeState = { home: Home | null; state: 'loading' | 'ready' | 'away' | 'none' };
export type Look = { state: 'loading' | 'found' | 'away' | 'missing'; creation: Creation | null; item: Item | null };
export type MakerPage = { maker: Maker; about?: Words; site?: string; blocked: boolean; items: Item[] };

type Kept = { at: number; state: Look['state']; creation: Creation | null };

let home: HomeState = { home: null, state: 'loading' };
let homeAt = 0;
let homeAsked: Promise<void> | null = null;
const items = new Map<string, Item>();
const creations = new Map<string, Kept>();
/** What was changed here, over what the server said. */
const favorites = new Map<string, boolean>();
const blocked = new Set<string>();
const blockedMakers = new Set<string>();
const listeners = new Set<() => void>();
let revision = 0;

const tell = () => {
  revision++;
  listeners.forEach((l) => l());
};
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => void listeners.delete(l);
};

const know = (list: readonly Item[]) => {
  for (const it of list) items.set(it.id, it);
  return list;
};

/** An answer that comes once somebody else is signed in is not theirs to see, and is no answer. */
async function theirs<T>(asked: Promise<T>): Promise<T> {
  const held = holdAccount();
  const answer = await asked;
  if (held.aborted) throw new Error('somebody else by now');
  return answer;
}
/** No answer at all, or one that is about the server and not about what was asked for. */
const isAway = (e: unknown) => !(e instanceof ApiError) || e.status >= 500 || e.status === 429;

function kept(): Home | null {
  try {
    const text = readKept(HOME);
    return text ? readHome(JSON.parse(text), getBaseUrl()) : null;
  } catch {
    return null;
  }
}

export function loadHome({ now = false } = {}): Promise<void> {
  if (!home.home) {
    const last = kept();
    if (last?.sections.length) {
      home = { home: last, state: 'ready' };
      last.sections.forEach((s) => know(s.items));
      tell();
    }
  }
  if (homeAsked) return homeAsked;
  if (!now && home.state === 'ready' && Date.now() - homeAt < FRESH_MS) return Promise.resolve();
  const held = holdAccount();
  const mine = getGalleryHome()
    .then(
      (raw) => {
        if (held.aborted) return;
        const next = readHome(raw, getBaseUrl());
        next.sections.forEach((s) => know(s.items));
        home = { home: next, state: next.open || next.sections.length ? 'ready' : 'none' };
        homeAt = Date.now();
        keep(HOME, JSON.stringify(raw));
      },
      (e: unknown) => {
        if (held.aborted) return;
        // What was seen before stays on the screen: an old gallery is better than none.
        if (isAway(e)) home = home.home ? home : { home: null, state: 'away' };
        else home = { home: null, state: 'none' };
      },
    )
    .finally(() => {
      if (homeAsked !== mine) return;
      homeAsked = null;
      tell();
    });
  homeAsked = mine;
  return mine;
}

const readHomeState = () => home;
export function useGalleryHome(): HomeState {
  useEffect(() => void loadHome(), []);
  return useSyncExternalStore(subscribe, readHomeState, readHomeState);
}

/** Whether to show a door to the gallery: there is one, and this person may go in. */
export const useGalleryDoor = (): boolean => useGalleryHome().state === 'ready';

export const itemOf = (id: string): Item | null => creations.get(id)?.creation ?? items.get(id) ?? null;

export function putCreation(creation: Creation): void {
  creations.set(creation.id, { at: Date.now(), state: 'found', creation });
  tell();
}

const asking = new Map<string, Promise<Creation | null>>();

/** One creation, from the server unless it was asked for a moment ago. */
export function loadCreation(id: string, { now = false } = {}): Promise<Creation | null> {
  const had = creations.get(id);
  if (!now && had?.state === 'found' && Date.now() - had.at < FRESH_MS) return Promise.resolve(had.creation);
  const already = asking.get(id);
  if (already) return already;
  const held = holdAccount();
  const mine = getCreation(id)
    .then(
      (raw) => {
        if (held.aborted) return null;
        const creation = readCreation(raw, getBaseUrl());
        creations.set(id, { at: Date.now(), state: creation ? 'found' : 'missing', creation });
        return creation;
      },
      (e: unknown) => {
        if (held.aborted) return null;
        if (isAway(e)) creations.set(id, { at: 0, state: had?.creation ? 'found' : 'away', creation: had?.creation ?? null });
        else creations.set(id, { at: Date.now(), state: 'missing', creation: null });
        return had?.creation ?? null;
      },
    )
    .finally(() => {
      if (asking.get(id) === mine) asking.delete(id);
      tell();
    });
  asking.set(id, mine);
  return mine;
}

const looks = new Map<string, { of: Kept | undefined; item: Item | null; look: Look }>();
function lookAt(id: string): Look {
  const of = creations.get(id);
  const item = itemOf(id);
  const last = looks.get(id);
  if (last && last.of === of && last.item === item) return last.look;
  const look: Look = { state: of?.state ?? 'loading', creation: of?.creation ?? null, item };
  looks.set(id, { of, item, look });
  return look;
}

/** `wanted`: it is on the screen, or about to be. */
export function useCreation(id: string, wanted = true): Look {
  useEffect(() => {
    if (wanted) void loadCreation(id);
  }, [id, wanted]);
  return useSyncExternalStore(subscribe, () => lookAt(id), () => lookAt(id));
}

/** Throws when there was no answer. */
export async function askList(of: ListQuery): Promise<{ items: Item[]; next: string | null }> {
  const page = readPage(await theirs(listGallery(of)), getBaseUrl());
  know(page.items);
  return page;
}

export async function askFavorites(): Promise<Item[]> {
  const page = readPage(await theirs(listFavorites()), getBaseUrl());
  know(page.items);
  for (const it of page.items) if (!favorites.has(it.id)) favorites.set(it.id, true);
  tell();
  return page.items;
}

export async function askBlocked(): Promise<{ items: Item[]; makers: Maker[] }> {
  const raw = await theirs(listBlockedCreations());
  const found = { items: readItems(isRaw(raw) ? raw.items : null, getBaseUrl()), makers: isRaw(raw) && Array.isArray(raw.creators) ? raw.creators.flatMap((m) => readMaker(m) ?? []) : [] };
  found.items.forEach((it) => blocked.add(it.id));
  found.makers.forEach((m) => blockedMakers.add(m.handle));
  tell();
  return found;
}

export async function askMaker(handle: string): Promise<MakerPage | null> {
  const raw = await theirs(getCreator(handle)).catch((e: unknown) => {
    if (isAway(e)) throw e;
    return null;
  });
  const maker = isRaw(raw) ? readMaker(raw.creator) : null;
  if (!isRaw(raw) || !maker || !isRaw(raw.creator)) return null;
  const list = readItems(raw.items, getBaseUrl());
  know(list);
  const about = readWords(typeof raw.creator.about === 'string' ? { pt: raw.creator.about } : raw.creator.about, 300, true);
  const site = typeof raw.creator.site === 'string' && /^https:\/\/[^\s"'<>]{3,200}$/.test(raw.creator.site) ? raw.creator.site : undefined;
  if (raw.blocked === true) blockedMakers.add(handle);
  else blockedMakers.delete(handle);
  return { maker, ...(about ? { about } : {}), ...(site ? { site } : {}), blocked: blockedMakers.has(handle), items: list };
}

const reader = <T,>(read: () => T) => read;
/** Reads something of the store that is a plain value, and is read again when anything in it changes. */
const useOf = <T extends string | number | boolean>(read: () => T): T => useSyncExternalStore(subscribe, reader(read), reader(read));

export const isFavorite = (id: string): boolean => favorites.get(id) ?? creations.get(id)?.creation?.favorite ?? false;
export const useFavorite = (id: string): boolean => useOf(() => isFavorite(id));

/** Seen at once, and put back when the server says no. */
export async function toggleFavorite(id: string): Promise<void> {
  const was = isFavorite(id);
  favorites.set(id, !was);
  tell();
  const held = holdAccount();
  try {
    await setFavorite(id, !was);
  } catch (e) {
    if (held.aborted) return;
    // Touched again meanwhile, it is that one that counts.
    if (favorites.get(id) === !was) favorites.set(id, was);
    tell();
    throw e;
  }
}

export async function blockCreation(id: string, on: boolean): Promise<void> {
  await theirs(setCreationBlocked(id, on));
  if (on) blocked.add(id);
  else blocked.delete(id);
  tell();
}

export async function blockMaker(handle: string, on: boolean): Promise<void> {
  await theirs(setCreatorBlocked(handle, on));
  if (on) blockedMakers.add(handle);
  else blockedMakers.delete(handle);
  tell();
}

export const isMakerBlocked = (handle: string): boolean => blockedMakers.has(handle);
export const useMakerBlocked = (handle: string): boolean => useOf(() => isMakerBlocked(handle));

/** What this person sees: nothing above the age they said, or that they blocked. Until they say an age, only what is for everybody. */
export function shownTo(list: readonly Item[], age: Declared | null, now = Date.now()): Item[] {
  return list.filter((it) => ageDoor(it.age, age, now) === 'open' && !blocked.has(it.id) && !blockedMakers.has(it.by.handle));
}

/** Changes each time something is blocked, for what filters a list by it. */
export const useGalleryRevision = (): number => useOf(() => revision);

/** Sign-out. */
export function resetGallery(): void {
  home = { home: null, state: 'loading' };
  homeAt = 0;
  homeAsked = null;
  asking.clear();
  items.clear();
  creations.clear();
  looks.clear();
  favorites.clear();
  blocked.clear();
  blockedMakers.clear();
  tell();
}
