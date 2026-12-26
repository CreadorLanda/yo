import { getRandomValues } from 'expo-crypto';
import { useSyncExternalStore } from 'react';

import { addShared, listSharedAfter } from '@/data/api/shared';
import { getCurrentUser } from '@/data/auth-store';
import { ask as askGrant, may, onTakenBack, shownTo } from '@/data/creations/grants';
import { allInstalled, installed, loadInstalled, onInstalled, type Installed } from '@/data/creations/installed';
import { keepsFor } from '@/data/creations/kept';
import { opensWith, type Opener } from '@/data/creations/openers';
import { loadNotes, readNote, writeNote } from '@/data/creations/notes';
import { onRunning, stopped } from '@/data/creations/running';
import { modRests, modWoke } from '@/data/creations/runs';
import { decryptMessageContent } from '@/data/message-map';
import { isUnopenedBody } from '@/data/message-sync';
import { dropKept, dropMod, listKept, listShared, readState, saveKept, saveShared, saveState, wipeMods } from '@/data/db/mods';
import { canRunMods, startEngine } from '@/data/mods/engine/run';
import { RUNTIME } from '@/data/mods/gen/runtime';
import { startMod, readOffers, type ChatNow, type Effect, type Look, type Mod, type Offers, type Person, type What, NO_OFFERS, NOT_SHARED, Refused } from '@/data/mods/host';
import { chatIn, messageIn, newKey, personIn } from '@/data/mods/ids';
import type { ModRef } from '@/data/mods/message';
import { forgetLoaded, loadMod, type Loaded } from '@/data/mods/package';
import { follow, type Following } from '@/data/mods/shared-follow';
import { sharedLog, type Mark, type Opened, type SharedLog, type Worked } from '@/data/mods/shared-log';
import * as phone from '@/data/mods/phone';
import { clearModLines, modLog } from '@/data/mods/watch';
import { encryptForChat } from '@/data/outbox';

/**
 * The mods of this phone, at work. An engine is started when there is something for
 * it to do in the chat that is open, or a page of it, and rests a little after there
 * is not. What each one offers (commands, buttons, types of message) is remembered,
 * so a chat opens without starting any.
 */

/** The chat that is open, as the app knows it, and what it does for a mod. */
export type Here = {
  id: string;
  kind: 'direct' | 'group';
  name: string;
  people: readonly { id: string; name: string; username?: string; avatar?: string | null }[];
  canSend: boolean;
  /** `ref`: which mod it came from, always, and what that mod draws in place of the words. */
  send: (text: string, ref: ModRef) => void;
  insert: (words: string) => void;
  effect: (effect: Exclude<Effect, { name: 'sound' }>, by: string) => void;
};

/** One that is installed and may run, and what it offers here. */
export type Offering = { id: string; name: string; icon?: string; offers: Offers };

const RESTS_AFTER = 30_000;
/** Long enough for a script to say what it offers. */
const LEARNS_IN = 1500;
/** Many may fail together, and one line says it for all of them. */
const TELLS_LOST_EVERY = 8000;
let toldLost = 0;
/** What a mod keeps, in letters. Its own side counts them too, and may lie. */
const KEPT_MOST = 1 << 20;

type Job = {
  it: Installed;
  loaded: Loaded;
  mod: Mod;
  rest?: ReturnType<typeof setTimeout>;
  /** How it follows what each chat shares, and when it was given what is on the phone. */
  follows: Map<string, { it: Following; given: Promise<void> }>;
  given: Map<string, string>;
};
const jobs = new Map<string, Job>();
const starting = new Map<string, Promise<Job | null>>();
const logs = new Map<string, SharedLog>();
let here: Here | null = null;
let look: Look = { dark: false, colors: {}, lang: 'en', calm: false, letters: 1 };

