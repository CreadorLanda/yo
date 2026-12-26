import { NO_OFFERS, NOT_SHARED, Refused, startMod, type ChatNow, type Effect, type Look as ModLook, type Mod, type Offers, type Permission, type View } from '@/data/mods/host';
import { RUNTIME } from '@/data/mods/gen/runtime';
import { wordsOf } from '@/data/mods/nodes';
import { PERMISSIONS } from '@/data/creations/permissions';
import { start } from './engine';
import type { Allowed, FromPhone, Look, Message, Place, Script, ToPhone } from './line';
import { speak } from './shims/i18n';
import { themeOf } from './shims/theme';

/**
 * What is on this phone, and the mod in it. Everything that leaves the phone goes to
 * the Studio, and everything that comes to it comes from there.
 */
export type Surface = { key: number; kind: 'screen' | 'sheet'; page?: number; screen?: string; title?: string };
export type Question =
  | { what: 'permission'; permission: Permission; answer: (yes: boolean) => void }
  | { what: 'confirm'; title: string; text?: string; yes?: string; no?: string; danger: boolean; answer: (yes: boolean) => void };
export type State = {
  script: Script | null;
  look: Look;
  place: Place;
  messages: Message[];
  offers: Offers;
  mod: Mod | null;
  /** Goes up with each script, so that what is drawn begins again. */
  round: number;
  over: { why: string; detail: string } | null;
  surfaces: Surface[];
  questions: Question[];
  toast: { key: number; words: string; kind: 'info' | 'success' | 'error' } | null;
  effect: { key: number; it: Exclude<Effect, { name: 'sound' }> } | null;
  /** What was put where the person writes. */
  draft: string;
};

let state: State = {
  script: null, look: { theme: '', dark: false, lang: 'en', letters: 1, calm: false }, place: { chat: { id: 'chat', kind: 'direct', name: '' }, me: '', people: [] },
  messages: [], offers: NO_OFFERS, mod: null, round: 0, over: null, surfaces: [], questions: [], toast: null, effect: null, draft: '',
};
const ears = new Set<() => void>();
export const read = (): State => state;
export const listen = (f: () => void): (() => void) => {
  ears.add(f);
  return () => void ears.delete(f);
};
export function put(next: Partial<State>): void {
  state = { ...state, ...next };
  ears.forEach((f) => f());
}

export const tell = (m: FromPhone): void => parent.postMessage(m, '*');

let allowed: Allowed = {};
let n = 0;
const waiting = new Map<number, { done: (v: never) => void; fail: (e: Error) => void }>();
const sounds = new Map<string, HTMLAudioElement>();
/** How the page that is open was opened: a new script goes back to it the same way. */
let last: (() => void) | null = null;
let kept: Record<string, unknown> = {};
let sharedLog: Extract<ToPhone, { do: 'shared' }>['list'] = [];

const modLook = (look: Look): ModLook => ({ dark: look.dark, colors: themeOf(look).colors as unknown as Record<string, string>, lang: look.lang, calm: look.calm, letters: look.letters });
const me = () => state.place.people.find((p) => p.id === state.place.me);
/** Told, and never asked: they are in the manifest, and that is all there is to it. */
const given = (p: string) => state.script?.permissions.includes(p) === true && PERMISSIONS[p as Permission]?.when !== undefined;
const may = (p: Permission): boolean | null => (!given(p) ? false : PERMISSIONS[p].when === 'told' || PERMISSIONS[p].when === 'touch' ? true : (allowed[p] ?? null));

function ask(permission: Permission): Promise<boolean> {
  const known = may(permission);
  if (known !== null) return Promise.resolve(known);
  return new Promise((done) => {
    const answer = (yes: boolean) => {
      put({ questions: state.questions.filter((q) => q !== question) });
      if (PERMISSIONS[permission].when !== 'each') {
        allowed = { ...allowed, [permission]: yes };
        tell({ say: 'allowed', permission, yes });
        state.mod?.chat(chatNow());
      }
      done(yes);
    };
    const question: Question = { what: 'permission', permission, answer };
    put({ questions: [...state.questions, question] });
  });
}

