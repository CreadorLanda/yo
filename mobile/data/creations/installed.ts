import { useSyncExternalStore } from 'react';

import { getCurrentUser } from '@/data/auth-store';
import { isCreationId, isRaw, readAge, readKind, readMaker, readSealed, readWords, RELEASE, type Age, type Kind, type Maker, type Sealed, type Words } from '@/data/creations/model';
import { isPermission, readHosts, type Permission } from '@/data/creations/permissions';
import type { Channel } from '@/data/creations/seal';
import { endSitting } from '@/data/creations/sitting';
import { dropChatGrant, dropCreation, listChatGrants, listCreations, saveChatGrant, saveCreation } from '@/data/db/creations';
import { oneLine } from '@/data/plain-words';

/**
 * What this person said yes to, on this phone. The server counts how many said
 * yes and never who, so this list is the only one there is.
 *
 * Read once when the app starts, and then answered from memory: whether a mod
 * may do something is asked many times a second.
 *
 * What is open from the computer of whoever makes it, or to be looked at by the
 * team (`over`), lies over the one that is installed, if there is one, and is
 * written nowhere: it lasts until it is closed, or the app is, and then the
 * other one is there as it was.
 */

/** One version of a creation, as it was sealed. */
export type Version = {
  release: string;
  build: string;
  hash: string;
  channel: Channel;
  sealed: Sealed;
  /** The text of its manifest, whose hash is in the seal. */
  manifest: string;
  /** Where its files are, and the same with no way to the network. */
  url: string;
  closed?: string;
  name: string;
  about: Words;
  age: Age;
  icon?: string;
  cover?: string;
  permissions: Permission[];
  network: string[];
  size: number;
  /** When a version for testing ends. */
  ends: number | null;
};

export type Grant = { yes: boolean; at: number };
/** How somebody chose to appear to a game or a mod. */
export type Shown = {
  name?: string;
  picture: boolean;
  /** Whether a game sees their character. Not there for who said yes before this was asked: then it is as with the picture, and they are told once. */
  look?: boolean;
};

export type Installed = Version & {
  id: string;
  kind: Kind;
  category: string;
  by: Maker;
  since: number;
  used: number;
  /** What was asked once, on installing or when it was first needed. What is asked in each chat is apart. */
  grants: Partial<Record<Permission, Grant>>;
  shown: Shown;
  /** It only lies over what is installed, for as long as its page is open. */
  over?: true;
  /** A newer version. `ready`: its files are here, and it waits for this one not to be in use, or for a yes. */
  next?: Version & { news?: Words; ready: boolean };
};

export type ChatGrant = Grant & { chatId: string; permission: Permission };

let all = new Map<string, Installed>();
let inChats = new Map<string, ChatGrant[]>();
/** What lies over them. */
let work = new Map<string, { it: Installed; inChats: readonly ChatGrant[] }>();
/** In the order they were last used. Another list each time something changes. */
let sorted: readonly Installed[] = [];
let of: string | null = null;
let loading: Promise<void> | null = null;
const listeners = new Set<() => void>();

const who = () => getCurrentUser()?.id ?? '';

function tell() {
  sorted = [...new Map([...all, ...[...work].map(([id, w]) => [id, w.it] as const)]).values()].sort((a, b) => b.used - a.used || a.name.localeCompare(b.name));
  listeners.forEach((l) => l());
}

const isText = (v: unknown): v is string => typeof v === 'string' && v !== '';

function readVersion(raw: unknown): Version | null {
  if (!isRaw(raw) || !isRaw(raw.sealed)) return null;
  const sealed = readSealed(raw.sealed);
  const age = typeof raw.age === 'number' ? readAge(`${raw.age}+`) : null;
  const name = oneLine(raw.name, 40);
  const about = readWords(raw.about, 80);
  const channel = (['public', 'beta', 'dev'] as const).find((c) => c === raw.channel);
  if (!sealed || !age || !name || !about || !channel || !isText(raw.release) || !RELEASE.test(raw.release)) return null;
  if (!isText(raw.build) || !isText(raw.hash) || !isText(raw.manifest) || !isText(raw.url)) return null;
  return {
    release: raw.release, build: raw.build, hash: raw.hash, channel, sealed, manifest: raw.manifest, url: raw.url,
    ...(isText(raw.closed) ? { closed: raw.closed } : {}),
    name, about, age,
    ...(isText(raw.icon) ? { icon: raw.icon } : {}),
    ...(isText(raw.cover) ? { cover: raw.cover } : {}),
    permissions: Array.isArray(raw.permissions) ? raw.permissions.filter(isPermission) : [],
    network: readHosts(raw.network),
    size: typeof raw.size === 'number' ? raw.size : 0,
    ends: typeof raw.ends === 'number' ? raw.ends : null,
  };
}

