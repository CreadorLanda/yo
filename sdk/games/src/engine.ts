// For engines that bring a page of their own, like Godot and Unity. The game is written in another language, and talks
// to this in text: what it asks, and what it hears. What it takes to open is here too: a screen in the colours of whoever
// plays while it loads, and plain words when their phone cannot run it.
import { standIn } from './alone';
import { json, manifest } from './hint';
import type { Op } from './ops';
import type { Can, Room } from './types';
import { createZwo } from './zwo';

type Godot = { getMissingFeatures(for_: object): string[]; new (config: object): { startGame(): Promise<void> } };
type Unity = (canvas: HTMLCanvasElement, config: object, onProgress: (done: number) => void) => Promise<{ Quit(): void }>;
type Page = Window & { zwoEngine?: object; Engine?: Godot; createUnityInstance?: Unity };
/** What went wrong while it opened. */
type Trouble = 'old' | 'draw' | 'load' | 'broke';

const page = window as Page;
const make = <K extends keyof HTMLElementTagNameMap>(tag: K, more: Partial<HTMLElementTagNameMap[K]> = {}, ...inside: Node[]) => {
  const it = Object.assign(document.createElement(tag), more);
  it.append(...inside);
  return it;
};

// ---- what the game hears

let hears: ((text: string) => void) | undefined;
const early: string[] = [];
const tell = (m: object) => (hears ? hears(json(m)) : early.push(json(m)));

/** The room is kept by the game, in its own language: here it only passes by. */
let table: { post(ops: Op[]): void; leave(): void } | undefined;
const zwo = createZwo(
  () => Promise.resolve({ standIn }),
  (here, post, go) => {
    let over = false;
    table = {
      post,
      leave() {
        over = true;
        go();
      },
    };
    tell({ room: [['here', here]] });
    return {
      room: {} as Room,
      over: () => over,
      hear(events) {
        over ||= events.some(([kind]) => kind === 'end');
        tell({ room: events });
      },
    };
  },
);
const look = () => {
  const { inApp, theme, insets, lang, calm, letters, paused, start } = zwo;
  return { inApp, theme, insets, lang, calm, letters, paused, start };
};
for (const event of ['pause', 'resume', 'theme', 'insets', 'look'] as const) zwo.on(event, () => tell({ say: event, look: look() }));

const asks: { [what: string]: (given: never) => Promise<unknown> } = {
  player: (how) => zwo.player(how ?? undefined),
  join: async () => !!(await zwo.rooms.join()),
  submit: (result) => zwo.leaderboard.submit(result),
  top: (which) => zwo.leaderboard.top(which),
  invite: () => zwo.invite(),
  share: (card) => zwo.share(card),
};

// ---- the screen while it loads

const PT = {
  ios: 'Este jogo precisa do iOS 16.4 ou mais recente.',
  android: 'Para abrir este jogo, atualize o Android System WebView na Play Store.',
  old: 'Este jogo precisa de um browser mais recente.',
  draw: 'Este telemóvel não consegue desenhar este jogo.',
  load: 'O jogo não chegou todo. Verifique a sua ligação e tente outra vez.',
  broke: 'O jogo não conseguiu abrir.',
  again: 'Tentar outra vez',
};
const EN: typeof PT = {
  ios: 'This game needs iOS 16.4 or newer.',
  android: 'To open this game, update Android System WebView in the Play Store.',
  old: 'This game needs a newer browser.',
  draw: 'This phone cannot draw this game.',
  load: 'The game did not arrive whole. Check your connection and try again.',
  broke: 'The game could not open.',
  again: 'Try again',
};
const CSS = `.zwo-opens{position:fixed;top:0;right:0;bottom:0;left:0;display:flex;flex-direction:column;align-items:center;justify-content:center;
padding:24px;color:var(--zwo-ink);background:var(--zwo-ground);font:600 calc(17px*var(--zwo-letters,1))/1.4 system-ui,sans-serif;text-align:center;transition:opacity .25s}
.zwo-opens img{width:96px;height:96px;border-radius:24px}.zwo-opens p{max-width:300px;margin:24px 0}
.zwo-opens i{width:132px;height:6px;margin-top:28px;border-radius:3px;overflow:hidden;background:var(--zwo-card)}
.zwo-opens b{display:block;width:0;height:100%;border-radius:3px;background:var(--zwo-main);transition:width .2s}
.zwo-opens button{min-height:48px;padding:0 24px;border:0;border-radius:24px;color:var(--zwo-on-main);background:var(--zwo-main);font:inherit}`;
const bar = make('b');
const screen = make('div', { className: 'zwo-opens' }, make('style', { textContent: CSS }), make('i', {}, bar));
let open = true;
/** The game itself has more to load, and says when it is done. */
let busy = false;

