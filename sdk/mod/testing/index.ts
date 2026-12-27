/**
 * Phones for the tests of a mod: the same engine and the same runtime as in the app,
 * with no screen. Several of them make a group, where what is shared arrives at all
 * of them in the order of a server. Works with any test runner: node, bun, vitest.
 *
 *   const { phones: [yara, kiala], settle } = await group('src/main.tsx', ['Yara', 'Kiala']);
 *   yara.command('dice');
 *   await settle();
 *   kiala.message(yara.sent[0]).text();   // "Yara rolled 5"
 */
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';

import { NOT_SHARED, startMod, type Entry, type Mod, type Person as Known, type Placed, type View } from '@/data/mods/host';
import { wordsOf, type ModNode } from '@/data/mods/nodes';
import { pictureSize } from '@/data/mods/picture-size';
import { RUNTIME } from '@/data/mods/gen/runtime';
import { testClock } from './clock';
import { inline, readEngine } from './inline';
import type { Did, Group, MakeGroup, MakePhone, Page, Phone, Sent } from './types';

export type { Did, Group, Options, Page, Phone, Sent } from './types';

const turn = () => new Promise<void>((r) => setImmediate(r));

async function build(entry: string): Promise<string> {
  let esbuild: typeof import('esbuild');
  try {
    esbuild = await import('esbuild');
  } catch {
    throw new Error('Testing a mod needs "esbuild": add it to the devDependencies of the project.');
  }
  const { outputFiles } = await esbuild.build({
    entryPoints: [entry], bundle: true, write: false, format: 'esm', platform: 'neutral', target: 'es2022', logLevel: 'silent',
    jsx: 'automatic', jsxImportSource: '@zwosocial/mod', external: ['@zwosocial/mod', '@zwosocial/mod/*'],
  });
  return outputFiles[0].text;
}

const walk = (folder: string): string[] =>
  readdirSync(folder).flatMap((name) => {
    const at = join(folder, name);
    return statSync(at).isDirectory() ? walk(at) : [at];
  });

/** The project around a file: its manifest, and the pictures and sounds it may use. */
function projectOf(entry: string): { permissions: string[]; name: string; files: Record<string, [number, number]> } {
  for (let at = dirname(entry); ; at = dirname(at)) {
    const manifest = [join(at, 'public/zwo-mod.json'), join(at, 'zwo-mod.json')].find(existsSync);
    if (manifest) {
      const said = JSON.parse(readFileSync(manifest, 'utf8')) as { permissions?: string[]; name?: string; resources?: string };
      const folder = join(dirname(manifest), said.resources ?? 'resources');
      const files: Record<string, [number, number]> = {};
      if (existsSync(folder)) for (const f of walk(folder)) files[relative(folder, f).replaceAll('\\', '/')] = pictureSize(readFileSync(f)) ?? [0, 0];
      return { permissions: said.permissions ?? [], name: said.name ?? 'Mod', files };
    }
    if (at === dirname(at)) return { permissions: ['message.send', 'chat.context', 'profile.basic', 'chat.effects', 'storage.local'], name: 'Mod', files: {} };
  }
}

const idOf = (name: string) => name.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, '-');
const COLORS = {
  primary: '#5B3DF5', onPrimary: '#FFFFFF', text: '#15151D', textSecondary: '#5E5E6E', textMuted: '#8A8A99', background: '#F6F6FA', surface: '#FFFFFF', surfaceMuted: '#EEEEF3',
  surfaceElevated: '#FFFFFF', border: '#E2E2EA', divider: '#ECECF2', success: '#1F9D61', warning: '#C98500', danger: '#D43D3D', info: '#2F7DD1',
};

