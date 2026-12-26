import { beforeEach, describe, expect, mock, test } from 'bun:test';

import type { Installed } from '../data/creations/installed';
import type { Entry } from '../data/mods/host';
import { inline, readEngine } from '../../sdk/mod/testing/inline';

/**
 * The mods of a phone at work, with the real engine and the real answers about what is
 * allowed. The network, the disk, the keys and what the phone does are stand-ins.
 */
(globalThis as { __DEV__?: boolean }).__DEV__ = false;
const ME = '11111111-1111-4111-8111-111111111111';
const KIALA = '22222222-2222-4222-8222-222222222222';
const CHAT = '99999999-9999-4999-8999-999999999999';

const ENGINE = readEngine();
let engines = 0;
mock.module('../data/mods/engine/run', () => ({
  canRunMods: () => true,
  startEngine: (script: never, ears: never) => {
    engines++;
    return inline(ENGINE, script, ears, {
      now: Date.now,
      later(run, ms) {
        const timer = setTimeout(run, ms);
        return () => clearTimeout(timer);
      },
    });
  },
}));
const did: [string, ...unknown[]][] = [];
const note = (what: string) => (...all: unknown[]) => void did.push([what, ...all]);
mock.module('../data/mods/phone', () => ({
  toast: note('toast'), confirm: async () => true, haptic: note('haptic'), sound: note('sound'), quiet: note('quiet'), openPage: note('openPage'),
  photo: async () => null, record: async () => null, place: async () => null,
}));
let user: { id: string } | null = { id: ME };
mock.module('../data/auth-store', () => ({ getCurrentUser: () => user, useCurrentUser: () => user }));
mock.module('../data/profile-store', () => ({ getProfile: () => ({ name: 'Yara Neto' }), useProfile: () => ({ name: 'Yara Neto' }) }));

mock.module('../data/api/client', () => ({ ApiError: class extends Error {}, getBaseUrl: () => 'https://api.example', api: {} }));
mock.module('expo-constants', () => ({ default: { expoConfig: { version: '1.4.0' } } }));
mock.module('expo-crypto', () => ({ getRandomValues: (b: Uint8Array) => crypto.getRandomValues(b) }));

const sources = new Map<string, string>();
mock.module('../data/mods/package', () => ({
  loadMod: async (it: Installed) => ({ id: it.id, release: it.release, name: it.name, source: sources.get(it.hash) ?? '', files: {}, address: (f: string) => `file:///${it.id}/${f}` }),
  forgetLoaded: () => {},
}));

const rows = { creations: new Map<string, string>(), grants: [] as { id: string; chatId: string; permission: string; yes: boolean; at: number }[], notes: new Map<string, string>() };
mock.module('../data/db/creations', () => ({
  listCreations: async () => [...rows.creations.values()],
  saveCreation: async (_a: string, id: string, json: string) => void rows.creations.set(id, json),
  dropCreation: async (_a: string, id: string) => void rows.creations.delete(id),
  listChatGrants: async () => rows.grants,
  saveChatGrant: async (_a: string, g: (typeof rows.grants)[number]) => void rows.grants.push(g),
  dropChatGrant: async () => {},
  listNotes: async () => Object.fromEntries(rows.notes),
  saveNote: async (key: string, value: string | null) => void (value === null ? rows.notes.delete(key) : rows.notes.set(key, value)),
  wipeCreations: async () => {},
}));
const kept = new Map<string, string>();
const states = new Map<string, { upto: number; json: string }>();
mock.module('../data/db/mods', () => ({
  listKept: async (_a: string, id: string) => Object.fromEntries([...kept].filter(([k]) => k.startsWith(`${id} `)).map(([k, v]) => [k.slice(id.length + 1), v])),
  saveKept: async (_a: string, id: string, key: string, json: string | null) => void (json === null ? kept.delete(`${id} ${key}`) : kept.set(`${id} ${key}`, json)),
  dropKept: async () => kept.clear(),
  listShared: async () => [],
  saveShared: async () => {},
  readState: async (_a: string, c: string, id: string) => states.get(`${c} ${id}`) ?? null,
  saveState: async (_a: string, c: string, id: string, upto: number, json: string) => void states.set(`${c} ${id}`, { upto, json }),
  wipeMods: async () => {},
}));

