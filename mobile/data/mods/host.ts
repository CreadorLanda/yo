/**
 * The app's end of the line to a mod (docs/tech/creators.md, section 7). It starts
 * the engine, tells the script where it is, draws nothing by itself, and does what
 * the script asks for if the person allowed it.
 *
 * A mod is somebody else's program, and it can change the runtime that speaks for
 * it. So everything that comes from it is read into a known shape, everything is
 * counted, and nothing opens, sends or asks by itself: only just after the person
 * touched something of the mod. Pure: what the app does is given to it (`Doors`).
 */
import { bytesOf } from '@/data/mods/bytes';
import type { Engine, EngineEars, EngineEnd, EngineScript } from '@/data/mods/engine/engine';
import { makeTree, number, text, type Tree } from '@/data/mods/nodes';

export type Look = { dark: boolean; colors: Readonly<Record<string, string>>; lang: 'pt' | 'en'; calm: boolean; letters: number };
export type Person = { id: string; name: string; isMe: boolean };
/** A chat as a mod may know it. The ids of people are only of this mod. */
export type ChatNow = { id: string; kind: 'direct' | 'group'; name: string | null; members: Person[]; canSend: boolean };
export type Words = { pt: string; en: string };
export type Permission =
  | 'profile.basic' | 'chat.context' | 'message.send' | 'message.selected' | 'message.compose' | 'chat.effects' | 'app.screens'
  | 'storage.local' | 'network' | 'media.camera' | 'media.mic' | 'location';

export type ModFiles = Readonly<Record<string, readonly [width: number, height: number]>>;
export type ModScript = {
  id: string;
  release: string;
  name: string;
  source: string;
  files: ModFiles;
  /** Those of the manifest, whatever the person said to them. */
  permissions: readonly string[];
  kept: Record<string, unknown>;
};

export type CommandOption = { name: string; about: Words | null; type: 'text' | 'number' | 'person' | 'choice'; required: boolean; options: { value: string; label: Words }[] };
/** What a mod offers. It is kept from one time to the next, so that its engine only starts when something of it is used. */
export type Offers = {
  commands: { id: string; about: Words | null; options: CommandOption[] }[];
  buttons: { id: string; icon?: string; label: Words | null }[];
  actions: { id: string; icon?: string; label: Words }[];
  types: string[];
  screens: { id: string; title: Words; icon?: string }[];
  words: { words: string[]; effect: Effect }[];
  transforms: boolean;
};
export const NO_OFFERS: Offers = { commands: [], buttons: [], actions: [], types: [], screens: [], words: [], transforms: false };

export type Effect =
  | { name: 'shake'; ms: number }
  | { name: 'confetti'; colors: string[] }
  | { name: 'rain'; emoji: string; ms: number }
  | { name: 'flash'; color: string }
  | { name: 'sound'; file: string; volume: number };

/** An action on something shared, as it travels (sdk/mod/src/runtime/shared.ts). */
export type Entry = { n: string; a: string; x: unknown[]; k: string };
export type Placed = Entry & { seq: number; at: number; by: string };
export type Asked = { url: string; method: string; headers: Record<string, string>; body?: string };
export type Answered = { status: number; headers: Record<string, string>; text: string };

/** What the app does for a mod. Whatever returns a promise may fail with a `Refused`. */
export type Doors = {
  start: (script: EngineScript, ears: EngineEars) => Engine;
  /** Whether it may, here. It asks the person if that is how this permission goes. */
  may: (what: Permission, chat?: string) => Promise<boolean>;
  send: (chat: string, message: { text: string; type?: string; data?: unknown }) => Promise<void>;
  open: (kind: 'screen' | 'sheet', page: number, title?: string) => void;
  close: () => void;
  toast: (words: string, kind: 'info' | 'success' | 'error') => void;
  confirm: (question: { title: string; text?: string; yes?: string; no?: string; danger: boolean }) => Promise<boolean>;
  effect: (effect: Effect) => void;
  haptic: (kind: 'light' | 'firm' | 'win') => void;
  sound: (what: 'play' | 'stop', file: string, options: { volume: number; rate: number; loop: boolean }) => void;
  insert: (words: string) => void;
  keep: (key: string, value: unknown) => void;
  net: (request: Asked) => Promise<Answered>;
  photo: () => Promise<{ src: string; width: number; height: number } | null>;
  record: (seconds: number) => Promise<{ src: string; seconds: number } | null>;
  place: () => Promise<{ latitude: number; longitude: number; accuracy: number } | null>;
  sharedAdd: (chat: string, entry: Entry) => void;
  /** How things are after `upto`, worked out from what `shared` gave with this `round`. */
  sharedKeep: (chat: string, upto: number, states: Record<string, unknown>, round: number) => void;
  log: (level: Level, words: string) => void;
};
export type Level = 'log' | 'info' | 'warn' | 'error';

