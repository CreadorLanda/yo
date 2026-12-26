import { useSyncExternalStore } from 'react';

import { getCreationKeys, getOffList } from '@/data/api/creations';
import { isRaw } from '@/data/creations/model';
import { loadNotes, OFF_NOTE, readNote, writeNote } from '@/data/creations/notes';
import { laterOffList, openOffList, trusted, type Keys, type OffList } from '@/data/creations/seal';

/**
 * What was switched off everywhere (docs/tech/creators.md, section 3), as this
 * phone knows it. The list is the same for everybody: what is installed here is
 * looked up in it here, and nobody is told.
 */
const EVERY_MS = 6 * 3_600_000;
/** With no network, or a server that says something else, it is asked for again after this long. */
const AGAIN_MS = 10 * 60_000;

let list: OffList | null = null;
let asked = 0;
let keys: Promise<Keys> | null = null;
const listeners = new Set<() => void>();

/** The keys that sign what creators make. Those of a development build may come from its server. */
export function creationKeys(): Promise<Keys> {
  keys ??= (async () => {
    const built = trusted({ built: process.env.EXPO_PUBLIC_CREATION_KEYS, development: false });
    if (built.size || !__DEV__) return built;
    const told = await getCreationKeys().catch(() => null);
    const found = trusted({ built: undefined, told: isRaw(told) ? told.keys : null, development: true });
    // A server that was not up yet is asked again.
    if (!found.size) keys = null;
    return found;
  })();
  return keys;
}

type Signed = { list: string; signature: string; key: string };

function readList(raw: unknown): Signed | null {
  if (!isRaw(raw) || typeof raw.list !== 'string' || typeof raw.signature !== 'string' || typeof raw.key !== 'string') return null;
  return { list: raw.list, signature: raw.signature, key: raw.key };
}

function take(next: OffList | null): boolean {
  const later = laterOffList(list, next);
  if (later === list) return false;
  list = later;
  listeners.forEach((l) => l());
  return true;
}

/** The last one there was, checked again: a phone is not a place where a list could not have been changed. */
export async function restoreOffList(): Promise<void> {
  await loadNotes();
  const kept = readList(readNote(OFF_NOTE));
  if (kept) take(openOffList(kept, await creationKeys()));
}

/** Asks for the newest, when it is time to. */
export async function refreshOffList({ now = false } = {}): Promise<void> {
  if (!now && Date.now() - asked < EVERY_MS) return;
  asked = Date.now();
  try {
    if (!(await learn(await getOffList()))) throw new Error('not a list we signed');
  } catch {
    asked = Date.now() - EVERY_MS + AGAIN_MS;
  }
}

/** Takes a list if one of our keys signed it, and says whether it did. */
async function learn(raw: unknown): Promise<boolean> {
  const signed = readList(raw);
  const next = signed ? openOffList(signed, await creationKeys()) : null;
  if (next && take(next)) writeNote(OFF_NOTE, signed);
  return next !== null;
}

/** Not every phone at the same moment. */
const SPREAD_MS = 60_000;

/** Something was switched off while the app is open. The socket brings the list, or only says that there is a new one. */
export function handleCreationsEvent(type: unknown, payload: unknown): boolean {
  if (type !== 'creations.revoked') return false;
  if (readList(payload)) void learn(payload).catch(() => {});
  else setTimeout(() => void refreshOffList({ now: true }), Math.random() * SPREAD_MS);
  return true;
}

export const offList = (): OffList | null => list;

export const onOffList = (listener: () => void): (() => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};

export const useOffList = (): OffList | null => useSyncExternalStore(onOffList, offList, offList);
