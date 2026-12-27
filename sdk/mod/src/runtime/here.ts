import type { Theme } from '../ui';
import { drawAll, useOutside } from './tree';

/** The same words in the languages of Zwo, or one text for both. */
export type Words = string | { pt: string; en: string };

export type Person = {
  /** The same for this person every time, and only in this mod. */
  id: string;
  name: string;
  isMe: boolean;
};
export type ChatNow = { id: string; kind: 'direct' | 'group'; name: string | null; members: Person[]; canSend: boolean };

export type Start = {
  mod: { id: string; release: string };
  me: Person | null;
  look: Theme;
  grants: string[];
  /** The pictures and sounds of `resources/`, and how big each picture is. */
  files: Record<string, [width: number, height: number]>;
  kept: Record<string, unknown>;
};

/** Where the mod is, and with whom. The app says it at the start, and again whenever it changes. */
export const here = {
  mod: { id: '', release: '' },
  me: null,
  look: { dark: false, colors: {}, lang: 'en', calm: false, letters: 1 },
  grants: [],
  files: {},
  kept: {},
  chat: null,
} as unknown as Start & { chat: ChatNow | null };

const ears = new Set<() => void>();
let turn = 0;
export function change(what: Partial<typeof here>): void {
  Object.assign(here, what);
  turn++;
  for (const f of ears) f();
  if (what.look) drawAll();
}
export const listen = (f: () => void): (() => void) => {
  ears.add(f);
  return () => void ears.delete(f);
};

export function useHere(): typeof here {
  useOutside(listen, () => turn);
  return here;
}

export const words = (w: Words | undefined): { pt: string; en: string } | null => (w === undefined ? null : typeof w === 'string' ? { pt: w, en: w } : { pt: String(w.pt), en: String(w.en) });
