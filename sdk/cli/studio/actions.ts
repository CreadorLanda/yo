import type { IconName } from './drawn.ts';
import { ask, host } from './host.ts';
import { DEVICE_IDS } from './phones/devices.ts';
import { NET_IDS } from './phones/net.ts';
import { anew, change, phones, setCount, those, toggle } from './phones/all.ts';
import { stage } from './stages/index.ts';
import { MOST, NAMES } from './phones/people.ts';
import { THEMES } from './phones/themes.ts';
import { redo, undo } from './stages/theme/design.ts';
import { find } from './stages/theme/find.ts';
import { inWorld, ui, type Sound, type Tab } from './ui.ts';
import type { Words } from './words/index.ts';

/** What only some kinds of thing have: a theme runs nothing, so there is nothing to reload in it. Each stage says which are its own. */
export type OnlySome = 'theme' | 'net' | 'slow' | 'sound' | 'fall' | 'ring' | 'leave' | 'watch' | 'reload';
export const can = (it: OnlySome): boolean => stage().can.includes(it);

/** Something that can be done in the Studio. The buttons, the keys and the list on Ctrl+K are all made of these. */
export type Action = {
  id: string;
  name(w: Words): string;
  icon: IconName;
  /** Alone, or with Alt while a game has the keyboard. */
  keys?: string;
  /** It is of the whole Studio, and means the same with the hands in the world. */
  both?: true;
  /** Whether there is such a thing here. When it is not said, there is. */
  here?(): boolean;
  run(): void;
};

const next = <T>(among: readonly T[], now: T): T => among[(among.indexOf(now) + 1) % among.length];
const first = () => those()[0];
export const LETTERS = [1, 1.3, 1.6] as const;
export const SLOWS = [1, 4, 6] as const;
const FALLS_FOR = 10_000;

