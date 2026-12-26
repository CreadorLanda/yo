import { anyLook, isLook, writeLook } from '@/data/character/look';
import { asksFor } from '../game.ts';
import { host, keep } from '../host.ts';
import { store } from '../store.ts';
import { ui } from '../ui.ts';
import { DEVICE_IDS } from './devices.ts';
import { NET_IDS } from './net.ts';
import { MOST, NAMES, CHARACTERS } from './people.ts';
import { begin as beginBoards } from './boards.ts';
import { stage } from '../stages/index.ts';
import { GamePhone, table, together } from './game-phone.ts';
import type { Phone, Set, Start } from './phone.ts';
import { THEMES } from './themes.ts';
import { onlyWorlds, tellRound } from '../worlds.ts';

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

function firstOf(id: number): Set {
  const [theme, dark] = OWN[id - 1];
  return {
    theme,
    dark,
    device: 'small',
    turned: host.get().manifest?.orientation === 'landscape',
    lang: ui.get().lang,
    letters: 1,
    calm: false,
    net: 'good',
    slow: 1,
    character: CHARACTERS[id - 1],
  };
}

/** What was kept of a phone, with whatever is not understood left out. */
function readSet(raw: unknown, first: Set): Set {
  const s = (typeof raw === 'object' && raw !== null ? raw : {}) as Partial<Record<keyof Set, unknown>>;
  const one = <T>(value: unknown, among: readonly T[], other: T): T => (among.includes(value as T) ? (value as T) : other);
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
    character: isLook(s.character) ? s.character : first.character,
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

/** How a phone is opened by itself: with two or more, the game is one they play together. */
const startOf = (count: number): Start | null => (count > 1 && together.get().yes && asksFor('rooms') ? { room: true } : null);

/** `alone`: each one opens by itself, whatever the game is. */
export function setCount(n: number, alone = false): void {
  const { list } = phones.get();
  const count = Math.min(MOST, Math.max(0, n));
  if (count === list.length) return;
  const start = alone ? null : startOf(count);
  save();
  for (const p of list.slice(count)) {
    leaving.get(p)?.forEach((end) => end());
    leaving.delete(p);
    p.close();
  }
  const more = Array.from({ length: Math.max(0, count - list.length) }, (_, i) => {
    const id = list.length + i + 1;
    const was = kept.get(id);
    const phone = stage().phone(
      id,
      readSet(was?.set, firstOf(id)),
      typeof was?.box === 'object' && was.box ? (was.box as Record<string, unknown>) : {},
      start,
    );
    if (phone instanceof GamePhone) phone.tellsJoin = () => calls(phone);
    phone.set.hear(save);
    phone.box.hear(save);
    phone.run(host.get().round);
    for (const ear of ears) add(phone, ear);
    return phone;
  });
  phones.set({ list: [...list.slice(0, count), ...more] });
  // Somebody was playing alone, and now there is company.
  if (start && list.length === 1 && !table.has(list[0].id) && list[0].now.get().open) list[0].enter(start);
  const { picked } = ui.get();
  if (picked && picked > count) ui.set({ picked: null });
  save();
}

/** Somebody opened a table, and those who are in the game hear of it. In the chat its card is there to be seen. */
function calls(from: Phone): void {
  if (together.get().yes || table.now.get().seated.size) return;
  for (const p of phones.get().list) {
    const { open, asked } = p.now.get();
    if (p !== from && !table.has(p.id) && open && asked?.what !== 'join') p.gets({ from: from.name });
  }
}
/** Whom somebody at the table would bring: a phone that is not there, or one more. Null when everybody is. */
export const guestOf = (by: Phone, list: readonly Phone[]): number | null =>
  list.find((p) => p !== by && !table.has(p.id))?.id ?? (list.length < MOST ? list.length + 1 : null);
export function invite(by: Phone): void {
  const { list } = phones.get();
  const guest = guestOf(by, list);
  if (guest === null) return;
  if (guest > list.length) setCount(guest);
  phones.get().list[guest - 1].enter({ from: by.name, room: true });
}

/** The phones that a change is for: the one that is picked, or all of them. */
export function those(): readonly Phone[] {
  const { picked } = ui.get();
  const { list } = phones.get();
  return picked ? list.filter((p) => p.id === picked) : list;
}
export const change = (more: Partial<Set>): void => those().forEach((p) => p.set.set(more));
/** Each of them is somebody else, as if they had been to the mirror. */
export const anew = (): void => those().forEach((p) => p.set.set({ character: writeLook(anyLook()) }));
/** Turned the other way from how the first of them is, so that all of them end up the same. */
export const toggle = (name: 'dark' | 'turned' | 'calm'): void => {
  const [first] = those();
  if (first) change({ [name]: !first.set.get()[name] });
};

/**
 * The table as it was left, or as many phones as the game is good for: two are
 * enough to see that they play. `none`: whoever opened this says when phones come.
 */
export function begin(none = false): void {
  const { saved, phones: asked } = host.get();
  if (saved?.together === false) together.set({ yes: false });
  together.hear(() => keep('together', together.get().yes));
  beginBoards();
  const was = (typeof saved?.phones === 'object' && saved.phones !== null ? saved.phones : {}) as { on?: unknown; all?: Record<string, KeptPhone> };
  for (const [id, it] of Object.entries(was.all ?? {})) if (Number(id) >= 1 && Number(id) <= NAMES.length) kept.set(Number(id), it);
  const said = asked ?? (typeof was.on === 'number' ? was.on : undefined);
  if (!none) setCount(said ?? stage().first());
  let round = host.get().round;
  // This page may open before the project was built for the first time, and until then nobody knows how many play it.
  let early = !none && said === undefined && !round;
  host.hear(() => {
    const next = host.get().round;
    if (next === round) return;
    if (early && next) {
      early = false;
      if (phones.get().list.length < stage().first()) setCount(stage().first());
    }
    const goesOn = onlyWorlds(round, next);
    round = next;
    for (const p of phones.get().list) {
      if (goesOn) p.renew(next!);
      else p.run(next);
    }
    if (goesOn) void tellRound(next!);
  });
  ui.hear(balance);
  phones.hear(balance);
  balance();
}

/** Who is heard: with several phones that play the same, one is enough. */
export function balance(): void {
  const { sound, picked } = ui.get();
  for (const p of phones.get().list) p.sounds(sound === 'all' || (sound === 'one' && p.id === (picked ?? 1)));
}