const ears = new Set<() => void>();
let offering: readonly Offering[] = [];
const NONE: readonly Offering[] = [];
function tell(): void {
  const next = canRunMods() ? allInstalled().filter((it) => it.kind === 'mod' && !stopped(it)).map((it) => ({ id: it.id, name: it.name, icon: it.icon, offers: offersOf(it) })) : NONE;
  if (JSON.stringify(next) !== JSON.stringify(offering)) offering = next;
  ears.forEach((f) => f());
}
const listen = (f: () => void) => {
  ears.add(f);
  return () => void ears.delete(f);
};
export const useMods = (): readonly Offering[] => useSyncExternalStore(listen, () => offering, () => offering);
/** Whether the mod of a message is here to draw it. */
export const useModDraws = (ref: ModRef | undefined): boolean => {
  const draws = () => !!ref?.t && !!modOffering(ref.id)?.offers.types.includes(ref.t);
  return useSyncExternalStore(listen, draws, draws);
};
export const modOffering = (id: string): Offering | undefined => offering.find((o) => o.id === id);

const account = () => getCurrentUser()?.id ?? '';

// What each one offers.

const offersNote = (id: string) => `mod-offers:${id}`;
function offersOf(it: Installed): Offers {
  const live = jobs.get(it.id);
  // One that is starting has said nothing yet, and what it said the last time is still so.
  if (live && live.it.hash === it.hash && live.mod.ready()) return live.mod.offers();
  const kept = readNote(offersNote(it.id)) as { hash?: unknown; offers?: unknown } | null;
  if (kept?.hash === it.hash) return readOffers(kept.offers);
  void learn(it);
  return NO_OFFERS;
}
const learning = new Set<string>();
/** How many times each one could not start, and when it may be tried again. */
const failures = new Map<string, { times: number; until: number }>();
/** Written before one is started by itself, and taken away after: if the app closed meanwhile, it is not done again. */
const triesNote = (id: string) => `mod-tries:${id}`;
const TRIES_MOST = 2;
/** Trying every second would only spend battery. */
function failed(id: string): void {
  const times = (failures.get(id)?.times ?? 0) + 1;
  failures.set(id, { times, until: Date.now() + Math.min(600_000, 2000 * 2 ** times) });
}
/** Runs a mod for a moment, to know what it offers. */
async function learn(it: Installed): Promise<void> {
  const { id, hash } = it;
  if (learning.has(id) || (failures.get(id)?.until ?? 0) > Date.now()) return;
  const was = readNote(triesNote(id)) as { hash?: unknown; times?: unknown } | null;
  const times = was?.hash === hash && typeof was.times === 'number' ? was.times : 0;
  if (times >= TRIES_MOST) return;
  learning.add(id);
  await writeNote(triesNote(id), { hash, times: times + 1 });
  const job = await wake(id);
  setTimeout(() => {
    if (job?.mod.ready()) noteOffers(job);
    else failed(id);
    void writeNote(triesNote(id), null);
    learning.delete(id);
    tell();
  }, LEARNS_IN);
}
const noteOffers = (job: Job) => {
  failures.delete(job.it.id);
  return writeNote(offersNote(job.it.id), { hash: job.it.hash, offers: job.mod.offers() });
};

// Who and where, as each mod may know it.

function meIn(id: string): Person | null {
  const user = getCurrentUser();
  if (!user) return null;
  return { id: personIn(id, user.id), name: may(id, 'profile.basic') === 'yes' ? shownTo(id).name : '', isMe: true };
}
/** Somebody of the open chat, as this mod may know them: without `chat.context` it gets an id and no name. */
export function personAs(id: string, chatId: string, userId: string, name: string): Person {
  if (userId === account()) return meIn(id) ?? { id: personIn(id, userId), name: '', isMe: true };
  const known = may(id, 'chat.context', { chatId }) === 'yes';
  return { id: personIn(id, userId), name: known ? name : '', isMe: false };
}
function chatFor(id: string, chat: Here | null): ChatNow | null {
  if (!chat) return null;
  const known = may(id, 'chat.context', { chatId: chat.id }) === 'yes';
  const mine = account();
  const me = meIn(id);
  return {
    id: chatIn(id, chat.id),
    kind: chat.kind,
    name: known ? chat.name : null,
    members: known ? chat.people.map((p) => (p.id === mine && me ? me : { id: personIn(id, p.id), name: p.name, isMe: p.id === mine })) : me ? [me] : [],
    canSend: chat.canSend,
  };
}
/** Somebody of the open chat, from the id that a mod knows them by. */
export const faceIn = (id: string, person: string) => here?.people.find((p) => personIn(id, p.id) === person);

