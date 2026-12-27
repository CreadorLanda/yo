import type { Icon } from '../ui';
import { log, say, tell } from './app';
import { words, type Words } from './here';
import { closeView, openView, type Node } from './tree';

/**
 * What the app can open of a mod. A page or a sheet that the script asks for is kept
 * here under a number until the app, which decides, opens a view for it.
 */
type Open = { screen: string } | { page: number } | { message: unknown };

let n = 0;
const pages = new Map<number, () => Node>();
function open(kind: 'screen' | 'sheet', render: () => Node, options: { title?: string }): void {
  if (typeof render !== 'function') throw new TypeError(`Give a function that returns what to draw: open${kind === 'sheet' ? 'Sheet' : 'Screen'}(() => <View>…</View>).`);
  pages.set(++n, render);
  tell('open', kind, n, { title: options.title ? String(options.title) : undefined });
}

const own = new Map<string, () => Node>();
export const screens = {
  open: (render: () => Node, options: { title?: string }) => open('screen', render, options),
  add(id: string, { title, icon, render }: { title: Words; icon?: Icon; render: () => Node }) {
    own.set(id, render);
    say({ t: 'has', what: 'screen', id, info: { title: words(title), icon } });
  },
};
export const sheets = { open: (render: () => Node, options: { title?: string }) => open('sheet', render, options) };

let drawMessage: (data: unknown) => Node = () => null;
export const onMessage = (f: typeof drawMessage): void => void (drawMessage = f);

/** The app has room for something and wants it drawn there. */
export function show(view: number, what: Open): void {
  if ('screen' in what) {
    const render = own.get(what.screen);
    if (render) openView(view, component(render));
    else log('warn', `There is no screen "${what.screen}".`);
  } else if ('page' in what) {
    const render = pages.get(what.page);
    if (render) openView(view, component(render));
  } else openView(view, drawMessage(what.message));
}

/** As a component, so that hooks work in what is given to `openScreen`. */
const component = (render: () => Node): Node => jsx(render as never, null);

export function hide(view: number, page?: number): void {
  closeView(view);
  if (page !== undefined) pages.delete(page);
}

import { jsx } from './tree';