/** A row as this app understands it. One written by another version of the app may say more, or less. */
export function readInstalled(json: string): Installed | null {
  let raw: unknown;
  try {
    raw = JSON.parse(json);
  } catch {
    return null;
  }
  const version = readVersion(raw);
  if (!version || !isRaw(raw) || !isCreationId(raw.id)) return null;
  const kind = readKind(raw.kind);
  const by = readMaker(raw.by);
  if (!kind || !by) return null;
  const grants: Installed['grants'] = {};
  for (const [p, g] of Object.entries(isRaw(raw.grants) ? raw.grants : {})) if (isPermission(p) && isRaw(g)) grants[p] = { yes: g.yes === true, at: typeof g.at === 'number' ? g.at : 0 };
  const shown = isRaw(raw.shown) ? raw.shown : {};
  const named = oneLine(shown.name, 40);
  const next = isRaw(raw.next) ? readVersion(raw.next) : null;
  const news = isRaw(raw.next) ? readWords(raw.next.news, 500, true) : null;
  return {
    ...version, id: raw.id, kind, by,
    category: isText(raw.category) ? raw.category : 'other',
    since: typeof raw.since === 'number' ? raw.since : 0,
    used: typeof raw.used === 'number' ? raw.used : 0,
    grants,
    shown: { ...(named ? { name: named } : {}), picture: shown.picture !== false, ...(typeof shown.look === 'boolean' ? { look: shown.look } : {}) },
    ...(next ? { next: { ...next, ...(news ? { news } : {}), ready: isRaw(raw.next) && raw.next.ready === true } } : {}),
  };
}

/** For whoever is signed in. Asked again by somebody else, it begins anew. */
export function loadInstalled(): Promise<void> {
  const account = who();
  if (of === account && loading) return loading;
  of = account;
  all = new Map();
  inChats = new Map();
  work = new Map();
  tell();
  if (!account) return Promise.resolve();
  loading = Promise.all([listCreations(account), listChatGrants(account)]).then(
    ([rows, grants]) => {
      if (of !== account) return;
      // What was installed while this was read is newer than what was read.
      for (const it of rows.map(readInstalled)) if (it && !all.has(it.id)) all.set(it.id, it);
      for (const g of grants) if (isPermission(g.permission)) inChats.set(g.id, [...(inChats.get(g.id) ?? []), { chatId: g.chatId, permission: g.permission, yes: g.yes, at: g.at }]);
      tell();
    },
    // With no database what is installed lasts until the app is closed.
    () => {},
  );
  return loading;
}

export const installed = (id: string): Installed | undefined => work.get(id)?.it ?? all.get(id);
/** The one that is installed, whatever lies over it. */
export const installedUnder = (id: string): Installed | undefined => all.get(id);
export const allInstalled = (): readonly Installed[] => sorted;

export const onInstalled = (listener: () => void): (() => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};
export const useAllInstalled = (): readonly Installed[] => useSyncExternalStore(onInstalled, allInstalled, allInstalled);
export const useInstalled = (id: string): Installed | undefined => useSyncExternalStore(onInstalled, () => installed(id), () => installed(id));

export function putInstalled(it: Installed): void {
  const account = who();
  if (!account) return;
  if (it.over) {
    work.set(it.id, { it, inChats: work.get(it.id)?.inChats ?? [] });
    tell();
    return;
  }
  all.set(it.id, it);
  tell();
  void saveCreation(account, it.id, JSON.stringify(it)).catch(() => {});
}

export function changeInstalled(id: string, change: (it: Installed) => Installed): Installed | undefined {
  const it = installed(id);
  if (!it) return undefined;
  const next = change(it);
  if (next !== it) putInstalled(next);
  return next;
}

/** The one that lay over it is closed. */
export function forgetWork(id: string): void {
  if (work.delete(id)) tell();
}

/** With all it was allowed. Its files are taken away by `uninstall` (data/creations/install.ts). */
export function forgetInstalled(id: string): void {
  if (!all.delete(id)) return;
  inChats.delete(id);
  tell();
  void dropCreation(who(), id).catch(() => {});
}

export const chatGrants = (id: string): readonly ChatGrant[] => (work.get(id) ?? { inChats: inChats.get(id) }).inChats ?? NONE;
const NONE: readonly ChatGrant[] = [];
export const useChatGrants = (id: string): readonly ChatGrant[] => useSyncExternalStore(onInstalled, () => chatGrants(id), () => chatGrants(id));

/** An answer for one chat. Null takes it back to never asked. */
export function putChatGrant(id: string, chatId: string, permission: Permission, yes: boolean | null): void {
  if (!installed(id)) return;
  const others = chatGrants(id).filter((g) => g.chatId !== chatId || g.permission !== permission);
  const at = Date.now();
  const next = yes === null ? others : [...others, { chatId, permission, yes, at }];
  const mine = work.get(id);
  if (mine) {
    work.set(id, { ...mine, inChats: next });
    tell();
    return;
  }
  inChats.set(id, next);
  tell();
  void (yes === null ? dropChatGrant(who(), id, chatId, permission) : saveChatGrant(who(), { id, chatId, permission, yes, at })).catch(() => {});
}

/** Sign-out. The rows go with `wipeNotes`, and nothing that was on its way arrives. */
export function resetInstalled(): void {
  endSitting();
  of = null;
  loading = null;
  all = new Map();
  inChats = new Map();
  work = new Map();
  tell();
}
