import type { Lang } from '../src/types.ts';
import { host, keep } from './host.ts';
import { prefersDark, wear } from './look.ts';
import { store } from './store.ts';

export const TABS = ['console', 'frames', 'room', 'kept', 'page', 'check', 'colours', 'shapes', 'controls'] as const;
export type Tab = (typeof TABS)[number];
export type Place = 'phones' | 'world';
export type Sound = 'one' | 'all' | 'none';

/** How the Studio itself is: nothing here is known to a game. */
export type Ui = {
  lang: Lang;
  dark: 'system' | 'light' | 'dark';
  tab: Tab;
  /** How wide the panel is. It is hidden without that being forgotten. */
  wide: number;
  panel: boolean;
  /** Where the hands are: at the phones, or in the world that is being made. */
  place: Place;
  /** The panel, while they are in the world: there it is seldom wanted. */
  aside: boolean;
  /** The phones can be seen. Behind the world, on a small screen, nobody plays. */
  table: boolean;
  /** Somebody fell into the world that is being made: every key is for the game. */
  plays: boolean;
  sound: Sound;
  /** The phones have the dots of the real ones, whatever this screen has. */
  sharp: boolean;
  /** The phone that is picked. What is changed is changed on it alone; without one, on all. */
  picked: number | null;
  palette: boolean;
  /** What is open over the rest: the code for a real phone, and the sheet that sends. */
  device: boolean;
  sending: boolean;
  /** Something said for a moment, at the bottom. */
  toast: string | null;
};

export const PANEL = { least: 340, usual: 448, most: 760 };
export const ui = store<Ui>({
  lang: 'pt',
  dark: 'system',
  tab: 'console',
  wide: PANEL.usual,
  panel: true,
  place: 'phones',
  aside: false,
  table: true,
  plays: false,
  sound: 'one',
  sharp: true,
  picked: null,
  palette: false,
  device: false,
  sending: false,
  toast: null,
});

const KEPT = ['lang', 'dark', 'tab', 'wide', 'panel', 'place', 'aside', 'sound', 'sharp'] as const;
export const isDark = (u: Ui = ui.get()): boolean => (u.dark === 'system' ? prefersDark().matches : u.dark === 'dark');

/** As it was left the last time this project was open. */
export function begin(): void {
  const { saved, lang } = host.get();
  const was = (typeof saved?.ui === 'object' && saved.ui !== null ? saved.ui : {}) as Partial<Ui>;
  ui.set({ lang, ...Object.fromEntries(KEPT.filter((k) => typeof was[k] === typeof ui.get()[k]).map((k) => [k, was[k]])) });
  const dress = () => wear(isDark());
  const said = () => JSON.stringify(KEPT.map((k) => ui.get()[k]));
  let last = said();
  ui.hear(() => {
    dress();
    const u = ui.get();
    const now = said();
    if (now !== last) keep('ui', Object.fromEntries(KEPT.map((k) => [k, u[k]])));
    last = now;
  });
  prefersDark().addEventListener('change', dress);
  dress();
  document.documentElement.lang = ui.get().lang;
}

/** There is a world to make here, and somebody is making it. */
export const inWorld = (): boolean => ui.get().place === 'world' && host.get().worlds.length > 0;

let going: ReturnType<typeof setTimeout> | undefined;
export function say(toast: string): void {
  ui.set({ toast });
  clearTimeout(going);
  going = setTimeout(() => ui.set({ toast: null }), 2400);
}