function chatNow(): ChatNow {
  const { chat, people } = state.place;
  const knows = may('chat.context') === true;
  const own = me();
  const named = may('profile.basic') !== false;
  return {
    id: chat.id, kind: chat.kind, name: knows ? chat.name : null, canSend: true,
    members: (knows ? people : people.filter((p) => p === own)).map((p) => ({ id: p.id, name: p === own && !named ? '' : p.name, isMe: p === own })),
  };
}

const later = <T,>(send: (id: number) => void): Promise<T> =>
  new Promise((done, fail) => {
    const id = ++n;
    waiting.set(id, { done: done as (v: never) => void, fail });
    send(id);
  });

function run(script: Script): void {
  state.mod?.stop();
  let toldNotShared = false;
  const began = performance.now();
  const own = me();
  put({ script, mod: null, round: state.round + 1, over: null, surfaces: [], questions: [], effect: null, offers: NO_OFFERS });
  const mod = startMod(
    { id: script.id, release: script.release, name: script.name, source: script.source, files: script.files, permissions: script.permissions, kept },
    RUNTIME,
    {
      me: own ? { id: own.id, name: may('profile.basic') !== false ? own.name : '', isMe: true } : null,
      look: modLook(state.look),
      grants: script.permissions.filter((p) => may(p as Permission) !== false),
      chat: chatNow(),
    },
    {
      start,
      may: ask,
      async send(_chat, m) {
        const message: Message = { id: `m${Date.now().toString(36)}${++n}`, from: state.place.me, text: m.text, at: Date.now(), ...(m.type ? { type: m.type, data: m.data ?? null } : {}) };
        hear(message);
        tell({ say: 'send', message });
      },
      open: (kind, page, title) => put({ surfaces: [...state.surfaces, { key: ++n, kind, page, title }] }),
      close: () => put({ surfaces: state.surfaces.slice(0, -1) }),
      toast(words, kind) {
        const key = ++n;
        put({ toast: { key, words, kind } });
        setTimeout(() => state.toast?.key === key && put({ toast: null }), 2800);
      },
      confirm: (q) =>
        new Promise((done) => {
          const question: Question = {
            what: 'confirm', ...q,
            answer: (yes) => {
              put({ questions: state.questions.filter((x) => x !== question) });
              done(yes);
            },
          };
          put({ questions: [...state.questions, question] });
        }),
      effect(it) {
        if (it.name === 'sound') play('play', it.file, { volume: it.volume, rate: 1, loop: false });
        else put({ effect: { key: ++n, it } });
      },
      haptic: () => {},
      sound: play,
      insert: (words) => put({ draft: state.draft + words }),
      keep(key, value) {
        if (value === null) {
          const { [key]: _gone, ...rest } = kept;
          kept = rest;
        } else kept = { ...kept, [key]: value };
        tell({ say: 'keep', key, value });
      },
      net: (request) => later((id) => tell({ say: 'net', id, request })),
      // A picture made here: a computer has a camera, but what a mod does with one photo does not need it.
      photo: async () => ({ src: 'kept:studio', width: 900, height: 1200 }),
      record: async (seconds) => ({ src: 'kept:studio', seconds }),
      place: async () => ({ latitude: -8.8147, longitude: 13.2302, accuracy: 24 }),
      sharedAdd(_chat, entry) {
        if (!given('message.send') && !toldNotShared) {
          toldNotShared = true;
          tell({ say: 'log', level: 'warn', text: NOT_SHARED });
        }
        void ask('message.send').then((yes) => (yes ? tell({ say: 'shared', entry }) : mod.sharedLost(state.place.chat.id, entry.k)));
      },
      sharedKeep: () => {},
      log: (level, text) => tell({ say: 'log', level, text }),
    },
  );
  put({ mod });
  let up = false;
  mod.listen(() => {
    if (state.mod !== mod) return;
    const over = mod.over();
    if (over && over.why !== 'stopped') {
      put({ over, surfaces: [] });
      tell({ say: 'over', why: over.why, detail: over.detail });
      return;
    }
    put({ offers: mod.offers() });
    tell({ say: 'offers', offers: mod.offers() });
    if (up) return;
    up = true;
    tell({ say: 'up', ms: Math.round(performance.now() - began) });
  });
  mod.shared(state.place.chat.id, sharedLog);
}