/** Said once by whoever keeps what a chat shares, when the manifest does not ask for it. */
export const NOT_SHARED = 'Nothing is shared: "message.send" is not in the permissions of zwo-mod.json.';

/** No, and why, in words for the console of the creator. */
export class Refused extends Error {
  constructor(
    readonly code: 'denied' | 'limit' | 'offline' | 'unavailable' | 'wrong',
    message: string,
  ) {
    super(message);
    this.name = 'Refused';
  }
}

export type What = { screen: string } | { page: number } | { message: { id: string; type: string; data: unknown; from: Person; mine: boolean; at: number } };
/** A place on the screen that a mod draws. */
export type View = {
  readonly id: number;
  readonly tree: Tree;
  /** Something in it could not be drawn, and there is nothing of it to see. */
  broken: () => boolean;
  touch: (node: number, on: string, value?: unknown) => void;
  canvas: (node: number, width: number, height: number) => void;
  frame: (node: number, time: number) => Promise<ArrayBuffer>;
  close: () => void;
};
export type Mod = {
  readonly id: string;
  offers: () => Offers;
  /** It said all that it offers. */
  ready: () => boolean;
  /** Null while it goes on. */
  over: () => { why: EngineEnd; detail: string } | null;
  /** What it offers changed, or it ended. */
  listen: (changed: () => void) => () => void;
  look: (look: Look) => void;
  grants: (grants: readonly string[]) => void;
  chat: (chat: ChatNow | null) => void;
  command: (name: string, words: string, options: Record<string, unknown>) => void;
  button: (id: string) => void;
  action: (id: string, message: { id: string; text: string; from: Person; at: number; mine: boolean }) => void;
  receive: (message: { id: string; type: string; data: unknown; from: Person; mine: boolean; at: number }) => void;
  /** The person's words, as the mod gives them back. The same ones if it says nothing in time. */
  compose: (words: string) => Promise<string>;
  /** `anew`: what it had was missing something, and `list` is everything since `from`. */
  shared: (chat: string, list: Placed[], from?: { upto: number; states: Record<string, unknown> }, round?: number) => void;
  sharedLost: (chat: string, k: string) => void;
  /** Hands over what only it knows, and goes on. */
  handOver: () => void;
  open: (what: What) => View;
  views: () => number;
  /** The words and pictures that a canvas draws by number. */
  word: (id: number) => string | undefined;
  held: () => number;
  busy: () => number;
  stop: () => void;
};

/** How long after a touch a mod may still do something because of it. */
const OPENS_WITHIN = 5000;
const SENDS_WITHIN = 15_000;
const SHARES_WITHIN = 120_000;
const COMPOSES_WITHIN = 500;
const SAID_MOST = 256 * 1024;
/** What is larger comes in pieces, up to this. A mod keeps 1 MB, and what a chat shares may have as much. */
const WHOLE_MOST = 1.2 * 1024 * 1024;
/** What is kept goes to the disk this often, however often it changes. */
const KEEPS_EVERY = 400;
const LOSES_IN = 1000;
/** Each action copies the whole state, and all of those of a piece have the time of one turn. */
const ACTIONS_AT_ONCE = 100;
/** An error, in letters. */
const FAILED_MOST = 4000;
/** One of what a chat shares goes in pieces of this, or a chat with much in it would not fit in one. */
const PIECE = 160 * 1024;
/** What the app itself spends on hearing a mod, in milliseconds: so many at once, and so many of each second after that. */
const HEARS_AT_ONCE = 2500;
const HEARS_A_SECOND = 300;
/** Vibrating is an answer to a finger. A sound may come a while after, or needs `chat.effects`. */
const SHAKES_WITHIN = 10_000;
/** What it may say to the app, in letters: so much at once, and so much a second after that. */
const TALK_AT_ONCE = 3 * 1024 * 1024;
const TALK_A_SECOND = 1024 * 1024;
/** The screen is not drawn more often than this, however often the mod changes something. */
const DRAWS_EVERY = 16;
const DATA_MOST = 16 * 1024;
const ENTRY_MOST = 16 * 1024;

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const str = (v: unknown, most: number): string | undefined => text(most)(v) as string | undefined;
const num = (v: unknown, least: number, most: number, other: number): number => (number(least, most)(v) as number | undefined) ?? other;
const oneOf = <T extends string>(v: unknown, of: readonly T[], other: T): T => (of.includes(v as T) ? (v as T) : other);
/** One line of plain words: nothing that breaks it, hides or turns around what comes next. */
export const plain = (v: unknown, most: number): string => (typeof v === 'string' ? [...v.replace(/[\p{Cc}\p{Cf}\u2028\u2029]+/gu, ' ').replace(/\s+/g, ' ').trim()].slice(0, most).join('') : '');
const words = (v: unknown, most: number): Words | null => {
  if (!isRecord(v)) return null;
  const [pt, en] = [plain(v.pt, most), plain(v.en, most)];
  return pt || en ? { pt: pt || en, en: en || pt } : null;
};
const icon = (v: unknown): { icon?: string } => (typeof v === 'string' && /^[a-z-]{2,40}$/.test(v) ? { icon: v } : {});
const NAME = /^[a-z0-9_-]{1,32}$/;
const fits = (v: unknown, most: number): boolean => {
  try {
    return (JSON.stringify(v)?.length ?? 0) <= most;
  } catch {
    return false;
  }
};

