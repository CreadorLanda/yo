import type { IconName } from './drawn.ts';
import { DEVICE_IDS } from './phones/devices.ts';
import { NET_IDS } from './phones/net.ts';
import { change, phones, setCount, those, toggle } from './phones/all.ts';
import { table } from './phones/phone.ts';
import { MOST, NAMES } from './phones/people.ts';
import { THEMES } from './phones/themes.ts';
import { TABS, ui, type Sound } from './ui.ts';
import type { Words } from './words/index.ts';

/** Something that can be done in the Studio. The buttons, the keys and the list on Ctrl+K are all made of these. */
export type Action = {
  id: string;
  name(w: Words): string;
  icon: IconName;
  /** Alone, or with Alt while a game has the keyboard. */
  keys?: string;
  run(): void;
};

const next = <T,>(among: readonly T[], now: T): T => among[(among.indexOf(now) + 1) % among.length];
const first = () => those()[0];
export const LETTERS = [1, 1.3, 1.6] as const;
export const SLOWS = [1, 4, 6] as const;
const FALLS_FOR = 10_000;

const pick = (id: number | null) => ui.set(({ picked }) => ({ picked: picked === id ? null : id }));
export const showTab = (tab: (typeof TABS)[number]): void => ui.set({ tab, panel: true });
/** One of them, or the one that is picked: when all fall at once there is nobody left to see it. */
const last = () => those().findLast((p) => table.has(p.id)) ?? those().at(-1);
export const fall = (): void => last()?.fall(FALLS_FOR);
/** A call to all of them at once would be a strange one: it rings on the one that is picked, or on the first. */
export const ring = (): void => {
  const p = first();
  if (p?.now.get().call) p.hangUp();
  else p?.ring();
};
export const leaveOrEnter = (): void => {
  const open = first()?.now.get().open;
  for (const p of those()) {
    if (open) p.leave();
    else p.enter();
  }
};
export const watchOrPlay = (): void => {
  const p = last();
  p?.watch(!p.now.get().watches);
};

export const ACTIONS: readonly Action[] = [
  { id: 'palette', name: (w) => w.palette.ask, icon: 'search', keys: 'Ctrl+K', run: () => ui.set({ palette: true }) },
  { id: 'device', name: (w) => w.onPhone, icon: 'qr', keys: 'O', run: () => ui.set(({ device }) => ({ device: !device })) },
  { id: 'send', name: (w) => w.send, icon: 'send', keys: 'E', run: () => ui.set({ sending: true }) },
  { id: 'add', name: (w) => w.addPhone, icon: 'add', keys: '+', run: () => setCount(phones.get().list.length + 1) },
  { id: 'drop', name: (w) => w.dropPhone, icon: 'remove', keys: '-', run: () => setCount(Math.max(1, phones.get().list.length - 1)) },
  { id: 'everyone', name: (w) => w.everyone, icon: 'people', keys: '0', run: () => ui.set({ picked: null }) },
  ...NAMES.map((name, i): Action => ({ id: `pick-${i + 1}`, name: (w) => w.only(name), icon: 'person', keys: String(i + 1), run: () => i < phones.get().list.length && pick(i + 1) })),
  { id: 'dark', name: (w) => `${w.light} / ${w.dark}`, icon: 'moon', keys: 'D', run: () => toggle('dark') },
  { id: 'theme', name: (w) => w.theme, icon: 'palette', keys: 'T', run: () => first() && change({ theme: next(THEMES, THEMES.find((t) => t.id === first()!.set.get().theme)!).id }) },
  { id: 'size', name: (w) => w.size, icon: 'phone', keys: 'S', run: () => first() && change({ device: next(DEVICE_IDS, first()!.set.get().device) }) },
  { id: 'turn', name: (w) => w.turn, icon: 'turned', keys: 'R', run: () => toggle('turned') },
  { id: 'lang', name: (w) => w.lang, icon: 'language', keys: 'L', run: () => first() && change({ lang: first()!.set.get().lang === 'pt' ? 'en' : 'pt' }) },
  { id: 'letters', name: (w) => w.letters, icon: 'letters', keys: 'A', run: () => first() && change({ letters: next<number>(LETTERS, first()!.set.get().letters) }) },
  { id: 'calm', name: (w) => w.calm, icon: 'calm', keys: 'M', run: () => toggle('calm') },
  { id: 'net', name: (w) => w.net, icon: 'network', keys: 'N', run: () => first() && change({ net: next(NET_IDS, first()!.set.get().net) }) },
  { id: 'fall', name: (w) => w.fall, icon: 'offline', keys: 'F', run: fall },
  { id: 'ring', name: (w) => w.ring, icon: 'call', keys: 'C', run: ring },
  { id: 'leave', name: (w) => `${w.leave} / ${w.enter.toLowerCase()}`, icon: 'exit', keys: 'X', run: leaveOrEnter },
  { id: 'watch', name: (w) => w.watch, icon: 'eye', keys: 'W', run: watchOrPlay },
  { id: 'reload', name: (w) => w.reload, icon: 'refresh', keys: 'G', run: () => those().forEach((p) => p.again()) },
  { id: 'sound', name: (w) => w.sound[ui.get().sound], icon: 'loud', keys: 'V', run: () => ui.set(({ sound }) => ({ sound: next<Sound>(['one', 'all', 'none'], sound) })) },
  ...TABS.map((tab, i): Action => ({ id: `tab-${tab}`, name: (w) => w.tabs[tab], icon: ({ console: 'console', frames: 'speed', room: 'people', kept: 'kept', page: 'image', check: 'shield' } as const)[tab], keys: `Shift+${i + 1}`, run: () => showTab(tab) })),
  { id: 'panel', name: (w) => (ui.get().panel ? w.hidePanel : w.showPanel), icon: 'sidebar', keys: 'P', run: () => ui.set(({ panel }) => ({ panel: !panel })) },
  { id: 'studio-dark', name: (w) => `${w.studio}: ${w.light.toLowerCase()} / ${w.dark.toLowerCase()}`, icon: 'contrast', keys: 'Shift+D', run: () => ui.set({ dark: document.documentElement.dataset.dark === 'true' ? 'light' : 'dark' }) },
  { id: 'studio-lang', name: () => 'Português / English', icon: 'globe', keys: 'Shift+L', run: () => ui.set(({ lang }) => ({ lang: lang === 'pt' ? 'en' : 'pt' })) },
];
export const MOST_PHONES = MOST;
export const actionOf = (id: string): Action => ACTIONS.find((a) => a.id === id)!;