/** Of what it takes to open, from 0 to 1. The last part is for the game to say, when it has drawn. */
const loaded = (done: number) => {
  if (!open) return;
  bar.style.width = `${done * 100}%`;
  zwo.progress(Math.min(0.99, done));
};
const painted = () => {
  if (!open) return;
  open = false;
  zwo.progress(1);
  zwo.painted();
  screen.style.opacity = '0';
  setTimeout(() => screen.remove(), zwo.calm ? 0 : 250);
};
const fail = (trouble: Trouble, error?: unknown) => {
  if (!open) return;
  const words = zwo.pt ? PT : EN;
  const phone = /iPhone|iPad/.test(navigator.userAgent) ? 'ios' : /Android/.test(navigator.userAgent) ? 'android' : trouble;
  screen.append(make('p', { textContent: words[trouble === 'old' ? phone : trouble] }));
  if (trouble === 'load' || trouble === 'broke')
    screen.append(make('button', { textContent: words.again, onclick: () => location.reload() }));
  bar.parentElement!.remove();
  open = false;
  // The app takes its cover away, so that this can be read, and whoever made the game hears of it.
  zwo.progress(1);
  zwo.painted();
  if (error)
    setTimeout(() => {
      throw error;
    });
};

// ---- opening it

/** The smallest program with an instruction that works on many numbers at once, which engines are full of. */
const SIMD = [0, 97, 115, 109, 1, 0, 0, 0, 1, 5, 1, 96, 0, 1, 123, 3, 2, 1, 0, 10, 10, 1, 8, 0, 65, 0, 253, 15, 253, 98, 11];
/** Being known is not enough: in a closed page, a web view from before 2022 runs no WebAssembly at all. */
const runs = (program: number[]) =>
  WebAssembly.instantiate(new Uint8Array(program)).then(
    () => true,
    () => false,
  );

const canvas = () => document.querySelector('canvas')!;
const engines: { [name: string]: (given: never) => Promise<unknown> } = {
  async godot({ config, threads }: { config: object; threads: boolean }) {
    const Engine = page.Engine!;
    if (!(await runs(SIMD))) return fail('old');
    if (Engine.getMissingFeatures({ threads }).length) return fail('draw');
    /** A line that says what broke, and the ones after it that say where. */
    let lines: string[] = [];
    const godot = new Engine({
      ...config,
      canvas: canvas(),
      locale: zwo.lang,
      onProgress: (now: number, all: number) => all && loaded((now / all) * 0.9),
      onExit: () => zwo.exit(),
      onPrintError(...words: unknown[]) {
        console.error(...words);
        const line = words.join(' ');
        if (!/^\s+at:|^\s+\[|^GDScript backtrace/.test(line)) {
          if (!/ERROR/.test(line)) return;
          lines = [];
          setTimeout(tellError, 0, lines);
        }
        lines.push(line);
      },
    });
    await godot.startGame();
  },
  async unity({ config }: { config: object }) {
    if (!(await runs(SIMD.slice(0, 8)))) return fail('old');
    if (!document.createElement('canvas').getContext('webgl2')) return fail('draw');
    await page.createUnityInstance!(canvas(), config, (done) => loaded(done * 0.9));
  },
};
/** What the engine says that broke gets to whoever made the game as any other error does. */
const tellError = (lines: string[]) => {
  const error = new Error(lines[0].replace(/^(USER |SCRIPT )?ERROR: /, ''));
  error.stack = lines.join('\n');
  dispatchEvent(new ErrorEvent('error', { message: error.message, error }));
};

async function start() {
  const block = document.querySelector<HTMLScriptElement>('script[data-engine]');
  if (!block) return;
  document.body.append(screen);
  // Until it says that it has drawn, it is loading.
  zwo.progress(0);
  await zwo.ready();
  void manifest().then((it) => it?.icon && open && screen.prepend(make('img', { src: it.icon, alt: '' })));
  // An engine that fails to start says so to nobody in particular.
  page.addEventListener('unhandledrejection', ({ reason }) =>
    fail(/fetch|load|network/i.test(String(reason)) ? 'load' : 'broke'),
  );
  try {
    await engines[block.dataset.engine!](JSON.parse(block.textContent!) as never);
    // A game that forgets to say it is shown all the same.
    setTimeout(() => busy || painted(), 4000);
  } catch (error) {
    fail(/fetch|load|network/i.test(String(error)) ? 'load' : 'broke', error);
  }
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => void start());
else void start();

/** What the plugins of Godot and Unity call. Everything goes and comes as text. */
page.zwoEngine = {
  /** Who plays, and how they like things. */
  look: () => json(look()),
  /** All that is kept. */
  kept: () => json(Object.fromEntries(zwo.storage.keys().map((key) => [key, zwo.storage.get(key)]))),
  /** From here on `{ id, value }`, `{ say, look }` and `{ room }` go to this function. */
  hear(to: (text: string) => void) {
    // Not while it is asking, for there are engines that would trip over it.
    setTimeout(() => {
      hears = to;
      early.splice(0).forEach(to);
    });
  },
  ask(id: number, what: string, given: string) {
    void asks[what](JSON.parse(given || 'null') as never).then((value) => tell({ id, value: value ?? null }));
  },
  can: (what: Can) => zwo.can(what),
  keep: (key: string, value: string) => zwo.storage.set(key, JSON.parse(value)),
  drop: (key: string) => zwo.storage.remove(key),
  room: (ops: string) => table?.post(JSON.parse(ops) as Op[]),
  leave: () => table?.leave(),
  haptic: (kind: 'light' | 'firm' | 'win') => zwo.haptic(kind),
  progress(done: number) {
    busy = done < 1;
    if (busy) loaded(0.9 + done * 0.1);
    else painted();
  },
  painted,
  exit: () => zwo.exit(),
};