// What a chat shares.

function logOf(chat: Here): SharedLog {
  let log = logs.get(chat.id);
  if (log) return log;
  const who = account();
  const peer = chat.kind === 'direct' ? chat.people.find((p) => p.id !== who)?.id : undefined;
  log = sharedLog(
    {
      after: async (seq) => {
        const { entries, first } = await listSharedAfter(chat.id, seq);
        return { entries: entries.map((e) => ({ seq: e.seq, sender: e.sender_id, body: e.body, at: Date.parse(e.created_at) || 0 })), first };
      },
      add: async (body) => {
        const { seq, created_at } = await addShared(chat.id, body);
        return { seq, at: Date.parse(created_at) || 0 };
      },
      seal: (text) => encryptForChat(chat.id, text),
      once: () => newKey(getRandomValues),
      open: async (it) => {
        // Like a message read again: messages by the same person, sealed after it, may have been opened before. That each
        // counts once is for the log to see (`once`).
        const text = await decryptMessageContent({ content: it.body, chat_id: chat.id, sender_id: it.sender } as never, who, peer, { history: true });
        return isUnopenedBody(text) || text === it.body ? null : text;
      },
      kept: async () => {
        await writing.get(LOG);
        const { rows, mark } = await listShared(who, chat.id);
        return { list: rows.map((r) => JSON.parse(r.json) as Opened), mark: mark ? (JSON.parse(mark) as Mark) : null };
      },
      keep: (list, from, mark) => void inOrder(LOG, () => saveShared(who, chat.id, list.map((o) => ({ seq: o.seq, id: o.id, json: JSON.stringify(o) })), from, JSON.stringify(mark))),
      later: (f, ms) => void setTimeout(() => logs.get(chat.id) === log && f(), ms),
    },
    (list, opened) => {
      for (const job of jobs.values()) job.follows.get(chat.id)?.it.heard(list, opened);
    },
  );
  logs.set(chat.id, log);
  return log;
}
/** The rows of the logs go to the disk one after the other, whichever chat they are of. */
const LOG = 'logs';

/** Gives a mod what this chat shares: what is on the phone at once, and then what is new. */
function beginShared(job: Job, chat: Here): Promise<void> {
  const was = job.follows.get(chat.id);
  if (was) {
    was.it.settle();
    return was.given;
  }
  if (!job.it.permissions.includes('message.send')) return Promise.resolve();
  const { id } = job.it;
  const who = account();
  const log = logOf(chat);
  const it = follow({
    id,
    me: who,
    log,
    read: async () => {
      const state = await readState(who, chat.id, id);
      return state && { ...(JSON.parse(state.json) as Omit<Worked, 'upto'>), upto: state.upto };
    },
    save: (now) => void inOrder(id, () => saveState(who, chat.id, id, now && { upto: now.upto, json: JSON.stringify({ states: now.states, without: now.without, partial: now.partial }) })),
    give: (list, from, round) => job.mod.shared(chatIn(id, chat.id), list, from, round),
    handOver: () => job.mod.handOver(),
    person: (u) => personIn(id, u),
    mayWrite: () => chat.canSend && jobs.get(id) === job && may(id, 'message.send', { chatId: chat.id }) !== 'no',
    warn: (words) => modLog(id, 'warn', words),
    later: (f, ms) => void setTimeout(f, ms),
  });
  const given = it.begin();
  job.follows.set(chat.id, { it, given });
  void given
    .then(() => log.sync())
    .then(() => it.settle())
    .catch(() => {});
  return given;
}

