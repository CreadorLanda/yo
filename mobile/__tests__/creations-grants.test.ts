import { beforeEach, describe, expect, mock, test } from 'bun:test';

import type { Installed } from '../data/creations/installed';
import { db, phone, signed, who } from './support/phone';

(globalThis as { __DEV__?: boolean }).__DEV__ = false;
phone();
mock.module('../data/creations/off-list', () => ({
  offList: () => off,
  onOffList: (l: () => void) => (ears.add(l), () => void ears.delete(l)),
}));
let off: { seq: number; at: number; items: { id: string; build: string; reason: string }[] } | null = null;
const ears = new Set<() => void>();

const store = await import('../data/creations/installed');
const { may, ask, forgetRefusals, setGrant, setChatGrant, onTakenBack, shownTo, setShown } = await import('../data/creations/grants');
const { answered, nextQuestion } = await import('../data/creations/asking');
const { sayYear, forgetAge } = await import('../data/creations/age-store');
const { turnDevMode, allowTests, forgetDevMode } = await import('../data/creations/dev-mode');
const { stopOfId, onRunning } = await import('../data/creations/running');
const { wipeNotes, loadNotes } = await import('../data/creations/notes');

const it = (more: Partial<Installed> = {}): Installed => ({
  id: 'ao.exemplo.abanar', kind: 'mod', category: 'messages', by: { handle: 'exemplo', name: 'Exemplo', verified: false }, since: 1, used: 1,
  release: '1.0.0', build: 'build-0001', hash: 'a'.repeat(64), channel: 'public', sealed: { seal: '{}', signature: `${'A'.repeat(86)}==`, key: '00000000' }, manifest: '{}',
  url: 'https://api.example/m/x/', name: 'Abanar', about: { pt: 'x', en: 'x' }, age: 4, size: 1, ends: null, network: ['a.ao'],
  permissions: ['profile.basic', 'storage.local', 'network', 'chat.context', 'message.send', 'message.selected', 'chat.effects', 'media.camera'],
  grants: { 'profile.basic': { yes: true, at: 1 }, network: { yes: false, at: 1 }, 'chat.effects': { yes: true, at: 1 } }, shown: { picture: true }, ...more,
});
const id = 'ao.exemplo.abanar';
const here = { chatId: 'c1' };

/** Answers the question that is on the screen, as the sheet does. */
const { useQuestion: _hook, ...asking } = await import('../data/creations/asking');
const answer = async (said: unknown) => {
  await Promise.resolve();
  const key = ++keys;
  answered(key, said);
  nextQuestion(key);
};
let keys = 0;

beforeEach(async () => {
  asking.resetQuestions();
  store.resetInstalled();
  await wipeNotes();
  forgetAge();
  forgetDevMode();
  off = null;
  db.broken = false;
  signed.in = true;
  who.id = 'ana';
  await loadNotes();
  await store.loadInstalled();
  store.putInstalled(it());
});

describe('may', () => {
  test('what was never asked for, or is of nobody, is no', () => {
    expect(may(id, 'message.compose')).toBe('no');
    expect(may('ao.exemplo.nada', 'profile.basic')).toBe('no');
    expect(may(id, 'chat.read' as never)).toBe('no');
    expect(may(id, 'toString' as never)).toBe('no');
  });
  test('each is asked when the contract says', () => {
    expect(may(id, 'storage.local')).toBe('yes');
    expect(may(id, 'message.selected')).toBe('yes');
    expect(may(id, 'chat.effects')).toBe('yes');
    expect(may(id, 'network')).toBe('no');
    expect(may(id, 'media.camera')).toBe('ask');
    expect(may(id, 'message.send', here)).toBe('ask');
    // With no chat to speak of there is nobody to ask about.
    expect(may(id, 'message.send')).toBe('no');
  });
  test('ours are part of the app', () => {
    expect(may('papagaio', 'profile.basic')).toBe('yes');
    expect(may('papagaio', 'rooms')).toBe('yes');
    expect(may('papagaio', 'share')).toBe('ask');
  });
});