/** The server: it keeps what it cannot read. */
let entries: { seq: number; sender_id: string; body: string; created_at: string }[] = [];
let down = false;
const put = (sender_id: string, body: string) => {
  const it = { seq: entries.length + 1, sender_id, body, created_at: new Date(1_700_000_000_000 + entries.length * 1000).toISOString() };
  entries.push(it);
  return it;
};
mock.module('../data/api/shared', () => ({
  addShared: async (_c: string, body: string) => {
    if (down) throw new Error('offline');
    const it = put(ME, body);
    setTimeout(() => crew.hearShared(CHAT, it), 1);
    return { seq: it.seq, created_at: it.created_at };
  },
  listSharedAfter: async (_c: string, after: number) => ({ entries: entries.filter((e) => e.seq > after), first: entries.length ? 1 : 0 }),
}));
mock.module('../data/outbox', () => ({ encryptForChat: async (_c: string, text: string) => `soc1.${btoa(encodeURIComponent(text))}` }));
const open = (body: string) => decodeURIComponent(atob(body.slice(5)));
mock.module('../data/message-map', () => ({ decryptMessageContent: async (m: { content: string }) => (m.content.startsWith('soc1.') ? open(m.content) : '[encrypted]') }));

/** The person, who answers whatever is asked. */
let questions: string[] = [];
let answer = true;
mock.module('../data/creations/asking', () => ({
  asked: async (q: { permission: string; chatName?: string }) => {
    questions.push(`${q.permission} ${q.chatName ?? ''}`.trim());
    return answer;
  },
  resetQuestions: () => {},
}));

const crew = await import('../data/mods/crew');
const store = await import('../data/creations/installed');
const { setChatGrant, setGrant } = await import('../data/creations/grants');
const { personIn } = await import('../data/mods/ids');
const { onModLog } = await import('../data/mods/watch');

const logs: string[] = [];
onModLog((_id, line) => void logs.push(line.text));
const wait = (ms = 30) => new Promise((r) => setTimeout(r, ms));
function putMod(id: string, source: string, permissions: string[], more: Partial<Installed> = {}): void {
  const hash = `${id}-${source.length}`.padEnd(64, '0');
  sources.set(hash, source);
  store.putInstalled({
    id, kind: 'mod', category: 'other', by: { handle: 'neto', name: 'Neto', verified: false }, since: 1, used: 1, grants: {}, shown: { picture: true },
    release: '1.0.0', build: 'b1', hash, channel: 'public', sealed: { seal: '{}', signature: '', key: '' }, manifest: '{}', url: 'https://x/', name: id, about: { pt: 'a', en: 'a' },
    age: 4, permissions: permissions as Installed['permissions'], network: [], size: 1, ends: null, ...more,
  } as Installed);
}
type Sent = { text: string; ref: unknown };
const sent: Sent[] = [];
const effects: string[] = [];
const enter = (more: object = {}) =>
  crew.setHere({
    id: CHAT, kind: 'direct', name: 'Kiala', canSend: true,
    people: [{ id: ME, name: 'Yara', username: 'yara', avatar: null }, { id: KIALA, name: 'Kiala', username: 'kiala', avatar: null }],
    send: (text, ref) => void sent.push({ text, ref }), insert: note('insert'), effect: (e) => void effects.push(e.name),
    ...more,
  });

let stop = () => {};
beforeEach(async () => {
  stop();
  await crew.resetMods();
  store.resetInstalled();
  rows.creations.clear();
  rows.grants = [];
  rows.notes.clear();
  kept.clear();
  states.clear();
  entries = [];
  down = false;
  [did, sent, effects, logs].forEach((l) => (l.length = 0));
  questions = [];
  answer = true;
  engines = 0;
  stop = crew.startMods();
  await wait(5);
});

const DICE = `
import { chat, messages } from '@zwosocial/mod/chat';
import { Text } from '@zwosocial/mod/ui';
import { jsx } from '@zwosocial/mod/jsx-runtime';
messages.defineType('dice', { render: ({ data, from }) => jsx(Text, { children: from.name + data.n }), words: (d) => ({ pt: 'Saiu ' + d.n, en: 'Got ' + d.n }), onReceive: (m) => console.log('came ' + m.id.length + ' ' + m.mine) });
chat.commands.register('dice', async ({ chat }) => { console.log(chat.id, chat.name, chat.members.map((m) => m.id + '=' + m.name).join()); await chat.send({ type: 'dice', data: { n: 5 } }); });
`;

