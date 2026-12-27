/** A phone with one mod in it, for the tests: the real engine, the real host, and doors that remember. */
import { transformSync } from 'esbuild';

import type { Engine, EngineEars, EngineScript } from '@/data/mods/engine/engine';
import { RUNTIME } from '@/data/mods/gen/runtime';
import { startMod, type Doors, type Entry, type HostClock, type Look, type Mod, type Person, type Placed, type View } from '@/data/mods/host';
import type { ModNode } from '@/data/mods/nodes';
import { testClock } from '../testing/clock';
import { inline as inlineWith, readEngine } from '../testing/inline';

const ENGINE = readEngine();

export const inline = (script: EngineScript, ears: EngineEars, clock: HostClock = testClock(1_000_000)): Engine => inlineWith(ENGINE, script, ears, clock);

export const compile = (source: string): string =>
  transformSync(source, { loader: 'tsx', jsx: 'automatic', jsxImportSource: '@zwosocial/mod', format: 'esm', target: 'es2022' }).code;

export const LOOK: Look = { dark: false, colors: { primary: '#5B3DF5', text: '#15151D', surface: '#FFFFFF' }, lang: 'pt', calm: false, letters: 1 };
export const YARA: Person = { id: 'yara', name: 'Yara', isMe: false };
export const KIALA: Person = { id: 'kiala', name: 'Kiala', isMe: false };
export const NZINGA: Person = { id: 'nzinga', name: 'Nzinga', isMe: false };

const ALL = ['profile.basic', 'storage.local', 'network', 'chat.context', 'message.send', 'message.selected', 'message.compose', 'chat.effects', 'app.screens', 'media.camera', 'media.mic', 'location'];

export type Did = { what: string; with: unknown[] };
export type Phone = {
  mod: Mod;
  did: Did[];
  logs: string[];
  /** What was done under a name. */
  of: (what: string) => unknown[][];
  /** Opens what the mod asked to be opened last. */
  page: () => View;
  settle: () => Promise<void>;
  /** Time goes by. */
  wait: (ms: number) => Promise<void>;
};

export function phone(source: string, { me = YARA, people = [YARA, KIALA], grants = ['*'], kept = {}, files = {}, doors = {}, look = LOOK, open = true }: {
  me?: Person; people?: Person[]; grants?: string[]; kept?: Record<string, unknown>; files?: Record<string, [number, number]>; doors?: Partial<Doors>; look?: Look; open?: boolean;
} = {}): Phone {
  const did: Did[] = [];
  const logs: string[] = [];
  const clock = testClock(1_000_000);
  const note = (what: string) => (...all: unknown[]) => void did.push({ what, with: all });
  const may = (p: string) => grants.includes('*') || grants.includes(p);
  const mod = startMod(
    { id: 'ao.exemplo.teste', release: '1.0.0', name: 'Teste', source: compile(source), files, permissions: grants.includes('*') ? ALL : grants, kept },
    RUNTIME,
    {
      me: { ...me, isMe: true },
      look,
      grants: grants.includes('*') ? ['storage.local', 'chat.effects', 'message.send', 'chat.context'] : grants,
      chat: open ? { id: 'chat1', kind: 'group', name: 'Kota', members: people.map((p) => ({ ...p, isMe: p.id === me.id })), canSend: true } : null,
    },
    {
      start: (script, ears) => inline(script, ears, clock),
      may: async (p) => may(p),
      send: async (...a) => note('send')(...a),
      open: note('open'), close: note('close'), toast: note('toast'), confirm: async (q) => (note('confirm')(q), true),
      effect: note('effect'), haptic: note('haptic'), sound: note('sound'), insert: note('insert'), keep: note('keep'),
      net: async (r) => (note('net')(r), { status: 200, headers: { 'content-type': 'application/json' }, text: '{"ok":true}' }),
      photo: async () => ({ src: 'kept:a1', width: 10, height: 20 }), record: async (s) => ({ src: 'kept:b2', seconds: s }), place: async () => ({ latitude: -8.8, longitude: 13.2, accuracy: 20 }),
      sharedAdd: note('sharedAdd'), sharedKeep: note('sharedKeep'),
      log: (level, text) => void logs.push(`${level}: ${text}`),
      ...doors,
    },
    clock,
  );
  const quiet = async () => {
    for (let i = 0; i < 12; i++) await new Promise((r) => setImmediate(r));
  };
  const of = (what: string) => did.filter((d) => d.what === what).map((d) => d.with);
  return {
    mod, did, logs, of,
    page: () => mod.open({ page: of('open').at(-1)![1] as number }),
    // Long enough for everything to have been drawn.
    settle: async () => {
      await quiet();
      await clock.go(20, quiet);
    },
    wait: (ms) => clock.go(ms, quiet),
  };
}

/** A tree in short: `View(Text "Olá", Button)`. */
export function drawn(view: View, ids = view.tree.roots()): string {
  return ids
    .map((id) => {
      const node = view.tree.get(id)!;
      if (node.type === '#') return JSON.stringify(node.props.text);
      const own = typeof node.props.label === 'string' ? ` "${node.props.label}"` : '';
      return node.kids.length ? `${node.type}(${drawn(view, node.kids)})` : node.type + own;
    })
    .join(', ');
}
export function find(view: View, want: (node: ModNode) => boolean, ids = view.tree.roots()): ModNode | undefined {
  for (const id of ids) {
    const node = view.tree.get(id)!;
    const got = want(node) ? node : find(view, want, node.kids);
    if (got) return got;
  }
  return undefined;
}
export const press = (view: View, label: string): void => {
  const node = find(view, (n) => n.type === 'Button' && n.props.label === label);
  if (!node) throw new Error(`There is no button "${label}" in ${drawn(view)}`);
  view.touch(node.id, 'onPress');
};

/** A group whose phones all have the same mod. The server puts their actions in order, and they come back after a while. */
export function group(source: string, people: Person[] = [YARA, KIALA, NZINGA]) {
  let seq = 0;
  const log: Placed[] = [];
  const waiting: Placed[] = [];
  const phones = people.map((me) =>
    phone(source, {
      me, people,
      doors: { sharedAdd: (_chat, e: Entry) => void waiting.push({ ...e, seq: 0, at: 5000 + waiting.length, by: me.id }) },
    }),
  );
  return {
    phones,
    log,
    /** The server takes what is waiting, in an order of its own, and tells everybody. */
    async deliver(order: (all: Placed[]) => Placed[] = (all) => all) {
      for (const p of phones) await p.settle();
      const all = order(waiting.splice(0)).map((e) => ({ ...e, seq: ++seq }));
      log.push(...all);
      for (const p of phones) {
        p.mod.shared('chat1', all);
        await p.settle();
      }
    },
  };
}