describe('asking', () => {
  test('a yes in one chat is for that chat, and is there the next time the app opens', async () => {
    const said = ask(id, 'message.send', here);
    await answer(true);
    expect(await said).toBe(true);
    expect(may(id, 'message.send', here)).toBe('yes');
    expect(may(id, 'message.send', { chatId: 'c2' })).toBe('ask');
    expect(may(id, 'chat.context', here)).toBe('ask');
    store.resetInstalled();
    await store.loadInstalled();
    expect(may(id, 'message.send', here)).toBe('yes');
  });
  test('a no is kept, and is not asked again', async () => {
    const said = ask(id, 'message.send', here);
    await answer(false);
    expect(await said).toBe(false);
    expect(await ask(id, 'message.send', here)).toBe(false);
    expect(may(id, 'message.send', here)).toBe('no');
    // Only the person takes it back.
    setChatGrant(id, 'c1', 'message.send', null);
    expect(may(id, 'message.send', here)).toBe('ask');
  });
  test('closed with no answer, nothing is kept', async () => {
    const said = ask(id, 'chat.context', here);
    await answer(null);
    expect(await said).toBe(false);
    expect(may(id, 'chat.context', here)).toBe('ask');
  });
  test('the camera is asked every time, and one that insists rests', async () => {
    const said = ask(id, 'media.camera');
    await answer(true);
    expect(await said).toBe(true);
    expect(may(id, 'media.camera')).toBe('ask');
    const again = ask(id, 'media.camera');
    await answer(false);
    expect(await again).toBe(false);
    expect(may(id, 'media.camera')).toBe('no');
    expect(await ask(id, 'media.camera')).toBe(false);
    // Whoever signs in next said no to nothing.
    forgetRefusals();
    expect(may(id, 'media.camera')).toBe('ask');
  });
  test('the same thing asked twice at once is one question', async () => {
    const both = [ask(id, 'chat.context', here), ask(id, 'chat.context', here)];
    await answer(true);
    expect(await Promise.all(both)).toEqual([true, true]);
  });
  test('switched off while the question was up, a yes is worth nothing', async () => {
    const said = ask(id, 'message.send', here);
    off = { seq: 1, at: 1, items: [{ id, build: '*', reason: 'x' }] };
    await answer(true);
    expect(await said).toBe(false);
  });
});

describe('taking back', () => {
  test('holds at once, and is told to whatever is running', () => {
    const taken: unknown[] = [];
    const stop = onTakenBack((t) => taken.push(t));
    setGrant(id, 'chat.effects', false);
    expect(may(id, 'chat.effects')).toBe('no');
    setGrant(id, 'chat.effects', false);
    setChatGrant(id, 'c1', 'message.send', true);
    setChatGrant(id, 'c1', 'message.send', false);
    setGrant(id, 'network', true);
    stop();
    setGrant(id, 'network', false);
    expect(taken).toEqual([{ id, permission: 'chat.effects' }, { id, permission: 'message.send', chatId: 'c1' }]);
  });
});

describe('what may not run at all', () => {
  test('is told no to everything, and is told apart by why', () => {
    off = { seq: 1, at: 1, items: [{ id, build: 'build-0001', reason: 'Pedia o PIN.' }] };
    expect(stopOfId(id)).toEqual({ why: 'off', reason: 'Pedia o PIN.' });
    for (const p of ['storage.local', 'chat.effects', 'message.selected', 'profile.basic'] as const) expect(may(id, p)).toBe('no');
    off = { seq: 2, at: 1, items: [{ id, build: 'another-build', reason: '' }] };
    expect(stopOfId(id)).toBeNull();
    expect(stopOfId('ao.exemplo.nada')).toBeUndefined();
  });
  test('one that its creator took back is not said to be off by us', () => {
    allowTests(true);
    store.putInstalled(it({ channel: 'beta', ends: Date.now() + 86_400_000 }));
    off = { seq: 1, at: 1, items: [{ id, build: 'build-0001', reason: 'withdrawn' }] };
    ears.forEach((l) => l());
    expect(stopOfId(id)).toEqual({ why: 'withdrawn' });
    off = { seq: 2, at: 2, items: [{ id, build: '*', reason: 'Copia outro mod' }] };
    ears.forEach((l) => l());
    expect(stopOfId(id)).toEqual({ why: 'off', reason: 'Copia outro mod' });
  });

  test('above the age somebody says, once they say it', () => {
    store.putInstalled(it({ age: 16 }));
    expect(stopOfId(id)).toBeNull();
    sayYear(new Date().getFullYear() - 12);
    expect(stopOfId(id)).toEqual({ why: 'age' });
    expect(may(id, 'chat.effects')).toBe('no');
  });
  test('a test runs only where tests are allowed, and until its day', () => {
    store.putInstalled(it({ channel: 'beta', ends: Date.now() + 1000 }));
    expect(stopOfId(id)).toEqual({ why: 'tests' });
    allowTests(true);
    expect(stopOfId(id)).toBeNull();
    store.putInstalled(it({ channel: 'beta', ends: Date.now() - 1 }));
    expect(stopOfId(id)).toMatchObject({ why: 'ended' });
  });
  test('what comes from a computer needs developer mode, and with it off nothing under test runs', () => {
    store.putInstalled(it({ channel: 'dev' }));
    allowTests(true);
    expect(stopOfId(id)).toEqual({ why: 'tests' });
    turnDevMode(true);
    expect(stopOfId(id)).toBeNull();
    let told = 0;
    const stop = onRunning(() => told++);
    turnDevMode(false);
    stop();
    expect(told).toBeGreaterThan(0);
    expect(stopOfId(id)).toEqual({ why: 'tests' });
    store.putInstalled(it({ channel: 'beta', ends: Date.now() + 1000 }));
    expect(stopOfId(id)).toEqual({ why: 'tests' });
  });
});