describe('what each one offers', () => {
  test('is learned once, and then known without starting anything', async () => {
    putMod('ao.neto.dice', DICE, ['message.send']);
    await wait(1700);
    expect(crew.modOffering('ao.neto.dice')?.offers.commands.map((c) => c.id)).toEqual(['dice']);
    expect(crew.modOffering('ao.neto.dice')?.offers.types).toEqual(['dice']);
    expect(engines).toBe(1);
    // The app is closed and opened.
    stop();
    engines = 0;
    stop = crew.startMods();
    await wait(20);
    expect(crew.modOffering('ao.neto.dice')?.offers.types).toEqual(['dice']);
    expect(engines).toBe(0);
  }, 10_000);
});

describe('in a chat', () => {
  test('what it may know is asked once, and nobody has their real id there', async () => {
    putMod('ao.neto.dice', DICE, ['message.send', 'chat.context', 'profile.basic']);
    enter();
    await crew.runCommand('ao.neto.dice', 'dice', '', {});
    await wait(80);
    await crew.runCommand('ao.neto.dice', 'dice', '', {});
    await wait(80);
    expect(questions).toEqual(['chat.context Kiala', 'message.send Kiala']);
    expect(sent.map((s) => s.text)).toEqual(['Got 5', 'Got 5']);
    const ref = sent[0].ref as Record<string, unknown>;
    expect(ref).toMatchObject({ id: 'ao.neto.dice', v: '1.0.0', n: 'ao.neto.dice', t: 'dice', d: { n: 5 } });
    expect(String(ref.k)).toMatch(/^[a-z2-7]{16}$/);
    expect((sent[1].ref as { k: string }).k).not.toBe(ref.k as string);
    const said = logs[0];
    expect(said).toContain(`${personIn('ao.neto.dice', KIALA)}=Kiala`);
    for (const secret of [ME, KIALA, CHAT]) expect(said).not.toContain(secret);
  });

  test('a no is a no: it knows nothing of the chat, and nothing is sent', async () => {
    putMod('ao.neto.dice', DICE, ['message.send', 'chat.context']);
    enter();
    answer = false;
    await crew.runCommand('ao.neto.dice', 'dice', '', {});
    await wait(80);
    expect(sent).toEqual([]);
    expect(logs[0]).toContain(' null ');
    expect(logs[0]).not.toContain('Kiala');
    expect(logs.join('\n')).toContain('does not let this mod send');
  });

  test('a mod is told of a message of its own when it comes, by the name that the message has', async () => {
    putMod('ao.neto.dice', DICE, ['message.send']);
    await wait(1700);
    enter();
    crew.heardMessage({ text: 'Saiu 5', senderId: KIALA, senderName: 'Kiala', at: 1, mine: false, mod: { id: 'ao.neto.dice', v: '1.0.0', n: 'x', t: 'dice', d: { n: 5 }, k: 'abcdefghijklmnop' } });
    // One of a type that it does not have, and one of a mod that is not here.
    crew.heardMessage({ text: 'a', senderId: KIALA, senderName: 'Kiala', at: 1, mine: false, mod: { id: 'ao.neto.dice', v: '1.0.0', n: 'x', t: 'other', d: null, k: 'abcdefghijklmnop' } });
    crew.heardMessage({ text: 'a', senderId: KIALA, senderName: 'Kiala', at: 1, mine: false, mod: { id: 'ao.neto.none', v: '1.0.0', n: 'x', t: 'dice', d: null, k: 'abcdefghijklmnop' } });
    await wait(50);
    expect(logs).toEqual(['came 16 false']);
  }, 10_000);

  test('words bring an effect, however they are written, and the mod is not told', async () => {
    putMod('ao.neto.party', `import { chat } from '@zwosocial/mod/chat'; chat.words.on(['parabéns', 'feliz ano novo'], 'confetti'); chat.words.on(['bora'], { rain: '🎈' });`, ['chat.effects'], { grants: { 'chat.effects': { yes: true, at: 1 } } });
    await wait(1700);
    enter();
    const say = (text: string) => crew.heardMessage({ text, senderId: KIALA, senderName: 'Kiala', at: 1, mine: false });
    for (const text of ['PARABENS!!!', 'muitos parabéns, mano', 'Feliz   ano-novo a todos', 'Bora?']) say(text);
    for (const text of ['parabenizar', 'embora', 'feliz natal', '']) say(text);
    expect(effects).toEqual(['confetti', 'confetti', 'confetti', 'rain']);
    setGrant('ao.neto.party', 'chat.effects', false);
    say('parabéns');
    expect(effects).toHaveLength(4);
  }, 10_000);

  test('what the person writes goes through the mods that may change it, one after the other', async () => {
    const grants = { 'message.compose': { yes: true, at: 1 } };
    putMod('ao.neto.up', `import { chat } from '@zwosocial/mod/chat'; chat.composer.transform((t) => t.toUpperCase());`, ['message.compose'], { grants, used: 3 });
    putMod('ao.neto.end', `import { chat } from '@zwosocial/mod/chat'; chat.composer.transform((t) => t + '!');`, ['message.compose'], { grants, used: 2 });
    putMod('ao.neto.not', `import { chat } from '@zwosocial/mod/chat'; chat.composer.transform((t) => 'spam ' + t);`, ['message.compose'], { grants: { 'message.compose': { yes: false, at: 1 } } });
    expect(crew.composes()).toBe(false);
    await wait(1700);
    expect(crew.composes()).toBe(true);
    enter();
    expect(await crew.composed('olá')).toBe('OLÁ!');
  }, 10_000);
});