const FILE = /^(?!.*\.\.)[A-Za-z0-9_][A-Za-z0-9._/-]{0,199}$/;
export function readEffect(name: unknown, options: unknown): Effect | null {
  const o = isRecord(options) ? options : {};
  switch (name) {
    case 'shake':
      return { name, ms: num(o.durationMs, 100, 1200, 600) };
    case 'confetti':
      return { name, colors: Array.isArray(o.colors) ? o.colors.filter((c): c is string => typeof c === 'string').slice(0, 6).map((c) => c.slice(0, 24)) : [] };
    case 'rain': {
      const emoji = [...plain(o.emoji, 24)].filter((c) => /\p{Extended_Pictographic}|\p{Emoji_Component}/u.test(c) && !/[0-9#*]/.test(c)).join('');
      return emoji ? { name, emoji, ms: num(o.durationMs, 500, 4000, 2400) } : null;
    }
    case 'flash':
      return { name, color: str(o.color, 24) ?? 'primary' };
    case 'sound':
      return typeof o.file === 'string' && FILE.test(o.file) ? { name, file: o.file, volume: num(o.volume, 0, 1, 1) } : null;
    default:
      return null;
  }
}

/** What an offer needs in the manifest. The others need nothing until they are used. */
const NEEDS: Readonly<Record<string, Permission>> = { action: 'message.selected', screen: 'app.screens', transform: 'message.compose', words: 'chat.effects' };

function readOffer(m: Record<string, unknown>, was: Offers): Offers {
  const id = str(m.id, 200) ?? '';
  const info = isRecord(m.info) ? m.info : {};
  const add = <T extends { id: string }>(list: readonly T[], it: T, most: number): T[] => {
    const rest = list.filter((o) => o.id !== it.id);
    return rest.length < most ? [...rest, it] : [...list];
  };
  switch (m.what) {
    case 'command': {
      if (!NAME.test(id)) return was;
      const options = (Array.isArray(info.options) ? info.options : []).filter(isRecord).slice(0, 5).flatMap((o): CommandOption[] => {
        if (typeof o.name !== 'string' || !NAME.test(o.name)) return [];
        const choices = (Array.isArray(o.options) ? o.options : []).filter(isRecord).slice(0, 25).map((c) => ({ value: str(c.value, 80) ?? '', label: words(c.label, 60) ?? { pt: str(c.value, 60) ?? '', en: str(c.value, 60) ?? '' } }));
        return [{ name: o.name, about: words(o.about, 80), type: oneOf(o.type, ['text', 'number', 'person', 'choice'] as const, 'text'), required: o.required === true, options: choices }];
      });
      return { ...was, commands: add(was.commands, { id, about: words(info.about, 100), options }, 20) };
    }
    case 'button':
      return { ...was, buttons: add(was.buttons, { id, label: words(info.label, 40), ...icon(info.icon) }, 3) };
    case 'action': {
      const label = words(info.label, 40);
      return label ? { ...was, actions: add(was.actions, { id, label, ...icon(info.icon) }, 3) } : was;
    }
    case 'type':
      return NAME.test(id) && !was.types.includes(id) && was.types.length < 12 ? { ...was, types: [...was.types, id] } : was;
    case 'screen': {
      const title = words(info.title, 40);
      return NAME.test(id) && title ? { ...was, screens: add(was.screens, { id, title, ...icon(info.icon) }, 3) } : was;
    }
    case 'words': {
      const list = (Array.isArray(info.words) ? info.words : []).map((w) => plain(w, 40).toLowerCase()).filter((w) => [...w].length > 1).slice(0, 10);
      const e = isRecord(info.effect) ? readEffect('rain', { emoji: info.effect.rain }) : readEffect(info.effect === 'shake' ? 'shake' : 'confetti', {});
      return list.length && e && was.words.length < 10 ? { ...was, words: [...was.words, { words: list, effect: e }] } : was;
    }
    case 'transform':
      return { ...was, transforms: true };
    default:
      return was;
  }
}
/** The offers of a mod from what was kept of them: it was written by this file, and is read again all the same. */
export function readOffers(raw: unknown): Offers {
  if (!isRecord(raw)) return NO_OFFERS;
  const each = (what: string, list: unknown, info: (o: Record<string, unknown>) => unknown) => (Array.isArray(list) ? list : []).filter(isRecord).map((o) => ({ what, id: o.id, info: info(o) }));
  const all = [
    ...each('command', raw.commands, (o) => o), ...each('button', raw.buttons, (o) => o), ...each('action', raw.actions, (o) => o), ...each('screen', raw.screens, (o) => o),
    ...(Array.isArray(raw.types) ? raw.types.map((id) => ({ what: 'type', id, info: null })) : []),
    ...each('words', raw.words, (o) => ({ words: o.words, effect: isRecord(o.effect) && o.effect.name === 'rain' ? { rain: o.effect.emoji } : isRecord(o.effect) ? o.effect.name : null })),
    ...(raw.transforms === true ? [{ what: 'transform', id: 'transform', info: null }] : []),
  ];
  return all.reduce((was, m) => readOffer(m, was), NO_OFFERS);
}

/** `late`: changes that wait for the next drawing, which `forget` calls off. */
type ViewNow = { tree: Tree; broken: boolean; late: unknown[]; drawnAt: number; forget?: () => void };

/** So many at once, and so many a second after that. */
function budget(most: number, second: number, now: () => number) {
  let left = most;
  let at = now();
  return (much = 1): boolean => {
    const t = now();
    // The clock of a phone may go back.
    left = Math.min(most, left + (Math.max(0, t - at) / 1000) * second);
    at = t;
    if (left < much) return false;
    left -= much;
    return true;
  };
}

/** `later` gives back how to forget it. The tests have a time of their own, and may see each change as it is made. */
export type HostClock = { now: () => number; later: (run: () => void, ms: number) => () => void; drawsEvery?: number };
const REAL: HostClock = {
  now: Date.now,
  later(run, ms) {
    const timer = setTimeout(run, ms);
    return () => clearTimeout(timer);
  },
};

/** Where a mod begins: who uses it, how it looks, what they allowed, and the chat that is open. */
export type Start = { me: Person | null; look: Look; grants: readonly string[]; chat: ChatNow | null };

export function startMod(mod: ModScript, runtime: string, start: Start, doors: Doors, { now, later, drawsEvery = DRAWS_EVERY }: HostClock = REAL): Mod {
  let offers = NO_OFFERS;
  let over: { why: EngineEnd; detail: string } | null = null;
  let here = start.chat;
  let touchedAt = -Infinity;
  let n = 0;
  let composing = 0;
  const views = new Map<number, ViewNow>();
  const waiting = new Map<number, (words: string | null) => void>();
  const dictionary = new Map<number, string>();
  const ears = new Set<() => void>();
  const tellAll = () => ears.forEach((f) => f());

  /** The script was read to its end. */
  let ready = false;
  const whenReady = new Set<() => void>();
  /** It was told to hand over what it has, and after that nothing else of it is heard. */
  let leaving = false;
  /** One touch opens one thing. A finger that goes on moving is the same touch. */
  let touches = 0;
  let openedFor = 0;
  const without = new Set<string>();

  const hearing = budget(HEARS_AT_ONCE, HEARS_A_SECOND, now);
  const talk = budget(TALK_AT_ONCE, TALK_A_SECOND, now);
  const calls = budget(150, 50, now);
  const logs = budget(300, 40, now);
  const sends = budget(5, 0.2, now);
  const shares = budget(30, 2, now);
  const effects = budget(2, 0.5, now);
  const toasts = budget(2, 0.4, now);
  const sounds = budget(12, 8, now);
  const nets = budget(10, 0.5, now);
  const asks = budget(2, 0.2, now);
  let loud = 0;
  const log = (level: Level, what: string) => {
    if (logs()) doors.log(level, what);
    else if (!loud++) doors.log('warn', 'Too much is being written to the console, and some of it is left out.');
  };
  const recent = (within: number) => now() - touchedAt <= within;

  /** What has an answer. */
  async function answer(name: unknown, args: unknown[]): Promise<unknown> {
    switch (name) {
      case 'chat.send': {
        const [chat, m] = args;
        if (typeof chat !== 'string' || !isRecord(m)) throw new Refused('wrong', 'There is no chat to send to.');
        if (here?.id !== chat) throw new Refused('unavailable', 'That chat is not open any more.');
        if (!here.canSend) throw new Refused('denied', 'This person cannot write in this chat.');
        if (!recent(SENDS_WITHIN)) throw new Refused('denied', 'A mod sends only right after the person touched something of it.');
        if (!sends()) throw new Refused('limit', 'Too many messages. A mod may send 5 at once, and then one every 5 seconds.');
        const typed = typeof m.type === 'string' && offers.types.includes(m.type);
        const said = typeof m.text === 'string' ? m.text.trim().slice(0, 4000) : '';
        if (!typed && !said) throw new Refused('wrong', 'There is nothing in this message.');
        if (typed && !fits(m.data, DATA_MOST)) throw new Refused('limit', 'The data of a message is up to 16 KB.');
        if (!(await doors.may('message.send', chat))) throw new Refused('denied', 'The person does not let this mod send here.');
        // They may have gone to another chat while they were asked.
        if (here?.id !== chat || leaving) throw new Refused('unavailable', 'That chat is not open any more.');
        await doors.send(chat, typed ? { text: said || `${mod.name}`, type: m.type as string, data: m.data } : { text: said });
        return null;
      }
      case 'confirm': {
        const q = isRecord(args[0]) ? args[0] : {};
        const title = plain(q.title, 80);
        if (!title || !recent(OPENS_WITHIN) || !asks()) return false;
        return doors.confirm({ title, text: plain(q.text, 300) || undefined, yes: plain(q.yes, 24) || undefined, no: plain(q.no, 24) || undefined, danger: q.danger === true });
      }
      case 'net': {
        const q = isRecord(args[0]) ? args[0] : {};
        if (!nets()) throw new Refused('limit', 'Too many requests: up to 30 a minute.');
        if (!(await doors.may('network'))) throw new Refused('denied', '"network" is not in the permissions of this mod.');
        const headers: Record<string, string> = {};
        for (const [k, v] of Object.entries(isRecord(q.headers) ? q.headers : {}).slice(0, 20)) if (/^[A-Za-z0-9-]{1,64}$/.test(k) && typeof v === 'string' && !/[\r\n]/.test(v)) headers[k] = v.slice(0, 2000);
        const body = typeof q.body === 'string' ? q.body : undefined;
        if (body && body.length > SAID_MOST) throw new Refused('limit', 'What is sent may have up to 256 KB.');
        return doors.net({ url: str(q.url, 2000) ?? '', method: oneOf(q.method, ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'] as const, 'GET'), headers, body });
      }
      case 'camera.photo':
      case 'mic.record':
      case 'location.now': {
        if (!recent(OPENS_WITHIN)) throw new Refused('denied', 'Ask for this right after the person touched something.');
        if (!asks()) throw new Refused('limit', 'Too many questions at once.');
        const [permission, what] = {
          'camera.photo': ['media.camera', () => doors.photo()],
          'mic.record': ['media.mic', () => doors.record(num(isRecord(args[0]) ? args[0].seconds : null, 1, 60, 15))],
          'location.now': ['location', () => doors.place()],
        }[name] as [Permission, () => Promise<unknown>];
        if (!(await doors.may(permission))) return null;
        return what();
      }
      default:
        throw new Refused('unavailable', `This version of the app does not know "${plain(name, 40)}".`);
    }
  }

  /** The last value of each key, on its way to the disk. */
  const keeps = new Map<string, unknown>();
  let forgetKeeps: (() => void) | undefined;
  let wroteAt = -Infinity;
  function writeKeeps(): void {
    forgetKeeps?.();
    forgetKeeps = undefined;
    if (!keeps.size) return;
    wroteAt = now();
    const all = [...keeps];
    keeps.clear();
    void doors.may('storage.local').then((yes) => yes && all.forEach(([key, value]) => doors.keep(key, value)));
  }

  /** What has none. */
  function perform(name: unknown, args: unknown[]): void {
    const [a, b, c] = args;
    switch (name) {
      case 'open':
        if (!recent(OPENS_WITHIN)) return log('warn', 'A mod opens something only right after the person touched something of it.');
        if (openedFor === touches) return log('warn', 'One touch opens one page or one sheet.');
        openedFor = touches;
        if (typeof b === 'number' && Number.isInteger(b)) doors.open(a === 'sheet' ? 'sheet' : 'screen', b, isRecord(c) ? plain(c.title, 40) || undefined : undefined);
        return;
      case 'close':
        return doors.close();
      case 'toast':
        if (toasts() && plain(a, 120)) doors.toast(plain(a, 120), oneOf(b, ['info', 'success', 'error'] as const, 'info'));
        return;
      case 'effect': {
        const effect = readEffect(a, b);
        if (!effect) return log('warn', `There is no effect "${plain(a, 40)}" like that.`);
        if (!effects()) return log('warn', 'Too many effects: one every two seconds.');
        void doors.may('chat.effects').then((yes) => (yes ? !leaving && doors.effect(effect) : log('warn', 'Effects need "chat.effects" in the permissions of zwo-mod.json.')));
        return;
      }
      case 'haptic':
        if (recent(SHAKES_WITHIN) && sounds()) doors.haptic(oneOf(a, ['light', 'firm', 'win'] as const, 'light'));
        return;
      case 'sound': {
        const o = isRecord(c) ? c : {};
        if (typeof b !== 'string' || !(FILE.test(b) || /^kept:[a-z0-9]{1,24}$/.test(b)) || !sounds()) return;
        const how = { volume: num(o.volume, 0, 1, 1), rate: num(o.rate, 0.5, 2, 1), loop: o.loop === true };
        if (a === 'stop') return doors.sound('stop', b, how);
        if (recent(SHARES_WITHIN)) return doors.sound('play', b, how);
        // Nobody is playing with it, so this is a sound over the chat.
        void doors.may('chat.effects').then((yes) => {
          if (yes && !leaving) doors.sound('play', b, how);
          else if (!yes) log('warn', 'A sound that nobody touched anything for needs "chat.effects" in the permissions of zwo-mod.json.');
        });
        return;
      }
      case 'insert':
        if (recent(OPENS_WITHIN) && typeof a === 'string') doors.insert(a.slice(0, 4000));
        return;
      case 'keep':
        if (typeof a !== 'string' || a.length > 200) return;
        keeps.set(a, b ?? null);
        forgetKeeps ??= later(guarded(writeKeeps), Math.max(0, wroteAt + KEEPS_EVERY - now()));
        return;
      case 'composed': {
        const done = typeof a === 'number' ? waiting.get(a) : undefined;
        if (done) done(typeof b === 'string' ? b : null);
        return;
      }
      case 'shared.add': {
        const e = isRecord(b) ? b : {};
        const { n: what, a: act, x, k } = e;
        if (typeof a !== 'string' || a !== here?.id || typeof what !== 'string' || typeof act !== 'string' || !Array.isArray(x) || typeof k !== 'string' || k.length > 40) return;
        const entry = { n: what.slice(0, 40), a: act.slice(0, 40), x, k };
        const no = !here.canSend ? 'This person cannot write in this chat.' : bytesOf(JSON.stringify(entry)) > ENTRY_MOST ? 'An action may carry up to 16 KB.' : !recent(SHARES_WITHIN) ? 'Nobody touched anything of this mod for two minutes, so it changes nothing that is shared.'
          : !shares() ? 'Too many actions: 30 at once, and then 2 a second. The last ones were left out.' : null;
        if (no) {
          log('warn', no);
          lose(a, k);
        } else doors.sharedAdd(a, entry);
        return;
      }
      case 'shared.keep':
        if (typeof a === 'string' && typeof b === 'number' && Number.isInteger(b) && isRecord(c) && typeof args[3] === 'number' && fits(c, WHOLE_MOST)) doors.sharedKeep(a, b, c, args[3]);
        return;
      default:
        return;
    }
  }

  /** The first change at once, and those that follow it together: none is lost, or the tree would not be the one of the mod. */
  function draw(id: unknown, ops: unknown): void {
    const view = typeof id === 'number' ? views.get(id) : undefined;
    if (!view || !Array.isArray(ops)) return;
    const wait = drawsEvery - (now() - view.drawnAt);
    if (!view.forget && wait <= 0) {
      view.drawnAt = now();
      return view.tree.apply(ops);
    }
    for (const op of ops) view.late.push(op);
    view.forget ??= later(guarded(() => {
      view.forget = undefined;
      view.drawnAt = now();
      view.tree.apply(view.late.splice(0));
    }), Math.max(1, wait));
  }

  /** Actions that were left out, said a little later: one that is done again whenever it is lost would never end. */
  const losing: { chat: unknown; k: unknown }[] = [];
  function lose(chat: unknown, k: unknown): void {
    if (losing.push({ chat, k }) === 1) later(guarded(() => losing.splice(0).forEach((it) => tell({ t: 'shared.lost', ...it }))), LOSES_IN);
  }

  /** What was too large to be said at once, as far as it came. */
  let part = { id: 0, text: '' };
  /** The one that was left out: what is still to come of it is not the beginning of another. */
  let leftOut = 0;
  function whole(m: Record<string, unknown>): unknown {
    if (typeof m.id !== 'number' || typeof m.text !== 'string') return null;
    if (m.id === leftOut) return null;
    if (part.id !== m.id) part = { id: m.id, text: '' };
    part.text += m.text;
    if (part.text.length > WHOLE_MOST) {
      leftOut = m.id;
      part = { id: 0, text: '' };
      log('error', 'Something was larger than 1 MB, and was left out.');
      return null;
    }
    if (m.last !== true) return null;
    const { text } = part;
    part = { id: 0, text: '' };
    return JSON.parse(text);
  }
  /** What is kept is never left out: how much of it there may be is counted by its letters. */
  const isKept = (m: Record<string, unknown>) => m.t === 'do' && (m.name === 'keep' || m.name === 'shared.keep');

  function heard(raw: unknown): void {
    const m = isRecord(raw) && raw.t === 'part' ? whole(raw) : raw;
    if (!isRecord(m)) return;
    if (leaving && !isKept(m)) return;
    if (m.t === 'draw') return draw(m.view, m.ops);
    if (m.t === 'log') return log(oneOf(m.level, ['log', 'info', 'warn', 'error'] as const, 'log'), str(m.text, 4001) ?? '');
    // The words of a canvas come as often as its pictures, and are no calls.
    if (m.t !== 'words' && !isKept(m) && !calls()) {
      if (m.t === 'call') tell({ t: 'reply', id: m.id, error: { code: 'limit', message: 'Too many calls.' } });
      const [chat, entry] = m.t === 'do' && m.name === 'shared.add' && Array.isArray(m.args) ? m.args : [];
      if (isRecord(entry)) lose(chat, entry.k);
      return log('warn', 'Too many calls: 150 at once, and then 50 a second. Some were left out.');
    }
    switch (m.t) {
      case 'ready':
        if (ready) return;
        ready = true;
        for (const f of whenReady) f();
        whenReady.clear();
        return tellAll();
      case 'has': {
        const needs = typeof m.what === 'string' && Object.hasOwn(NEEDS, m.what) ? NEEDS[m.what] : null;
        if (needs && !mod.permissions.includes(needs)) {
          if (!without.has(needs)) log('warn', `This is left out: "${needs}" is not in the permissions of zwo-mod.json.`);
          without.add(needs);
          return;
        }
        const next = readOffer(m, offers);
        if (next === offers) return;
        offers = next;
        return tellAll();
      }
      case 'broken': {
        const view = typeof m.view === 'number' ? views.get(m.view) : undefined;
        if (!view || view.tree.roots().length || view.late.length) return;
        view.broken = true;
        return tellAll();
      }
      case 'words':
        if (dictionary.size > 4000) dictionary.clear();
        for (const it of Array.isArray(m.list) ? m.list.slice(0, 2000) : []) if (Array.isArray(it) && typeof it[0] === 'number' && typeof it[1] === 'string') dictionary.set(it[0], it[1].slice(0, 500));
        return;
      case 'call': {
        const { id } = m;
        if (typeof id !== 'number') return;
        void answer(m.name, Array.isArray(m.args) ? m.args : []).then(
          (value) => tell({ t: 'reply', id, value }),
          (e: unknown) => tell({ t: 'reply', id, error: e instanceof Refused ? { code: e.code, message: e.message } : { code: 'unavailable', message: 'The app could not do that.' } }),
        );
        return;
      }
      case 'do':
        return perform(m.name, Array.isArray(m.args) ? m.args : []);
      default:
    }
  }

  function finish(why: EngineEnd, detail: string): void {
    if (over) return;
    over = { why, detail };
    for (const done of waiting.values()) done(null);
    waiting.clear();
    writeKeeps();
    for (const view of views.values()) view.forget?.();
    // When it was not the engine that said so, it is still going.
    if (why !== 'stopped') engine?.stop();
    tellAll();
  }
  /**
   * Whatever goes wrong here because of something that a mod said ends the mod, and stays here: on a phone, an error
   * that leaves this file goes through native code and closes the app.
   */
  const guarded =
    <A extends unknown[]>(f: (...a: A) => void) =>
    (...a: A): void => {
      const from = now();
      try {
        f(...a);
      } catch {
        finish('broken', 'said');
      }
      if (!over && !hearing(Math.max(0, now() - from))) finish('time', 'app');
    };

  // The script finds all of it there from its first line, so it goes with the runtime and not after it.
  const begins = JSON.stringify({ ...start, mod: { id: mod.id, release: mod.release }, files: mod.files, kept: mod.kept });
  let engine: Engine | undefined;
  engine = doors.start(
    { runtime: `globalThis.__start = ${begins};\n${runtime}`, name: 'main.js', source: mod.source },
    {
      say: guarded((raw) => {
        if (over) return;
        if (raw.length > SAID_MOST || !talk(raw.length)) return finish('time', 'talk');
        let all: unknown;
        try {
          all = JSON.parse(raw);
        } catch {
          return;
        }
        for (const m of Array.isArray(all) ? all.slice(0, 2000) : [all]) heard(m);
      }),
      failed: guarded((what) => {
        if (over || leaving) return;
        if (!talk(Math.min(what.length, FAILED_MOST) + 200)) return finish('time', 'talk');
        log('error', what.slice(0, FAILED_MOST));
      }),
      ended: finish,
    },
  );
  const tell = (m: object) => {
    if (!over) engine?.tell(JSON.stringify(m));
  };
  /** The person touched something of this mod. */
  const touch = (again = false) => {
    touchedAt = now();
    if (!again) touches++;
  };

  return {
    id: mod.id,
    offers: () => offers,
    over: () => over,
    listen(f) {
      ears.add(f);
      return () => void ears.delete(f);
    },
    look: (next) => tell({ t: 'look', look: next }),
    grants: (next) => tell({ t: 'grants', grants: next }),
    chat(next) {
      here = next;
      tell({ t: 'chat', chat: next });
    },
    command(name, said, options) {
      touch();
      tell({ t: 'event', name: 'command', data: { name, chat: here, text: said, options } });
    },
    button(id) {
      touch();
      tell({ t: 'event', name: 'button', data: { id, chat: here } });
    },
    action(id, message) {
      touch();
      tell({ t: 'event', name: 'action', data: { id, chat: here, message } });
    },
    receive: ({ type, ...message }) => tell({ t: 'event', name: 'receive', data: { type, message } }),
    ready: () => ready,
    compose(said) {
      if (over || (ready && !offers.transforms)) return Promise.resolve(said);
      const id = ++composing;
      return new Promise((done) => {
        const end = (got: string | null) => {
          forget();
          waiting.delete(id);
          whenReady.delete(ask);
          done(got === null ? said : got.slice(0, 20_000));
        };
        const ask = () => (offers.transforms ? tell({ t: 'event', name: 'compose', data: { id, chat: here, text: said } }) : end(null));
        const forget = later(() => end(null), COMPOSES_WITHIN);
        waiting.set(id, end);
        // One that was just started has not said yet what it does.
        if (ready) ask();
        else whenReady.add(ask);
      });
    },
    shared(chat, all, from, round) {
      let piece: Placed[] = [];
      let size = 0;
      let first = true;
      const send = () => {
        tell({ t: 'shared', chat, list: piece, ...(first && from ? { from, round } : {}) });
        first = false;
        piece = [];
        size = 0;
      };
      for (const it of all) {
        const much = JSON.stringify(it).length;
        if (piece.length && (size + much > PIECE || piece.length === ACTIONS_AT_ONCE)) send();
        piece.push(it);
        size += much;
      }
      if (piece.length || first) send();
    },
    sharedLost: (chat, k) => tell({ t: 'shared.lost', chat, k }),
    handOver: () => tell({ t: 'rest' }),
    open(what) {
      const id = ++n;
      const view: ViewNow = { tree: makeTree(), broken: false, late: [], drawnAt: -Infinity };
      views.set(id, view);
      tell({ t: 'open', view: id, what });
      return {
        id,
        tree: view.tree,
        broken: () => view.broken,
        touch(node, on, value = null) {
          // A canvas is touched many times a second, and each one of them counts as a touch.
          if (view.tree.get(node)?.props[on] !== true) return;
          // Something that finished moving is not a finger, or a mod could give itself one.
          const goesOn = isRecord(value) ? value.kind !== 'down' && 'kind' in value : view.tree.get(node)?.type === 'Slider';
          if (on !== 'onEnd') touch(goesOn);
          tell({ t: 'touch', view: id, node, on, value });
        },
        canvas: (node, width, height) => tell({ t: 'canvas', node, width, height }),
        frame: (node, time) => (over || !engine ? Promise.resolve(new ArrayBuffer(0)) : engine.frame(node, time)),
        close() {
          view.forget?.();
          if (!views.delete(id)) return;
          tell({ t: 'close', view: id, ...('page' in what ? { page: what.page } : {}) });
        },
      };
    },
    views: () => views.size,
    word: (id) => dictionary.get(id),
    held: () => engine?.held() ?? 0,
    busy: () => engine?.busy() ?? 0,
    stop() {
      if (over || leaving) return;
      tell({ t: 'rest' });
      leaving = true;
      // After what it was told last, so that it can hand over what is only there.
      later(() => engine?.stop(), 50);
    },
  };
}
