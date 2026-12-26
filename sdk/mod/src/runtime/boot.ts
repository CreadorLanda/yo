/** The first thing that runs in the engine, before what a creator wrote. */
import * as chatModule from '../chat';
import * as deviceModule from '../device';
import * as gameModule from '../game';
import * as indexModule from '../index';
import * as jsxModule from '../jsx-runtime';
import * as netModule from '../net';
import * as storageModule from '../storage';
import * as uiModule from '../ui';
import { answered, app, endTurn, log, safely, say, type Level } from './app';
import { change, here, type ChatNow, type Start } from './here';
import { clone } from './clone';
import { keep, lost, placed, type Placed } from './shared';
import { putTimers, ring } from './timers';
import { touched } from './tree';
import { hide, show } from './views';

/** What each module can do. A new one of these is a new `version` of it (docs/tech/creators.md, 1.4). */
export const MODULES = {
  '@zwosocial/mod/chat': '1.0.0',
  '@zwosocial/mod/ui': '1.0.0',
  '@zwosocial/mod/game': '1.0.0',
  '@zwosocial/mod/storage': '1.0.0',
  '@zwosocial/mod/net': '1.0.0',
  '@zwosocial/mod/device': '1.0.0',
} as const;

const all = globalThis as unknown as Record<string, unknown>;
// Known from the first line of the mod, and not found by it.
change(all.__start as Start & { chat: ChatNow | null });
delete all.__start;
delete all.SharedArrayBuffer;
const levels: Level[] = ['log', 'info', 'warn', 'error'];
all.console = Object.fromEntries([...levels.map((l) => [l, (...what: unknown[]) => log(l, ...what)]), ['debug', (...what: unknown[]) => log('log', ...what)]]);
all.performance = { now: () => app.now() };
all.queueMicrotask = (f: () => void) => void Promise.resolve().then(f);
all.structuredClone = clone;
putTimers(all);

const { heard, moved, ...chat } = chatModule;
const { draw, sized, dropped, forgetColors, DO: _codes, ...game } = gameModule;
const modules: Record<keyof typeof MODULES, object> = {
  '@zwosocial/mod/chat': chat,
  '@zwosocial/mod/ui': uiModule,
  '@zwosocial/mod/game': game,
  '@zwosocial/mod/storage': storageModule,
  '@zwosocial/mod/net': netModule,
  '@zwosocial/mod/device': deviceModule,
};
for (const [name, it] of Object.entries(modules)) app.module(name, Object.freeze({ ...it }));
for (const name of ['@zwosocial/mod/jsx-runtime', '@zwosocial/mod/jsx-dev-runtime']) app.module(name, Object.freeze({ ...jsxModule }));
// Where a compiler takes `createElement` from, for what cannot be written with `jsx`: <Item {...it} key={it.id} />.
app.module('@zwosocial/mod', Object.freeze({ ...indexModule }));

type FromApp =
  | { t: 'look'; look: Start['look'] }
  | { t: 'grants'; grants: string[] }
  | { t: 'chat'; chat: ChatNow | null }
  | { t: 'open'; view: number; what: Parameters<typeof show>[1] }
  | { t: 'close'; view: number; page?: number }
  | { t: 'touch'; view: number; node: number; on: string; value: unknown }
  | { t: 'canvas'; node: number; width: number; height: number }
  | { t: 'event'; name: string; data: never }
  | { t: 'shared'; chat: string; list: Placed[]; from?: { upto: number; states: Record<string, unknown> }; anew?: boolean }
  | { t: 'shared.lost'; chat: string; k: string }
  | { t: 'reply'; id: number; value?: unknown; error?: { code: string; message: string } }
  | { t: 'rest' };

/** The first turn is of this file, and the second of the script. When it ends, the script has said what it offers and what it listens to. */
let ended = 0;
function begin(): void {
  if (++ended !== 2) return;
  if (here.chat) moved(null, here.chat);
  say({ t: 'ready' });
}

function hear(m: FromApp): void {
  switch (m.t) {
    case 'look':
      forgetColors();
      return change({ look: m.look });
    case 'grants':
      return change({ grants: m.grants });
    case 'chat': {
      const was = here.chat;
      change({ chat: m.chat });
      return moved(was, m.chat);
    }
    case 'open':
      return show(m.view, m.what);
    case 'close':
      return hide(m.view, m.page);
    case 'touch':
      return touched(m.view, m.node, m.on, m.value);
    case 'canvas':
      return m.width > 0 && m.height > 0 ? sized(m.node, m.width, m.height) : dropped(m.node);
    case 'event':
      return void safely(() => heard[m.name]?.(m.data));
    case 'shared':
      return placed(m.chat, m.list, m.from, m.anew);
    case 'shared.lost':
      return lost(m.chat, m.k);
    case 'reply':
      return answered(m.id, m.value, m.error);
    // The app is about to stop this: what is only here is handed over.
    case 'rest':
      return here.chat ? keep(here.chat.id) : undefined;
  }
}

app.ends(
  (text) => {
    const said = JSON.parse(text) as FromApp | FromApp[];
    for (const m of Array.isArray(said) ? said : [said]) hear(m);
  },
  draw,
  ring,
  () => {
    begin();
    return endTurn();
  },
);