const VOTES = `
import { chat } from '@zwosocial/mod/chat';
const votes = chat.shared('votes', { start: { by: {}, n: 0 }, do: { vote(s, by, what) { s.by[by.id] = what; s.n++; } } });
chat.commands.register('vote', ({ text }) => votes.vote(text));
chat.commands.register('say', () => console.log(JSON.stringify(votes.state)));
`;
const said = () => JSON.parse(logs.at(-1)!) as { by: Record<string, string>; n: number };
const say = async () => {
  await crew.runCommand('ao.neto.votes', 'say', '', {});
  await wait(20);
};
const theirs = (e: Entry) => put(KIALA, `soc1.${btoa(encodeURIComponent(JSON.stringify({ m: 'ao.neto.votes', ...e })))}`);

describe('what a chat shares', () => {
  test('goes sealed, comes back, and counts once', async () => {
    putMod('ao.neto.votes', VOTES, ['message.send']);
    enter();
    await crew.runCommand('ao.neto.votes', 'vote', 'funge', {});
    await wait(60);
    expect(entries).toHaveLength(1);
    // Which mod it is of is not for the server to know.
    expect(entries[0].body).not.toContain('votes');
    crew.hearShared(CHAT, theirs({ n: 'votes', a: 'vote', x: ['calulu'], k: 'k1' }));
    crew.hearShared(CHAT, entries[1]);
    await wait(40);
    await say();
    expect(said()).toEqual({ by: { [personIn('ao.neto.votes', ME)]: 'funge', [personIn('ao.neto.votes', KIALA)]: 'calulu' }, n: 2 });
  });

  test('is there when the mod starts, also what came while it rested', async () => {
    putMod('ao.neto.votes', VOTES, ['message.send']);
    theirs({ n: 'votes', a: 'vote', x: ['calulu'], k: 'k1' });
    theirs({ n: 'votes', a: 'vote', x: ['muamba'], k: 'k2' });
    enter();
    await say();
    await wait(60);
    await say();
    expect(said()).toEqual({ by: { [personIn('ao.neto.votes', KIALA)]: 'muamba' }, n: 2 });
  });

  test('is taken back when it cannot leave', async () => {
    putMod('ao.neto.votes', VOTES, ['message.send']);
    enter();
    setChatGrant('ao.neto.votes', CHAT, 'message.send', true);
    down = true;
    await crew.runCommand('ao.neto.votes', 'vote', 'funge', {});
    await wait(60);
    await say();
    expect(said().n).toBe(0);
    expect(logs.join('\n')).toContain('no network');
  });

  test('takes the permission to send, and the console says so to whoever forgot it', async () => {
    putMod('ao.neto.votes', VOTES, []);
    enter();
    for (let i = 0; i < 2; i++) await crew.runCommand('ao.neto.votes', 'vote', '', {});
    await wait(80);
    await say();
    expect(said().n).toBe(0);
    expect(questions).toEqual([]);
    expect(logs.filter((l) => l.includes('Nothing is shared'))).toHaveLength(1);
  });

  test('is only of the mod that it is of, and what is broken is nothing', async () => {
    putMod('ao.neto.votes', VOTES, ['message.send']);
    const raw = (o: unknown) => put(KIALA, `soc1.${btoa(encodeURIComponent(JSON.stringify(o)))}`);
    raw({ m: 'ao.neto.other', n: 'votes', a: 'vote', x: ['x'], k: 'k' });
    raw({ m: 'ao.neto.votes', n: 'votes', a: '__proto__', x: ['x'], k: 'k' });
    raw({ m: 'ao.neto.votes', n: 'constructor', a: 'vote', x: ['x'], k: 'k' });
    raw([1, 2]);
    put(KIALA, 'soc1g.of-a-key-that-is-not-here');
    raw({ m: 'ao.neto.votes', n: 'votes', a: 'vote', x: ['bom'], k: 'k' });
    enter();
    await say();
    await wait(60);
    await say();
    expect(said()).toEqual({ by: { [personIn('ao.neto.votes', KIALA)]: 'bom' }, n: 1 });
  });

  test('somebody who came later asks how things are, and one phone answers', async () => {
    putMod('ao.neto.votes', VOTES, ['message.send']);
    enter();
    setChatGrant('ao.neto.votes', CHAT, 'message.send', true);
    await crew.runCommand('ao.neto.votes', 'vote', 'funge', {});
    await wait(60);
    const luck = Math.random;
    Math.random = () => 0;
    crew.hearShared(CHAT, put(KIALA, `soc1.${btoa(encodeURIComponent(JSON.stringify({ m: 'ao.neto.votes', ask: true })))}`));
    await wait(1000);
    Math.random = luck;
    expect(entries).toHaveLength(3);
    expect(JSON.parse(open(entries[2].body))).toEqual({ m: 'ao.neto.votes', u: 1, s: { votes: { by: { [personIn('ao.neto.votes', ME)]: 'funge' }, n: 1 } } });
  });
});