/** The socket fell and came back: something may have been said meanwhile. */
export function syncShared(chatId: string): void {
  void logs.get(chatId)?.sync().then(() => {
    for (const job of jobs.values()) job.follows.get(chatId)?.it.settle();
  }).catch(() => {});
}
/** From the socket: `chat.shared`. */
export function hearShared(chatId: string, payload: unknown): void {
  const p = payload as { seq?: unknown; sender_id?: unknown; body?: unknown; created_at?: unknown } | null;
  if (typeof p?.seq !== 'number' || typeof p.sender_id !== 'string' || typeof p.body !== 'string') return;
  logs.get(chatId)?.hear({ seq: p.seq, sender: p.sender_id, body: p.body, at: Date.parse(String(p.created_at)) || 0 });
}

// Starting and stopping.

/** The engine of a mod, started if it was resting. Null when it may not run, or does not. */
export function wake(id: string): Promise<Job | null> {
  const job = jobs.get(id);
  const it = installed(id);
  if (job && it?.hash === job.it.hash && !job.mod.over()) {
    soon(job);
    return Promise.resolve(job);
  }
  if (job) end(id);
  let coming = starting.get(id);
  if (!coming) {
    coming = start(id).finally(() => starting.delete(id));
    starting.set(id, coming);
  }
  return coming;
}