function play(what: 'play' | 'stop', file: string, { volume, rate, loop }: { volume: number; rate: number; loop: boolean }): void {
  const uri = address(file);
  if (!uri) return;
  let it = sounds.get(uri);
  if (what === 'stop') return void it?.pause();
  if (!it) sounds.set(uri, (it = new Audio(uri)));
  Object.assign(it, { volume, playbackRate: rate, loop, currentTime: 0 });
  // A browser plays nothing before the page was touched.
  void it.play().catch(() => {});
}

export const address = (file: string): string | undefined =>
  file === 'kept:studio' ? new URL('sample.jpg', location.href).href : state.script && Object.hasOwn(state.script.files, file) ? state.script.at + file : undefined;

/** Somebody as the mod may know them, as on a phone (data/mods/crew.ts). */
export const known = (p: { name: string } | undefined, id: string, isMe: boolean) => ({ id, name: may(isMe ? 'profile.basic' : 'chat.context') === true ? (p?.name ?? '') : '', isMe });

/** A message in the chat, from here or from another phone. */
function hear(message: Message): void {
  if (state.messages.some((m) => m.id === message.id)) return;
  put({ messages: [...state.messages, message].slice(-200) });
  const { mod, offers } = state;
  const from = state.place.people.find((p) => p.id === message.from);
  const mine = message.from === state.place.me;
  if (message.type) mod?.receive({ id: message.id, type: message.type, data: message.data ?? null, from: known(from, message.from, mine), mine, at: message.at });
  else {
    const said = ` ${folded(message.text)} `;
    const hit = offers.words.find((w) => w.words.some((x) => said.includes(` ${folded(x)} `)));
    if (hit && hit.effect.name !== 'sound' && may('chat.effects') !== false) put({ effect: { key: ++n, it: hit.effect } });
  }
}
const folded = (words: string) => words.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^\p{L}\p{N}\p{Extended_Pictographic}]+/gu, ' ').trim();

// What a finger does.

const doing = (what: () => void) => {
  last = what;
  what();
};
export const pressButton = (id: string): void => doing(() => state.mod?.button(id));
export const runCommand = (name: string, words: string, options: Record<string, unknown> = {}): void => doing(() => state.mod?.command(name, words, options));
export const openScreen = (screen: string, title: string): void => doing(() => put({ surfaces: [...state.surfaces, { key: ++n, kind: 'screen', screen, title }] }));
export const runAction = (id: string, m: Message): void =>
  doing(() => {
    const from = state.place.people.find((p) => p.id === m.from);
    state.mod?.action(id, { id: m.id, text: m.text, from: known(from, m.from, m.from === state.place.me), at: m.at, mine: m.from === state.place.me });
  });
export const closeSurface = (key: number): void => {
  put({ surfaces: state.surfaces.filter((s) => s.key !== key) });
  if (!state.surfaces.length) last = null;
};
/** What each message of the mod draws now. */
export const inMessages = new Map<string, View>();
/** Everything in it that can be pressed, from the top. */
function pressable(view: View): number[] {
  const all = (ids: readonly number[]): number[] => ids.flatMap((id) => [id, ...all(view.tree.get(id)?.kids ?? [])]);
  return all(view.tree.roots()).filter((id) => view.tree.get(id)?.props.onPress === true);
}
/**
 * Something inside a message was pressed, and a page may come of it. After a new script
 * the same thing is pressed: the one with the same words or, when they changed, the one in its place.
 */
export function pressedIn(message: string, view: View, node: number): void {
  const [words, place] = [wordsOf(view.tree, node), pressable(view).indexOf(node)];
  last = () => {
    let tries = 0;
    const look = () => {
      const now = inMessages.get(message);
      const some = now ? pressable(now) : [];
      const same = now && (some.find((id) => wordsOf(now.tree, id) === words) ?? some[place]);
      if (now && same !== undefined) now.touch(same, 'onPress');
      else if (tries++ < 20) setTimeout(look, 50);
    };
    look();
  };
}