/** The key of a press, in the words of `keys`. By its place on the keyboard: with Alt, a Mac writes another letter. */
function keysOf(e: { code: string; key: string; shift: boolean; ctrl: boolean }): string {
  const digit = /^(?:Digit|Numpad)(\d)$/.exec(e.code)?.[1];
  const letter = /^Key([A-Z])$/.exec(e.code)?.[1];
  const sign = e.key === '+' || e.code === 'NumpadAdd' ? '+' : e.key === '-' || e.code === 'NumpadSubtract' ? '-' : null;
  const key = sign ?? digit ?? letter ?? e.key;
  return `${e.ctrl ? 'Ctrl+' : ''}${e.shift && !sign ? 'Shift+' : ''}${key}`;
}

function press(e: { code: string; key: string; shift: boolean; ctrl: boolean }): boolean {
  const keys = keysOf(e);
  const it = ACTIONS.find((a) => a.keys === keys);
  it?.run();
  return !!it;
}

/** Hears the keyboard, here and through the page of a game that has it. */
export function listen(): void {
  addEventListener('keydown', (e) => {
    const writing = (e.target as HTMLElement).closest?.('input:not([type=checkbox]), textarea, [contenteditable=true]');
    if (writing && !(e.ctrlKey || e.metaKey)) return;
    if (ui.get().palette || ui.get().sending) return;
    if (e.key === 'Escape') return void ui.set({ picked: null });
    if (press({ code: e.code, key: e.key, shift: e.shiftKey, ctrl: e.ctrlKey || e.metaKey })) e.preventDefault();
  });
  addEventListener('zwo:key', (e) => {
    const { code, key, shift, ctrl } = (e as CustomEvent<{ studio: string; code: string; key: string; shift: boolean; ctrl: boolean }>).detail;
    if (typeof code !== 'string' || typeof key !== 'string') return;
    // The keyboard comes back here, so that the next key needs no Alt.
    (document.activeElement as HTMLElement | null)?.blur?.();
    focus();
    if (code !== 'Escape') press({ code, key, shift: !!shift, ctrl: !!ctrl });
  });
}