async function start(id: string): Promise<Job | null> {
  const it = installed(id);
  const who = account();
  if (!it || it.kind !== 'mod' || stopped(it) || !canRunMods()) return null;
  await goes.get(id);
  // What the last one kept may still be on its way to the disk.
  await writing.get(id);
  const [loaded, kept] = await Promise.all([loadMod(it), listKept(who, id).catch(() => ({}))]);
  // It may have been taken away, or changed for another version, while its files were read.
  if (installed(id)?.hash !== it.hash || stopped(it) || account() !== who) return null;
  if (!loaded) {
    // Its files are missing or are not the ones that were sealed.
    failed(id);
    return null;
  }
  const values: Record<string, unknown> = {};
  const sizes = new Map<string, number>();
  let room = KEPT_MOST;
  for (const [k, json] of Object.entries(kept)) {
    values[k] = JSON.parse(json);
    sizes.set(k, json.length + k.length);
    room -= json.length + k.length;
  }
  const given = new Map<string, string>();
  const chat = here;
  modWoke(id);
  let toldNotShared = false;
  const mod = startMod(
    { ...loaded, kept: values },
    RUNTIME,
    { me: meIn(id), look, grants: it.permissions.filter((p) => may(id, p, chat ? { chatId: chat.id } : {}) !== 'no'), chat: chatFor(id, chat) },
    {
      start: startEngine,
      may: (what, chatRef) => {
        const now = here;
        if (chatRef && (!now || chatIn(id, now.id) !== chatRef)) return Promise.resolve(false);
        return patient(id, () => askGrant(id, what, now ? { chatId: now.id, chatName: now.name } : {}));
      },
      send: async (chatRef, m) => {
        // The person said yes to one chat, and may be in another by now.
        if (!here || chatIn(id, here.id) !== chatRef) throw new Refused('unavailable', 'That chat is not open any more.');
        here.send(m.text, { id, v: it.release, n: it.name, ...(m.type ? { t: m.type, d: m.data ?? null, k: newKey(getRandomValues) } : {}) });
      },
      open: (kind, page, title) => openSurface({ mod: id, name: it.name, kind, what: { page }, title }),
      close: () => closeSurface(id),
      toast: (words, kind) => phone.toast(it.name, words, kind),
      confirm: (q) => patient(id, () => phone.confirm(it.name, q)),
      effect(effect) {
        if (effect.name === 'sound') phone.sound(id, 'play', loaded.address(effect.file), { volume: effect.volume, rate: 1, loop: false });
        else here?.effect(effect, id);
      },
      haptic: phone.haptic,
      sound: (what, file, options) => phone.sound(id, what, given.get(file) ?? loaded.address(file), options),
      insert: (words) => here?.insert(words),
      keep: (key, value) => {
        const json = value === null ? null : JSON.stringify(value);
        const more = (json === null ? 0 : json.length + key.length) - (sizes.get(key) ?? 0);
        if (more > room) return modLog(id, 'error', `"${key}" was not kept: a mod keeps up to 1 MB.`);
        room -= more;
        if (json === null) sizes.delete(key);
        else sizes.set(key, json.length + key.length);
        inOrder(id, () => saveKept(who, id, key, json));
      },
      net: (request) => phone.net(request, it.network),
      photo: () => patient(id, () => phone.photo(given)),
      record: (seconds) => patient(id, () => phone.record(it.name, seconds, given)),
      place: () => patient(id, phone.place),
      sharedAdd: (chatRef, entry) => {
        const now = here;
        const lost = () => mod.sharedLost(chatRef, entry.k);
        if (!now || chatIn(id, now.id) !== chatRef) return lost();
        if (!it.permissions.includes('message.send')) {
          if (!toldNotShared) modLog(id, 'warn', NOT_SHARED);
          toldNotShared = true;
          return lost();
        }
        void (async () => {
          if (!(await patient(id, () => askGrant(id, 'message.send', { chatId: now.id, chatName: now.name })))) return lost();
          job.follows.get(now.id)?.it.settle();
          await logOf(now).add(id, entry);
        })().catch(() => {
          modLog(id, 'warn', 'An action did not reach the others. It was taken back.');
          lost();
          // What was touched goes back to how it was, and without a word that looks like a mod that does not work.
          if (Date.now() - toldLost < TELLS_LOST_EVERY) return;
          toldLost = Date.now();
          phone.notSent(it.name);
        });
      },
      sharedKeep: (chatRef, upto, states, round) => {
        const chatId = [...job.follows.keys()].find((c) => chatIn(id, c) === chatRef);
        if (chatId) job.follows.get(chatId)!.it.keep({ upto, states }, round);
      },
      log: (level, words) => modLog(id, level, words),
    },
  );
  const job: Job = { it, loaded, mod, follows: new Map(), given };
  jobs.set(id, job);
  mod.listen(() => {
    const over = mod.over();
    if (over && over.why !== 'stopped') modLog(id, 'error', overText(over));
    if (over) modRests(id);
    if (over) phone.quiet(id);
    if (over && jobs.get(id) === job) jobs.delete(id);
    if (!over && mod.ready()) noteOffers(job);
    tell();
  });
  soon(job);
  if (chat) void beginShared(job, chat);
  return job;
}

const overText = ({ why, detail }: { why: string; detail: string }): string =>
  why === 'load' ? `It did not start.\n${detail}`
  : why === 'time' ? (detail === 'busy' ? 'Stopped: it never rested. A mod may use up to three quarters of one processor.'
      : detail === 'talk' ? 'Stopped: it changed too much of the screen, too often. A mod may say up to 1 MB a second to the app.'
      : detail === 'app' ? 'Stopped: the app spent too long on what it said. Change less of the screen at a time.'
      : `Stopped: it took more than ${detail} ms.`)
  : why === 'depth' ? 'Stopped: its functions called each other too deep.'
  : detail === 'said' ? 'Stopped: it said something that the app cannot make sense of.'
  : detail === 'full' ? 'Stopped: it did not listen for so long that there was no more room for what it had to be told.'
  : 'Stopped: the engine broke.';

/** How many questions of each mod are in front of the person. */
const waits = new Map<string, number>();
/** Something that the person takes their time over. The mod does not rest meanwhile, or their answer would reach nobody. */
async function patient<T>(id: string, f: () => Promise<T>): Promise<T> {
  waits.set(id, (waits.get(id) ?? 0) + 1);
  try {
    return await f();
  } finally {
    const left = waits.get(id)! - 1;
    if (left) waits.set(id, left);
    else waits.delete(id);
    // It has all of its time from here.
    const job = jobs.get(id);
    if (job) soon(job);
  }
}