export async function say(words: string): Promise<void> {
  const text = words.trim();
  if (!text) return;
  const command = /^\/([a-z0-9_-]{1,32})(?:\s+([\s\S]*))?$/i.exec(text);
  if (command && state.offers.commands.some((c) => c.id === command[1].toLowerCase())) return runCommand(command[1].toLowerCase(), command[2] ?? '');
  const changed = state.offers.transforms && (await ask('message.compose')) && state.mod ? (await state.mod.compose(text)) || text : text;
  const message: Message = { id: `m${Date.now().toString(36)}${++n}`, from: state.place.me, text: changed, at: Date.now() };
  hear(message);
  tell({ say: 'send', message });
}

/** Every view that is on the screen, for the number of pieces that the Studio shows. */
export const views = new Set<View>();

addEventListener('message', (e: MessageEvent<ToPhone>) => {
  if (e.source !== parent) return;
  const m = e.data;
  switch (m.do) {
    case 'load':
      ({ allowed } = m);
      ({ kept } = m.script);
      sharedLog = m.shared;
      last = null;
      speak(m.look.lang);
      put({ look: m.look, place: m.place, messages: m.messages });
      return run(m.script);
    case 'reload': {
      const back = state.surfaces.length ? last : null;
      ({ kept } = m.script);
      run(m.script);
      // As soon as it is up, by the way it came.
      if (back) {
        const off = listen(() => {
          if (state.over) return off();
          if (!state.mod?.offers().buttons.length && !state.mod?.offers().commands.length && !state.mod?.offers().screens.length) return;
          off();
          queueMicrotask(back);
        });
      }
      return;
    }
    case 'look':
      speak(m.look.lang);
      put({ look: m.look });
      return state.mod?.look(modLook(m.look));
    case 'place':
      put({ place: m.place });
      return state.mod?.chat(chatNow());
    case 'allow':
      ({ allowed } = m);
      state.mod?.grants(state.script?.permissions.filter((p) => may(p as Permission) !== false) ?? []);
      return state.mod?.chat(chatNow());
    case 'shared':
      sharedLog = [...sharedLog, ...m.list];
      return state.mod?.shared(state.place.chat.id, m.list, m.from);
    case 'lost':
      return state.mod?.sharedLost(state.place.chat.id, m.k);
    case 'message':
      return hear(m.message);
    case 'reply': {
      const it = waiting.get(m.id);
      waiting.delete(m.id);
      if ('error' in m) it?.fail(new Refused(m.error, m.words));
      else it?.done(m.value as never);
      return;
    }
    case 'press':
      return pressButton(m.button);
    case 'command':
      return runCommand(m.name, m.words);
    case 'screen': {
      const it = state.offers.screens.find((s) => s.id === m.id);
      return it && openScreen(it.id, it.title[state.look.lang]);
    }
    case 'clear':
      sharedLog = [];
      kept = {};
      return put({ messages: [] });
  }
});
/** The keys of the Studio would stop at the edge of this page (studio/within.ts does the same for a game). */
addEventListener(
  'keydown',
  (e) => {
    const ours = (e.code === 'KeyK' && (e.ctrlKey || e.metaKey)) || (e.altKey && !e.ctrlKey && !e.metaKey) || e.code === 'Escape';
    if (!ours) return;
    if (e.code !== 'Escape') e.preventDefault();
    parent.postMessage({ studio: 'key', code: e.code, key: e.key, alt: e.altKey, shift: e.shiftKey, ctrl: e.ctrlKey || e.metaKey }, '*');
  },
  true,
);
setInterval(() => {
  const { mod } = state;
  if (mod && !mod.over()) tell({ say: 'health', memory: mod.held(), busy: mod.busy(), nodes: [...views].reduce((sum, v) => sum + v.tree.size(), 0) });
}, 500);