const pick = (id: number | null) => ui.set(({ picked }) => ({ picked: picked === id ? null : id }));
export const showTab = (tab: Tab): void => ui.set({ tab, ...(inWorld() ? { aside: true } : { panel: true }) });
const hasTab = (tab: Tab) => stage().tabs.some((t) => t.id === tab);
const MOST_TABS = 6;
/** One of them, or the one that is picked: when all fall at once there is nobody left to see it. */
const last = () => those().findLast((p) => stage().ties.now.get().seated.has(p.id)) ?? those().at(-1);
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
  { id: 'palette', both: true, name: (w) => w.palette.ask, icon: 'search', keys: 'Ctrl+K', run: () => ui.set({ palette: true }) },
  {
    id: 'place',
    both: true,
    name: (w) => (inWorld() ? w.phones : w.world),
    icon: 'cube',
    keys: 'U',
    here: () => host.get().worlds.length > 0,
    run: () => ui.set(({ place }) => ({ place: place === 'world' ? 'phones' : 'world' })),
  },
  { id: 'device', both: true, name: (w) => w.onPhone, icon: 'qr', keys: 'O', run: () => ui.set(({ device }) => ({ device: !device })) },
  { id: 'send', both: true, name: (w) => w.send, icon: 'send', keys: 'E', run: () => ui.set({ sending: true }) },
  { id: 'add', name: (w) => w.addPhone, icon: 'add', keys: '+', run: () => setCount(phones.get().list.length + 1) },
  { id: 'drop', name: (w) => w.dropPhone, icon: 'remove', keys: '-', run: () => setCount(Math.max(1, phones.get().list.length - 1)) },
  { id: 'everyone', name: (w) => w.everyone, icon: 'people', keys: '0', run: () => ui.set({ picked: null }) },
  ...NAMES.map((name, i): Action => ({
    id: `pick-${i + 1}`,
    name: (w) => w.only(name),
    icon: 'person',
    keys: String(i + 1),
    run: () => i < phones.get().list.length && pick(i + 1),
  })),
  { id: 'dark', name: (w) => `${w.light} / ${w.dark}`, icon: 'moon', keys: 'D', run: () => toggle('dark') },
  {
    id: 'theme',
    name: (w) => w.theme,
    icon: 'palette',
    keys: 'T',
    here: () => can('theme'),
    run: () =>
      first() &&
      change({
        theme: next(
          THEMES,
          THEMES.find((t) => t.id === first()!.set.get().theme)!,
        ).id,
      }),
  },
  {
    id: 'size',
    name: (w) => w.size,
    icon: 'phone',
    keys: 'S',
    run: () => first() && change({ device: next(DEVICE_IDS, first()!.set.get().device) }),
  },
  { id: 'turn', name: (w) => w.turn, icon: 'turned', keys: 'R', run: () => toggle('turned') },
  {
    id: 'lang',
    name: (w) => w.lang,
    icon: 'language',
    keys: 'L',
    run: () => first() && change({ lang: first()!.set.get().lang === 'pt' ? 'en' : 'pt' }),
  },
  {
    id: 'letters',
    name: (w) => w.letters,
    icon: 'letters',
    keys: 'A',
    run: () => first() && change({ letters: next<number>(LETTERS, first()!.set.get().letters) }),
  },
  { id: 'calm', name: (w) => w.calm, icon: 'calm', keys: 'M', run: () => toggle('calm') },
  { id: 'character', name: (w) => w.character, icon: 'person', keys: 'J', here: () => !!first()?.now.get().draws, run: anew },
  {
    id: 'net',
    name: (w) => w.net,
    icon: 'network',
    keys: 'N',
    here: () => can('net'),
    run: () => first() && change({ net: next(NET_IDS, first()!.set.get().net) }),
  },
  { id: 'fall', name: (w) => w.fall, icon: 'offline', keys: 'F', here: () => can('fall'), run: fall },
  { id: 'ring', name: (w) => w.ring, icon: 'call', keys: 'C', here: () => can('ring'), run: ring },
  { id: 'leave', name: (w) => `${w.leave} / ${w.enter.toLowerCase()}`, icon: 'exit', keys: 'X', here: () => can('leave'), run: leaveOrEnter },
  { id: 'watch', name: (w) => w.watch, icon: 'eye', keys: 'W', here: () => can('watch'), run: watchOrPlay },
  { id: 'export', name: (w) => w.exportAgain, icon: 'build', keys: 'B', here: () => host.get().project.how === 'run', run: () => void ask('export') },
  { id: 'reload', name: (w) => w.reload, icon: 'refresh', keys: 'G', here: () => can('reload'), run: () => those().forEach((p) => p.again()) },
  {
    id: 'sound',
    name: (w) => w.sound[ui.get().sound],
    icon: 'loud',
    keys: 'V',
    here: () => can('sound'),
    run: () => ui.set(({ sound }) => ({ sound: next<Sound>(['one', 'all', 'none'], sound) })),
  },
  { id: 'find', name: (w) => w.design.find, icon: 'dropper', keys: 'I', here: () => hasTab('colours'), run: find },
  { id: 'undo', name: (w) => w.design.undo, icon: 'undo', keys: 'Ctrl+Z', here: () => hasTab('colours'), run: undo },
  { id: 'redo', name: (w) => w.design.redo, icon: 'redo', keys: 'Ctrl+Shift+Z', here: () => hasTab('colours'), run: redo },
  ...Array.from({ length: MOST_TABS }, (_, i): Action => {
    const it = () => stage().tabs[i];
    return {
      id: `tab-${i + 1}`,
      name: (w) => it().name(w),
      get icon() {
        return it().icon;
      },
      keys: `Shift+${i + 1}`,
      here: () => !!it(),
      run: () => showTab(it().id),
    };
  }),
  {
    id: 'panel',
    both: true,
    name: (w) => ((inWorld() ? ui.get().aside : ui.get().panel) ? w.hidePanel : w.showPanel),
    icon: 'sidebar',
    keys: 'P',
    run: () => ui.set(({ panel, aside }) => (inWorld() ? { aside: !aside } : { panel: !panel })),
  },
  {
    id: 'studio-dark',
    both: true,
    name: (w) => `${w.studio}: ${w.light.toLowerCase()} / ${w.dark.toLowerCase()}`,
    icon: 'contrast',
    keys: 'Shift+D',
    run: () => ui.set({ dark: document.documentElement.dataset.dark === 'true' ? 'light' : 'dark' }),
  },
  {
    id: 'studio-lang',
    both: true,
    name: () => 'Português / English',
    icon: 'globe',
    keys: 'Shift+L',
    run: () => ui.set(({ lang }) => ({ lang: lang === 'pt' ? 'en' : 'pt' })),
  },
];
export const MOST_PHONES = MOST;
export const actionOf = (id: string): Action => ACTIONS.find((a) => a.id === id)!;
export const isHere = (a: Action): boolean => (a.both || !inWorld()) && (a.here?.() ?? true);

/** The key of a press, in the words of `keys`. By its place on the keyboard: with Alt, a Mac writes another letter. */
function keysOf(e: { code: string; key: string; shift: boolean; ctrl: boolean }): string {
  const digit = /^(?:Digit|Numpad)(\d)$/.exec(e.code)?.[1];
  const letter = /^Key([A-Z])$/.exec(e.code)?.[1];
  const sign = e.key === '+' || e.code === 'NumpadAdd' ? '+' : e.key === '-' || e.code === 'NumpadSubtract' ? '-' : null;
  const key = sign ?? digit ?? letter ?? e.key;
  return `${e.ctrl ? 'Ctrl+' : ''}${e.shift && !sign ? 'Shift+' : ''}${key}`;
}

function press(e: { code: string; key: string; shift: boolean; ctrl: boolean }): boolean {
  if (ui.get().plays) return false;
  const keys = keysOf(e);
  const it = ACTIONS.find((a) => a.keys === keys && isHere(a));
  it?.run();
  return !!it;
}

/** Hears the keyboard, here and through the page of a game that has it. */
export function listen(): void {
  window.addEventListener('keydown', (e) => {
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