/** It rests when nothing of it is on the screen. */
function soon(job: Job): void {
  clearTimeout(job.rest);
  job.rest = setTimeout(() => {
    if (job.mod.views() || waits.has(job.it.id)) return soon(job);
    end(job.it.id);
  }, RESTS_AFTER);
}

function end(id: string): void {
  const job = jobs.get(id);
  if (!job) return;
  jobs.delete(id);
  clearTimeout(job.rest);
  phone.quiet(id);
  if (!job.mod.over()) {
    const gone = new Promise<void>((done) => {
      job.mod.listen(() => job.mod.over() && done());
      setTimeout(done, 1000);
    });
    const mine = gone.finally(() => goes.get(id) === mine && goes.delete(id));
    goes.set(id, mine);
  }
  job.mod.stop();
  modRests(id);
  tell();
}
/** Those that were told to stop and are still handing over what they had. */
const goes = new Map<string, Promise<void>>();

/** What is written of one mod goes to the disk in its order, so that nothing of it comes back after it was wiped. */
const writing = new Map<string, Promise<void>>();
function inOrder(id: string, write: () => Promise<void>): Promise<void> {
  const next = (writing.get(id) ?? Promise.resolve()).then(write).catch(() => {});
  writing.set(id, next);
  void next.then(() => writing.get(id) === next && writing.delete(id));
  return next;
}
/** Ends it, waits for the last word of its engine, and only then does this. */
async function afterwards(id: string, write: () => Promise<void>): Promise<void> {
  end(id);
  await goes.get(id);
  await inOrder(id, write);
}

// The chat that is open.

/** The chat on the screen, or none. The same one again with what changed in it. */
export function setHere(next: Here | null): void {
  const was = here;
  here = next;
  if (next) under.set(next.id, next);
  else under.clear();
  if (!next && was) for (const s of surfaces.filter((x) => x.chat === was.id)) dropSurface(s);
  // A page has its own place under the next chat. A sheet would be over it.
  if (next) for (const s of surfaces.filter((x) => x.kind === 'sheet' && x.chat && x.chat !== next.id)) dropSurface(s);
  for (const job of jobs.values()) {
    job.mod.chat(chatFor(job.it.id, next));
    if (next) void beginShared(job, next);
  }
  if (next && next.id !== was?.id) tell();
}
/** The chats that are open, one over the other. The mods are in the last one, or in the one under it once that closes. */
const under = new Map<string, Here>();
/** A chat that closes after the next one opened says nothing of it. */
export function leaveHere(id: string): void {
  under.delete(id);
  for (const s of surfaces.filter((x) => x.chat === id)) dropSurface(s);
  if (here?.id === id) setHere([...under.values()].at(-1) ?? null);
}
export const modHere = (): Here | null => here;
/** The mods whose engine is running. */
export const awake = (): string[] => [...jobs.keys()];

export function setLook(next: Look): void {
  look = next;
  for (const job of jobs.values()) job.mod.look(next);
}

const SHARED_IN = 1500;
/**
 * The mod, ready for something that the person did in the chat that is open. Before the first time in a chat, what it
 * wants to know of the chat is asked. Null too when the person went to another chat meanwhile: what they did was for this one.
 */
async function ready(id: string): Promise<{ job: Job; chat: Here | null } | null> {
  const from = here?.id;
  const job = await wake(id);
  if (!job) return null;
  const chat = here;
  if (chat?.id !== from) return null;
  if (chat && job.it.permissions.includes('chat.context') && may(id, 'chat.context', { chatId: chat.id }) === 'ask') {
    await patient(id, () => askGrant(id, 'chat.context', { chatId: chat.id, chatName: chat.name }));
    if (here?.id !== from) return null;
    job.mod.chat(chatFor(id, here));
  }
  // What the chat shares is on the disk: with it, a command does not find everything as it was in the beginning.
  if (here) await Promise.race([beginShared(job, here), new Promise((r) => setTimeout(r, SHARED_IN))]);
  return here?.id === from ? { job, chat: here } : null;
}

