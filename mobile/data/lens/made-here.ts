import { useSyncExternalStore } from 'react';

import { isCreationId, isRaw, RELEASE } from '@/data/creations/model';
import { loadNotes, readNote, writeNote } from '@/data/creations/notes';
import { readDevelop, type Develop } from '@/data/lens/develop';

/**
 * The filters that were made on this phone. What is kept is where the sliders
 * were: the table of colours is made of them again whenever it is wanted.
 */
export type MadeHere = {
  id: string;
  name: string;
  develop: Develop;
  /** When it was last changed. Its table is another one from then on. */
  at: number;
  /** What it is called in the gallery, and the last version of it that went. */
  sent?: { id: string; release: string };
};

const NOTE = 'filters-made';
/** More than anybody will look through, and it has to fit in a note. */
export const MADE_MOST = 100;
export const FILTER_NAME_MOST = 24;
const HERE = /^mine\.[a-z0-9]{4,16}$/;

let all: readonly MadeHere[] = [];
let read = false;
const listeners = new Set<() => void>();
const tell = () => listeners.forEach((l) => l());

/** Whatever is not whole is left out, and the others stay. */
export function readMadeHere(raw: unknown): MadeHere[] {
  if (!Array.isArray(raw)) return [];
  return raw.slice(0, MADE_MOST).flatMap((it): MadeHere[] => {
    if (!isRaw(it) || typeof it.id !== 'string' || !HERE.test(it.id) || typeof it.name !== 'string' || typeof it.at !== 'number') return [];
    const develop = readDevelop(it.develop);
    const name = it.name.trim().slice(0, FILTER_NAME_MOST);
    if (!develop || !name) return [];
    const { sent } = it;
    const went = isRaw(sent) && isCreationId(sent.id) && typeof sent.release === 'string' && RELEASE.test(sent.release) ? { id: sent.id, release: sent.release } : null;
    return [{ id: it.id, name, develop, at: it.at, ...(went ? { sent: went } : {}) }];
  });
}

function begin(): void {
  if (read) return;
  read = true;
  void loadNotes().then(() => {
    const kept = readMadeHere(readNote(NOTE));
    // What was made before the disk answered comes first.
    all = [...all, ...kept.filter((k) => !all.some((a) => a.id === k.id))];
    if (kept.length) tell();
  });
}

function set(next: readonly MadeHere[]): void {
  all = next.slice(0, MADE_MOST);
  void writeNote(NOTE, all);
  tell();
}

export function onMadeHere(listener: () => void): () => void {
  begin();
  listeners.add(listener);
  return () => void listeners.delete(listener);
}
export const allMadeHere = (): readonly MadeHere[] => all;
export const madeHere = (id: string): MadeHere | undefined => all.find((m) => m.id === id);
export const useMadeHere = (): readonly MadeHere[] => useSyncExternalStore(onMadeHere, allMadeHere, allMadeHere);

/** Keeps it as a new one, or in the place of the one that it was. The last one that was touched is the first of the row. */
export function keepMade({ id, name, develop }: { id?: string; name: string; develop: Develop }, now = Date.now()): MadeHere {
  const was = id ? madeHere(id) : undefined;
  const it: MadeHere = { ...was, id: was?.id ?? `mine.${now.toString(36)}`, name: name.trim().slice(0, FILTER_NAME_MOST), develop, at: now };
  set([it, ...all.filter((m) => m.id !== it.id)]);
  return it;
}

export function markSent(id: string, sent: { id: string; release: string }): void {
  set(all.map((m) => (m.id === id ? { ...m, sent } : m)));
}

export const dropMade = (id: string): void => set(all.filter((m) => m.id !== id));

/** Sign-out: the notes go by themselves, and with them what they said. */
export function resetMadeHere(): void {
  all = [];
  read = false;
  tell();
}