export const group: MakeGroup = async (entry, people = ['Yara', 'Kiala', 'Nzinga'], options = {}): Promise<Group> => {
  const file = typeof entry === 'string' ? resolve(entry) : null;
  const [source, project] = [file ? await build(file) : (entry as { source: string }).source, projectOf(file ?? join(process.cwd(), 'main.js'))];
  const engine = readEngine();
  let seq = 0;
  // What a press changes is there for the next line of the test.
  const clock = { ...testClock(Date.now()), drawsEvery: 0 };
  const waiting: { chat: string; entry: Placed }[] = [];
  /** What each message is known by, the same on every phone, and when it was sent. */
  const posted = new Map<Sent, { id: string; at: number }>();
  const markOf = (m: Sent) => {
    let mark = posted.get(m);
    if (!mark) posted.set(m, (mark = { id: `message-${posted.size + 1}`, at: clock.now() }));
    return mark;
  };
  const arriving: Sent[] = [];
  let calls = 0;
  const known = people.map((name): Known => ({ id: idOf(name), name, isMe: false }));

  const phones = known.map((me): { mod: Mod; phone: Phone; arrive: () => boolean; hear: (m: Sent) => void } => {
    const [sent, did, logs]: [Sent[], Did[], string[]] = [[], [], []];
    const kept: Record<string, unknown> = { ...options.kept };
    let opened: number | null = null;
    // Asked for twice, it is the same one, as it is on a phone.
    const pages = new Map<unknown, { page: Page; view: View }>();
    const once = (key: unknown, open: () => View): Page => {
      let it = pages.get(key);
      if (!it) {
        const view = open();
        const page = pageOf(view, logs, (id) => known.find((p) => p.id === id)?.name);
        pages.set(key, (it = { view, page: { ...page, close: () => (page.close(), void pages.delete(key)) } }));
      }
      return it.page;
    };
    /** Whatever moves arrives at once: there is no screen to see it on the way. */
    const arrived = new Map<string, string>();
    const arrive = (): boolean => {
      let some = false;
      for (const { view } of pages.values())
        for (const n of nodesOf(view)) {
          if (n.type !== 'Animated' || n.props.onEnd !== true || n.props.loop === true) continue;
          const [key, to] = [`${view.id} ${n.id}`, JSON.stringify([n.props.to, n.props.how])];
          if (arrived.get(key) === to) continue;
          arrived.set(key, to);
          view.touch(n.id, 'onEnd');
          some = true;
        }
      return some;
    };
    const may = (p: string) => project.permissions.includes(p) && !options.denied?.includes(p);
    const seen = may('chat.context') ? known : known.filter((p) => p === me);
    const chat = { id: 'chat', kind: people.length > 2 ? ('group' as const) : ('direct' as const), name: may('chat.context') ? 'Chat' : null, members: seen.map((p) => ({ ...p, isMe: p === me })), canSend: true };
    const mod = startMod(
      { id: 'test.mod', release: '1.0.0', name: project.name, source, files: project.files, permissions: project.permissions, kept: { ...kept } },
      RUNTIME,
      { me: { ...me, name: may('profile.basic') ? me.name : '', isMe: true }, look: { dark: options.dark ?? false, colors: COLORS, lang: options.lang ?? 'en', calm: false, letters: 1 }, grants: project.permissions.filter(may), chat },
      {
        start: (script, ears) => inline(engine, script, ears, clock),
        may: async (p) => may(p),
        async send(_chat, m) {
          const it = { ...m, from: me.name };
          markOf(it);
          sent.push(it);
          arriving.push(it);
        },
        open(_kind, page) {
          opened = page;
          once(`page ${page}`, () => mod.open({ page }));
        },
        close: () => void did.push({ what: 'close' }),
        toast: (text, kind) => void did.push({ what: 'toast', text, kind }),
        confirm: async ({ title }) => (did.push({ what: 'confirm', title }), true),
        effect: ({ name }) => void did.push({ what: 'effect', name }),
        haptic: () => void did.push({ what: 'haptic' }),
        sound: (_what, f) => void did.push({ what: 'sound', file: f }),
        insert: (text) => void did.push({ what: 'insert', text }),
        keep: (key, value) => {
          if (value === null) delete kept[key];
          else kept[key] = value;
        },
        net: async ({ url, method, body }) => {
          did.push({ what: 'net', url, method });
          const got = (await options.net?.({ url, method, body })) ?? { status: 503 };
          return { status: got.status ?? 200, headers: {}, text: got.text ?? (got.json === undefined ? '' : JSON.stringify(got.json)) };
        },
        photo: async () => ({ src: 'kept:photo', width: 1200, height: 1600 }),
        record: async (seconds) => ({ src: 'kept:sound', seconds }),
        place: async () => ({ latitude: -8.8147, longitude: 13.2302, accuracy: 20 }),
        sharedAdd(c, e: Entry) {
          if (may('message.send')) return void waiting.push({ chat: c, entry: { ...e, seq: 0, at: 0, by: me.id } });
          if (!project.permissions.includes('message.send') && !logs.includes(`warn: ${NOT_SHARED}`)) logs.push(`warn: ${NOT_SHARED}`);
          mod.sharedLost(c, e.k);
        },
        sharedKeep: () => {},
        log: (level, text) => void logs.push(`${level}: ${text}`),
      },
      clock,
    );
    const which = (list: readonly { id: string }[], it: string | number, kind: string): string => {
      const got = typeof it === 'number' ? list[it]?.id : list.find((x) => x.id === it)?.id;
      if (got === undefined) throw new Error(`There is no ${kind} "${it}". There is: ${list.map((x) => x.id).join(', ') || 'none'}.`);
      return got;
    };
    /** A message of the mod, as this phone has it. */
    const seenHere = (m: Sent) => {
      const from = known.find((p) => p.name === m.from) ?? me;
      const name = may(from === me ? 'profile.basic' : 'chat.context') ? from.name : '';
      return { ...markOf(m), type: m.type ?? '', data: m.data ?? null, from: { id: from.id, name, isMe: from === me }, mine: from === me };
    };
    const phone: Phone = {
      name: me.name,
      sent, did, kept, logs,
      command(name, text = '', values = {}) {
        which(mod.offers().commands, name, 'command');
        const list = mod.offers().commands.find((c) => c.id === name)!.options;
        const read = Object.fromEntries(Object.entries(values).map(([k, v]) => [k, list.find((o) => o.name === k)?.type === 'person' ? chat.members.find((p) => p.name === v) : v]));
        mod.command(name, text, read);
      },
      button: (it = 0) => mod.button(which(mod.offers().buttons, it, 'button')),
      action: (it, m) => {
        const from = chat.members.find((p) => p.name === (m.from ?? me.name)) ?? { ...me, isMe: true };
        mod.action(which(mod.offers().actions, it, 'action'), { id: `m${++calls}`, text: m.text, from, at: clock.now(), mine: from.isMe });
      },
      page() {
        if (opened === null) throw new Error(`The mod opened nothing on the phone of ${me.name}.${logs.length ? ` It said:\n${logs.join('\n')}` : ''}`);
        const page = opened;
        return once(`page ${page}`, () => mod.open({ page }));
      },
      screen: (id) => once(`screen ${id}`, () => mod.open({ screen: which(mod.offers().screens, id, 'screen') })),
      message: (m) => once(m, () => mod.open({ message: seenHere(m) })),
      compose: (text) => mod.compose(text),
      over: () => {
        const it = mod.over();
        return it && `${it.why}${it.detail ? `: ${it.detail}` : ''}`;
      },
    };
    const hear = (m: Sent) => {
      if (m.type) mod.receive(seenHere(m));
    };
    return { mod, phone, arrive, hear };
  });

  const quiet = async () => {
    for (let i = 0; i < 12; i++) await turn();
  };
  /** Long enough for what changed to be drawn. */
  const drawn = async () => {
    await quiet();
    await clock.go(20, quiet);
  };
  const settle = async () => {
    await drawn();
    // What is said because of something that arrived is on its way too.
    for (let round = 0; round < 100; round++) {
      const moved = phones.map((p) => p.arrive()).includes(true);
      if (moved) await drawn();
      if (arriving.length) {
        for (const m of arriving.splice(0)) for (const p of phones) p.hear(m);
        await drawn();
        continue;
      }
      if (!waiting.length) {
        if (moved) continue;
        return;
      }
      const all = waiting.splice(0).map(({ entry: e }) => ({ ...e, seq: ++seq, at: clock.now() }));
      for (const { mod } of phones) mod.shared('chat', all);
      await drawn();
    }
  };
  const wait = async (ms: number) => {
    await settle();
    await clock.go(ms, quiet);
    await settle();
  };
  await settle();
  for (const { mod, phone } of phones) {
    const over = mod.over();
    if (over) throw new Error(`The mod did not start: ${over.why}.\n${over.detail || phone.logs.join('\n')}`);
  }
  return { phones: phones.map((p) => p.phone), settle, wait };
};