export async function runCommand(id: string, name: string, words: string, options: Record<string, unknown>): Promise<void> {
  const it = await ready(id);
  it?.job.mod.command(name, words, it.chat ? people(id, it.chat, options) : {});
}
/** A person that was picked goes as this mod knows them. */
const people = (id: string, chat: Here, options: Record<string, unknown>): Record<string, unknown> =>
  Object.fromEntries(
    Object.entries(options).map(([k, v]) => {
      const user = (v as { userId?: unknown } | null)?.userId;
      const person = typeof user === 'string' ? chat.people.find((p) => p.id === user) : undefined;
      // One that was picked by the person for this mod goes with its name.
      return [k, person ? { ...personAs(id, chat.id, person.id, person.name), name: person.name } : v];
    }),
  );
export async function pressButton(id: string, button: string): Promise<void> {
  (await ready(id))?.job.mod.button(button);
}
export async function runAction(id: string, action: string, m: { id: string; text: string; senderId: string; senderName: string; at: number; mine: boolean }): Promise<void> {
  const it = may(id, 'message.selected') === 'yes' ? await ready(id) : null;
  if (it?.chat) it.job.mod.action(action, { id: messageIn(id, it.chat.id, m.id), text: m.text, from: personAs(id, it.chat.id, m.senderId, m.senderName), at: m.at, mine: m.mine });
}

/** What this person wrote, after the mods that may change it. */
export async function composed(words: string): Promise<string> {
  let now = words;
  for (const o of offering) {
    if (!o.offers.transforms || may(o.id, 'message.compose') !== 'yes') continue;
    const job = await wake(o.id);
    if (job) now = (await job.mod.compose(now)) || now;
  }
  return now;
}
export const composes = (): boolean => offering.some((o) => o.offers.transforms && may(o.id, 'message.compose') === 'yes');

/** Only its words, with no accents, so that "Parabéns!" is "parabens". */
const folded = (words: string) => words.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^\p{L}\p{N}\p{Extended_Pictographic}]+/gu, ' ').trim();
/** A message that has just come, or was just sent: the effects of words, and the types that want to know. */
export function heardMessage(m: { text: string; senderId: string; senderName: string; at: number; mine: boolean; mod?: ModRef }): void {
  if (m.mod?.t) {
    const { id, t: type, d: data, k = '' } = m.mod;
    const chat = here?.id;
    if (chat && modOffering(id)?.offers.types.includes(type))
      void wake(id).then((job) => job?.mod.receive({ id: k, type, data, from: personAs(id, chat, m.senderId, m.senderName), mine: m.mine, at: m.at }));
    return;
  }
  const said = ` ${folded(m.text)} `;
  for (const o of offering)
    for (const { words, effect } of o.offers.words)
      if (effect.name !== 'sound' && words.some((w) => said.includes(` ${folded(w)} `)) && may(o.id, 'chat.effects') === 'yes') return here?.effect(effect, o.id);
}

// Pages and sheets.

export type Surface = { key: number; mod: string; name: string; kind: 'screen' | 'sheet'; what: What; title?: string; chat: string | null };
let surfaces: readonly Surface[] = [];
let made = 0;
const surfaceEars = new Set<() => void>();
const tellSurfaces = () => surfaceEars.forEach((f) => f());

function openSurface({ title, ...it }: Omit<Surface, 'key' | 'chat'>): void {
  // The name of the mod is always there. A title that says the same says nothing.
  const s: Surface = { ...it, ...(title && title !== it.name ? { title } : {}), key: ++made, chat: here?.id ?? null };
  surfaces = [...surfaces, s];
  if (s.kind === 'screen') phone.openPage(s.key);
  tellSurfaces();
}
/** A page that a mod keeps in the app: from the list of mods, or from its page in the gallery. */
export const openScreenOf = (id: string, screen: string, title: string): void => openSurface({ mod: id, name: installed(id)?.name ?? '', kind: 'screen', what: { screen }, title });

