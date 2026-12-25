import type { Manifest } from '../../src/types.ts';
import { host, keep } from '../host.ts';
import { store } from '../store.ts';
import { ui } from '../ui.ts';
import { DEVICE_IDS } from './devices.ts';
import { NET_IDS } from './net.ts';
import { MOST, NAMES } from './people.ts';
import { Phone, type Set } from './phone.ts';
import { THEMES } from './themes.ts';

export const phones = store<{ list: readonly Phone[] }>({ list: [] });

/**
 * Each person has their own app, as in any group: other colours, the light side
 * or the dark one. So a game is seen in several of them without anybody asking.
 */
const OWN: readonly [theme: string, dark: boolean][] = [
  ['official-default', false],
  ['official-default', true],
  ['coral-dawn', false],
  ['ocean-glass', true],
  ['forest-cabin', false],
  ['sunset-blvd', true],
  ['paper-minimal', false],
  ['midnight-ink', true],
];

const listOf = (v: unknown): string[] => (Array.isArray(v) ? v.filter((it): it is string => typeof it === 'string') : []);
export const asksFor = (permission: string, m: Manifest | null = host.get().manifest): boolean => listOf(m?.permissions).includes(permission);
/** How many may sit in a room of this game. */
export function seatsOf(m: Manifest | null = host.get().manifest): number {
  const max = Number((m?.players as { max?: unknown } | undefined)?.max);
  return asksFor('rooms', m) ? Math.min(MOST, Math.max(1, Math.floor(max) || 1)) : 1;
}

function firstOf(id: number): Set {
  const [theme, dark] = OWN[id - 1];
  return { theme, dark, device: 'small', turned: host.get().manifest?.orientation === 'landscape', lang: ui.get().lang, letters: 1, calm: false, net: 'good', slow: 1 };
}

/** What was kept of a phone, with whatever is not understood left out. */
function readSet(raw: unknown, first: Set): Set {
  const s = (typeof raw === 'object' && raw !== null ? raw : {}) as Partial<Record<keyof Set, unknown>>;
  const one = <T,>(value: unknown, among: readonly T[], other: T): T => (among.includes(value as T) ? (value as T) : other);
  return {
    theme: one(
      s.theme,
      THEMES.map((t) => t.id),
      first.theme,
    ),
    dark: typeof s.dark === 'boolean' ? s.dark : first.dark,
    device: one(s.device, DEVICE_IDS, first.device),
    turned: typeof s.turned === 'boolean' ? s.turned : first.turned,
    lang: one(s.lang, ['pt', 'en'] as const, first.lang),
    letters: one(s.letters, [1, 1.3, 1.6], first.letters),
    calm: typeof s.calm === 'boolean' ? s.calm : first.calm,
    net: one(s.net, NET_IDS, first.net),
    slow: one(s.slow, [1, 4, 6], first.slow),
  };
}

type KeptPhone = { set?: unknown; box?: unknown };
/** How each phone was, also those that were taken off the table: they come back as they were. */
const kept = new Map<number, KeptPhone>();

function save(): void {
  const { list } = phones.get();
  for (const p of list) kept.set(p.id, { set: p.set.get(), box: p.box.get().all });
  keep('phones', { on: list.length, all: Object.fromEntries(kept) });
}

type Ear = (phone: Phone) => (() => void) | void;
const ears: Ear[] = [];
const leaving = new Map<Phone, (() => void)[]>();
/** Called for each phone that comes to the table; what it answers is called when the phone goes. */
export function each(ear: Ear): void {
  ears.push(ear);
  for (const p of phones.get().list) add(p, ear);
}
const add = (p: Phone, ear: Ear) => {
  const end = ear(p);
  if (end) leaving.set(p, [...(leaving.get(p) ?? []), end]);
};

/** Takes every phone off the table, and forgets how it was. */
export function clear(): void {
  kept.clear();
  setCount(0);
  kept.clear();
}

export function setCount(n: number): void {
  const { list } = phones.get();
  const count = Math.min(MOST, Math.max(0, n));
  if (count === list.length) return;
  save();
  for (const p of list.slice(count)) {
    leaving.get(p)?.forEach((end) => end());
    leaving.delete(p);
    p.close();
  }
  const more = Array.from({ length: Math.max(0, count - list.length) }, (_, i) => {
    const id = list.length + i + 1;
    const was = kept.get(id);
    const phone = new Phone(id, readSet(was?.set, firstOf(id)), typeof was?.box === 'object' && was.box ? (was.box as Record<string, unknown>) : {});
    phone.set.hear(save);
    phone.box.hear(save);
    phone.run(host.get().round);
    for (const ear of ears) add(phone, ear);
    return phone;
  });
  phones.set({ list: [...list.slice(0, count), ...more] });
  const { picked } = ui.get();
  if (picked && picked > count) ui.set({ picked: null });
  save();
}

/** The phones that a change is for: the one that is picked, or all of them. */
export function those(): readonly Phone[] {
  const { picked } = ui.get();
  const { list } = phones.get();
  return picked ? list.filter((p) => p.id === picked) : list;
}
export const change = (more: Partial<Set>): void => those().forEach((p) => p.set.set(more));
/** Turned the other way from how the first of them is, so that all of them end up the same. */
export const toggle = (name: 'dark' | 'turned' | 'calm'): void => {
  const [first] = those();
  if (first) change({ [name]: !first.set.get()[name] });
};

/** The table as it was left, or as many phones as the game is good for: two are enough to see that they play. */
/** `none`: whoever opened this says when phones come. */
export function begin(none = false): void {
  const { saved, manifest, phones: asked } = host.get();
  const was = (typeof saved?.phones === 'object' && saved.phones !== null ? saved.phones : {}) as { on?: unknown; all?: Record<string, KeptPhone> };
  for (const [id, it] of Object.entries(was.all ?? {})) if (Number(id) >= 1 && Number(id) <= NAMES.length) kept.set(Number(id), it);
  if (!none) setCount(asked ?? (typeof was.on === 'number' ? was.on : seatsOf(manifest) > 1 ? 2 : 1));
  let round = host.get().round;
  host.hear(() => {
    const next = host.get().round;
    if (next === round) return;
    round = next;
    for (const p of phones.get().list) p.run(next);
  });
  ui.hear(balance);
  phones.hear(balance);
  balance();
}

/** Who is heard: with several phones that play the same, one is enough. */
function balance(): void {
  const { sound, picked } = ui.get();
  for (const p of phones.get().list) p.sounds(sound === 'all' || (sound === 'one' && p.id === (picked ?? 1)));
}