export const phone: MakePhone = async (entry, { people = ['Yara', 'Kiala'], ...options } = {}) => {
  const { phones, ...time } = await group(entry, people, options);
  return Object.assign(phones[0], time);
};

const nodesOf = ({ tree }: Pick<View, 'tree'>, ids: readonly number[] = tree.roots()): ModNode[] =>
  ids.flatMap((id) => {
    const node = tree.get(id);
    return node ? [node, ...nodesOf({ tree }, node.kids)] : [];
  });

function pageOf(view: View, logs: string[], nameOf: (id: string) => string | undefined): Page {
  const { tree } = view;
  const all = () => nodesOf(view);
  const says = (n: ModNode): string => (n.type === 'Text' || n.type === '#' || n.type === 'Name' ? wordsOf(tree, n.id, nameOf) : [n.props.label, n.type === 'Input' ? (n.props.placeholder ?? '') : wordsOf(tree, n.id, nameOf)].filter(Boolean).join(' '));
  const short = (ids: readonly number[]): string =>
    ids
      .map((id) => {
        const n = tree.get(id)!;
        if (n.type === '#') return JSON.stringify(n.props.text);
        const own = typeof n.props.label === 'string' ? ` "${n.props.label}"` : '';
        return n.kids.length ? `${n.type}${own}(${short(n.kids)})` : n.type + own;
      })
      .join(', ');
  const find = (what: string, label: string, fits: (n: ModNode) => boolean): ModNode => {
    const some = all().filter(fits);
    const it = some.find((n) => n.props.label === label || n.props.placeholder === label) ?? some.find((n) => says(n) === label) ?? some.find((n) => says(n).includes(label));
    if (!it) throw new Error(`There is no ${what} "${label}". What is there: ${short(tree.roots()) || 'nothing'}${logs.length ? `\nThe mod said:\n${logs.join('\n')}` : ''}`);
    return it;
  };
  const canvas = () => {
    const it = all().find((n) => n.type === 'Canvas');
    if (!it) throw new Error(`There is no Canvas. What is there: ${short(tree.roots()) || 'nothing'}`);
    return it.id;
  };
  let sized = '';
  let clock = 0;
  return {
    text() {
      const lines: string[] = [];
      const go = (ids: readonly number[]) => {
        for (const id of ids) {
          const n = tree.get(id);
          if (!n) continue;
          if (n.type === 'Text') lines.push(wordsOf(tree, id, nameOf));
          else {
            if (typeof n.props.label === 'string') lines.push(n.props.label);
            go(n.kids);
          }
        }
      };
      go(tree.roots());
      return lines.filter(Boolean).join('\n');
    },
    has: (label) => all().some((n) => n.props.label === label || n.props.placeholder === label || says(n) === label),
    press(label) {
      const it = find('button', label, (n) => n.props.onPress === true);
      if (it.props.disabled === true) throw new Error(`"${label}" is there, and cannot be pressed now.`);
      view.touch(it.id, 'onPress');
    },
    write: (label, text) => view.touch(find('input', label, (n) => n.type === 'Input').id, 'onChange', text),
    set: (label, value) => view.touch(find('control', label, (n) => n.type === 'Switch' || n.type === 'Slider' || n.type === 'Choice').id, 'onChange', value),
    async run(seconds = 1, { width, height } = { width: 360, height: 360 }) {
      const id = canvas();
      if (sized !== `${id} ${width} ${height}`) view.canvas(id, width, height);
      sized = `${id} ${width} ${height}`;
      let last = 0;
      for (const until = clock + seconds; clock < until; clock += 1 / 30) last = (await view.frame(id, clock)).byteLength / 4;
      return last;
    },
    touchCanvas: (kind, x, y) => view.touch(canvas(), 'onTouch', { kind, id: 0, x, y }),
    tree: () => short(tree.roots()),
    close: () => view.close(),
  };
}