export function dropSurface(s: Surface): void {
  if (!surfaces.includes(s)) return;
  surfaces = surfaces.filter((x) => x !== s);
  // The music of a page goes with it, though a message of the mod may keep its engine at work.
  if (!surfaces.some((x) => x.mod === s.mod)) phone.quiet(s.mod);
  tellSurfaces();
}
function closeSurface(id: string): void {
  const s = surfaces.findLast((x) => x.mod === id);
  if (s) dropSurface(s);
}
export const surfacesNow = (): readonly Surface[] => surfaces;
export const useSurfaces = (): readonly Surface[] =>
  useSyncExternalStore(
    (f) => {
      surfaceEars.add(f);
      return () => void surfaceEars.delete(f);
    },
    () => surfaces,
    () => surfaces,
  );

// For whoever draws.

export const modJob = (id: string): { mod: Mod; address: (file: string) => string | undefined } | null => {
  const job = jobs.get(id);
  return job ? { mod: job.mod, address: (file) => job.given.get(file) ?? job.loaded.address(file) } : null;
};
export const modHealth = (id: string): { memory: number; busy: number } | null => {
  const job = jobs.get(id);
  return job ? { memory: job.mod.held(), busy: job.mod.busy() } : null;
};

// The life of the app.

/** What "Open" does in the gallery: the first of its pages, when it has any. */
const opener: Opener = {
  has: (id) => !!modOffering(id)?.offers.screens.length,
  open: (id) => {
    const [first] = modOffering(id)?.offers.screens ?? [];
    if (first) openScreenOf(id, first.id, first.title[look.lang]);
  },
  listen,
};

/** For whoever is signed in. Returns how to stop it. */
export function startMods(): () => void {
  opensWith('mod', opener);
  keepsFor('mod', {
    size: async (id) => Object.values(await listKept(account(), id)).reduce((n, json) => n + json.length, 0),
    all: async (id) => Object.fromEntries(Object.entries(await listKept(account(), id)).map(([k, json]) => [k, JSON.parse(json) as unknown])),
    empty: (id) => afterwards(id, () => dropKept(account(), id)),
    drop: async (id) => {
      const who = account();
      await afterwards(id, () => inOrder(LOG, () => dropMod(who, id)));
      // What a chat shares has one order for all of its mods, so without what was of this one it is asked for again.
      for (const [chatId, log] of [...logs]) {
        if (!log.of(id).length) continue;
        logs.delete(chatId);
        for (const job of jobs.values()) job.follows.delete(chatId);
      }
      if (here) for (const job of jobs.values()) void beginShared(job, here);
    },
  });
  // What each one offers is in the notes, so those come first.
  void loadNotes().then(loadInstalled).then(tell);
  const offs = [
    onInstalled(tell),
    onRunning(() => {
      for (const job of [...jobs.values()]) {
        const it = installed(job.it.id);
        if (!it || stopped(it)) end(job.it.id);
      }
      tell();
    }),
    onTakenBack(({ id, permission }) => {
      // What it was given stays in its memory, so it begins anew without it.
      if (!permission || permission === 'chat.context' || permission === 'profile.basic') end(id);
      if (!permission) writeNote(offersNote(id), null);
    }),
  ];
  return () => {
    offs.forEach((off) => off());
    for (const id of [...jobs.keys()]) end(id);
  };
}

/** Sign-out. */
export async function resetMods(): Promise<void> {
  for (const id of [...jobs.keys()]) end(id);
  surfaces = [];
  here = null;
  under.clear();
  logs.clear();
  failures.clear();
  offering = NONE;
  forgetLoaded();
  clearModLines();
  tellSurfaces();
  // What they were still handing over goes with the rest.
  await Promise.all(goes.values());
  await Promise.all(writing.values());
  await wipeMods().catch(() => {});
}