describe('how somebody appears', () => {
  test('by their first name and with their picture, until they choose', () => {
    expect(shownTo(id)).toEqual({ name: 'Ana', picture: true, look: true });
    expect(shownTo('papagaio')).toEqual({ name: 'Ana', picture: true, look: true });
    setShown(id, { name: 'Kota', picture: false });
    expect(shownTo(id)).toEqual({ name: 'Kota', picture: false, look: false });
  });
});

describe('what is installed', () => {
  test('is of one account', async () => {
    who.id = 'beto';
    await store.loadInstalled();
    expect(store.installed(id)).toBeUndefined();
    who.id = 'ana';
    await store.loadInstalled();
    expect(store.installed(id)?.name).toBe('Abanar');
  });
  test('removed, it leaves nothing it was allowed', async () => {
    setChatGrant(id, 'c1', 'message.send', true);
    store.forgetInstalled(id);
    expect(db.creations.size + db.grants.size).toBe(0);
    store.putInstalled(it());
    expect(may(id, 'message.send', here)).toBe('ask');
  });
  test('a phone whose database does not open goes on, until the app is closed', async () => {
    db.broken = true;
    store.putInstalled(it({ id: 'ao.exemplo.outra' }));
    setGrant('ao.exemplo.outra', 'network', true);
    expect(may('ao.exemplo.outra', 'network')).toBe('yes');
  });
  test('a row that makes no sense is left out, and one that says more is read', () => {
    expect(store.readInstalled('{')).toBeNull();
    expect(store.readInstalled('{"id":"x"}')).toBeNull();
    expect(store.readInstalled(JSON.stringify({ ...it(), sealed: null }))).toBeNull();
    const read = store.readInstalled(JSON.stringify({ ...it(), later: 1, grants: { network: { yes: 'yes', at: 'x' }, 'chat.read': { yes: true } }, shown: { name: 7 } }));
    expect(read?.grants).toEqual({ network: { yes: false, at: 0 } });
    expect(read?.shown).toEqual({ picture: true });
    expect(read).not.toHaveProperty('later');
  });
});

describe('something that is only being tried', () => {
  const tried = () => it({ over: true, channel: 'beta', build: 'build-0002', hash: 'b'.repeat(64), release: '2.0.0', ends: Date.now() + 86_400_000 });

  test('lies over the one that is installed, and leaves it as it was', async () => {
    setChatGrant(id, 'c1', 'message.send', true);
    turnDevMode(true);
    store.putInstalled(tried());
    expect(store.installed(id)?.release).toBe('2.0.0');
    // What was allowed to the one that is installed is no answer for this one.
    expect(may(id, 'message.send', here)).toBe('ask');
    setChatGrant(id, 'c1', 'message.send', false);
    setGrant(id, 'chat.effects', false);
    store.forgetWork(id);
    expect(store.installed(id)?.release).toBe('1.0.0');
    expect(may(id, 'message.send', here)).toBe('yes');
    expect(may(id, 'chat.effects')).toBe('yes');
  });

  test('is written nowhere: after a restart there is only the other one', async () => {
    store.putInstalled(tried());
    store.resetInstalled();
    await store.loadInstalled();
    expect(store.installed(id)?.release).toBe('1.0.0');
    expect(store.allInstalled().length).toBe(1);
  });

  test('a row that says it is one is not believed', () => {
    expect('over' in store.readInstalled(JSON.stringify(tried()))!).toBe(false);
  });

  test('does not run with tests off', () => {
    turnDevMode(true);
    store.putInstalled(tried());
    expect(stopOfId(id)).toBeNull();
    turnDevMode(false);
    expect(stopOfId(id)?.why).toBe('tests');
  });
});