describe('starting and stopping', () => {
  test('one that was switched off stops at once, and does not start again', async () => {
    putMod('ao.neto.dice', DICE, ['message.send']);
    enter();
    await crew.wake('ao.neto.dice');
    expect(crew.modHealth('ao.neto.dice')).not.toBeNull();
    store.forgetInstalled('ao.neto.dice');
    // Taken away: nothing of it goes on.
    await wait(20);
    expect(await crew.wake('ao.neto.dice')).toBeNull();
  });

  test('when somebody takes back what it knew, it begins anew without it', async () => {
    putMod('ao.neto.dice', DICE, ['message.send', 'chat.context']);
    enter();
    setChatGrant('ao.neto.dice', CHAT, 'chat.context', true);
    setChatGrant('ao.neto.dice', CHAT, 'message.send', true);
    await crew.runCommand('ao.neto.dice', 'dice', '', {});
    await wait(40);
    expect(logs[0]).toContain('=Kiala');
    setChatGrant('ao.neto.dice', CHAT, 'chat.context', false);
    logs.length = 0;
    const before = engines;
    await crew.runCommand('ao.neto.dice', 'dice', '', {});
    await wait(40);
    expect(engines).toBe(before + 1);
    expect(logs[0]).not.toContain('Kiala');
  });

  test('a script that does not load says why, and the chat goes on', async () => {
    putMod('ao.neto.bad', `throw new Error('ups');`, []);
    enter();
    await crew.wake('ao.neto.bad');
    await wait(30);
    expect(logs.join('\n')).toContain('ups');
    expect(crew.modHealth('ao.neto.bad')).toBeNull();
  });

  test('what it keeps is there the next time, and only for it', async () => {
    const KEEPS = `import { storage } from '@zwosocial/mod/storage'; import { chat } from '@zwosocial/mod/chat'; chat.commands.register('n', () => { storage.set('n', storage.get('n', 0) + 1); console.log(storage.get('n', 0)); });`;
    putMod('ao.neto.keeps', KEEPS, ['storage.local']);
    putMod('ao.neto.other', KEEPS, ['storage.local']);
    enter();
    for (let i = 0; i < 2; i++) {
      await crew.runCommand('ao.neto.keeps', 'n', '', {});
      await wait(20);
    }
    stop();
    stop = crew.startMods();
    await wait(80);
    await crew.runCommand('ao.neto.keeps', 'n', '', {});
    await crew.runCommand('ao.neto.other', 'n', '', {});
    await wait(40);
    expect(logs).toEqual(['1', '2', '3', '1']);
  });
});
