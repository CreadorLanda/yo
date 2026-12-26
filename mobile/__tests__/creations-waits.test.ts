import { beforeEach, describe, expect, mock, test } from 'bun:test';

import type { Creation } from '../data/creations/model';
import { base64, seal, sealBody, sign, signer } from './support/creations';
import { ApiError, db, phone, server, signed, who } from './support/phone';
import { disk, shelves, way, web } from './support/shelf';

/**
 * Everything here waits for something, a file, an answer, a year, and while it
 * waits somebody else signs in, or what it was about is no longer the same.
 */
(globalThis as { __DEV__?: boolean }).__DEV__ = false;
process.env.EXPO_PUBLIC_CREATION_KEYS = base64(signer().publicKey);
phone();
shelves();
const said: string[] = [];
mock.module('../data/dialog-store', () => ({ appAlert: (title: string) => void said.push(title) }));
mock.module('../data/toast-store', () => ({ showToast: (words: string) => void said.push(words) }));
mock.module('../i18n', () => ({ t: (key: string) => key, getLocale: () => 'pt' }));
mock.module('../data/web-games/keep', () => ({ keep: () => {}, readKept: () => null, wipeKept: () => {} }));
mock.module('react-native', () => ({ Platform: { OS: 'ios', select: (o: Record<string, unknown>) => o.ios }, AppState: { addEventListener: () => ({ remove() {} }) } }));
mock.module('../data/this-phone', () => ({ phoneParts: () => ({ model: 'Spark', os: 'Android 12', app: '2.0' }) }));

const store = await import('../data/creations/installed');
const { install, uninstall } = await import('../data/creations/install');
const { bringCreation, haveTest, stopBringing } = await import('../data/creations/flow');
const updates = await import('../data/creations/updates');
const asking = await import('../data/creations/asking');
const { sayYear, forgetAge } = await import('../data/creations/age-store');
const { allowTests, forgetDevMode } = await import('../data/creations/dev-mode');
const { leaveTest, outOfTest } = await import('../data/creations/testing');
const { beginRun, sendRuns, watchRuns } = await import('../data/creations/runs');
const { loadNotes, wipeNotes, readNote } = await import('../data/creations/notes');
const { hearOffList } = await import('../data/creations/off-list');
const { stopOfId } = await import('../data/creations/running');
const gallery = await import('../data/creations/gallery');
const { blockThis } = await import('../data/creations/block');
const { readCreation } = await import('../data/creations/model');

updates.onOutOfTest(outOfTest);
let lists = 0;
/** The team, or its creator, switches something off on every phone. */
async function switchOff(items: unknown[]): Promise<void> {
  const { text, signature, key } = sign('zwo.revoked.v1', JSON.stringify({ seq: ++lists, at: new Date().toISOString(), items }));
  hearOffList({ list: text, signature, key });
  await soon();
}
const API = 'https://api.example';
const id = 'ao.exemplo.abanar';
type Made = { release?: string; n?: number; age?: string; page?: string; permissions?: string[]; channel?: 'public' | 'beta' };
function publish({ release = '1.0.0', n = 1, age = '4+', page = age, permissions = ['chat.effects'], channel = 'public' }: Made = {}) {
  const text = JSON.stringify({ format: 'zwo.mod', version: 1, id, release, name: 'Abanar', about: { pt: 'Abana.', en: 'Shakes.' }, icon: 'icon.png', kind: 'mod', script: { entry: 'main.js' }, dependencies: [{ module: '@zwosocial/mod/ui', version: '1.0.0' }] });
  const all = { 'zwo-mod.json': text, 'main.js': `run(${n});`, 'icon.png': 'png' };
  const inside = sealBody(all, { id, kind: 'mod', release, build: `00000000-0000-4000-8000-00000000000${n}`, permissions, network: [], age_rating: age, channel, sealed_at: new Date().toISOString(), expires_at: channel === 'beta' ? new Date(Date.now() + 86_400_000).toISOString() : null });
  const url = `/m/${id}/${inside.hash}/`;
  for (const [path, t] of Object.entries(all)) web.set(`${API}${url}${path}`, t);
  return { id, kind: 'mod', name: 'Abanar', about: { pt: 'Abana.', en: 'Shakes.' }, category: 'messages', release, age_rating: page, icon: `${url}icon.png`, creator: { handle: 'exemplo', name: 'Exemplo', verified: false }, users: 3, size: inside.size, updated_at: '2026-12-25T20:00:00Z', permissions, network: [], url, ...seal(inside) };
}
const read = (raw: unknown): Creation => readCreation(raw, API)!;
const yes = { allowed: ['chat.effects'] as never[], shown: { picture: true } };
const soon = () => new Promise((r) => setTimeout(r, 15));

/** The question that is on the glass, and an answer to it. */
let glass: { key: number; question: { what: string } } | null = null;
asking.onQuestion((now) => (glass = now));
const answer = (words: unknown) => {
  const { key } = glass!;
  asking.answered(key, words);
  asking.nextQuestion(key);
};

/** One goes and another one signs in, on the same phone. */
async function nextAccount(name = 'bento'): Promise<void> {
  signed.in = false;
  asking.resetQuestions();
  gallery.resetGallery();
  store.resetInstalled();
  await wipeNotes();
  forgetAge();
  forgetDevMode();
  who.id = name;
  signed.in = true;
  await loadNotes();
  await store.loadInstalled();
}

beforeEach(async () => {
  way.hold = null;
  disk.clear();
  web.clear();
  db.creations.clear();
  said.length = 0;
  server.asked.length = 0;
  server.answer = () => ({});
  await nextAccount('ana');
  // The list is of everybody, and stays when somebody signs out.
  await switchOff([]);
});

describe('somebody else signs in while it waits', () => {
  test('what one said yes to is not installed for the other', async () => {
    let go = () => {};
    way.hold = new Promise((r) => (go = r));
    const coming = install(read(publish()), { ...yes, shown: { name: 'Nome da Ana', picture: true } });
    await soon();
    await nextAccount();
    go();
    await coming.catch(() => {});
    expect(store.installed(id)).toBeUndefined();
    expect([...db.creations.keys()]).toEqual([]);
  });

  test('nor is the other asked about it', async () => {
    let page = (_: unknown) => {};
    server.answer = () => new Promise((r) => (page = r));
    const coming = haveTest(id, 'Abanar');
    await soon();
    await nextAccount();
    page(publish({ channel: 'beta' }));
    await soon();
    expect(glass).toBeNull();
    expect(await coming).toBeNull();
    // Nobody is told of something they did not ask for.
    expect(said).toEqual([]);
  });

  test('an answer about the test of one does not change what the other has', async () => {
    await install(read(publish({ channel: 'beta' })), yes, { channels: ['beta'] });
    let page = (_: unknown) => {};
    server.answer = () => new Promise((r) => (page = r));
    const looking = updates.lookForUpdate(id);
    await soon();
    await nextAccount();
    server.answer = () => ({});
    await install(read(publish()), yes);
    page(publish({ channel: 'beta', release: '9.0.0', n: 9 }));
    await looking.catch(() => {});
    expect(store.installed(id)).toMatchObject({ release: '1.0.0', channel: 'public' });
    expect(store.installed(id)!.next).toBeUndefined();
  });

  test('leaving a test takes nothing from the one who came after', async () => {
    await install(read(publish({ channel: 'beta' })), yes, { channels: ['beta'] });
    let done = (_: unknown) => {};
    server.answer = () => new Promise((r) => (done = r));
    const leaving = leaveTest(id);
    await soon();
    await nextAccount();
    server.answer = () => ({});
    await install(read(publish({ channel: 'beta' })), yes, { channels: ['beta'] });
    done({});
    await leaving;
    expect(store.installed(id)).toBeDefined();
  });

  test('how a test ran for one is never told as the other', async () => {
    allowTests(true);
    await install(read(publish({ channel: 'beta' })), yes, { channels: ['beta'] });
    const stop = watchRuns();
    let fail = () => {};
    server.answer = () => new Promise((_, no) => (fail = () => no(new TypeError('Network request failed'))));
    const run = beginRun(id)!;
    run.hear({ type: 'log', level: 'error', text: 'x is undefined' });
    run.end();
    await soon();
    stop();
    await nextAccount();
    server.answer = () => ({});
    const again = watchRuns();
    fail();
    await soon();
    server.asked.length = 0;
    await sendRuns();
    expect(server.asked).toEqual([]);
    expect(readNote('runs:bento')).toBeNull();
    again();
  });

  test('what one keeps in the gallery is not what the other keeps', async () => {
    let page = (_: unknown) => {};
    server.answer = () => new Promise((r) => (page = r));
    const favorites = gallery.askFavorites();
    await soon();
    await nextAccount();
    page({ items: [publish()], next: null });
    await favorites.catch(() => {});
    expect(gallery.isFavorite(id)).toBe(false);
    expect(gallery.itemOf(id)).toBeNull();
  });
});

describe('the thing changes while it waits', () => {
  test('stopped at any moment, it does not come', async () => {
    const c = read(publish());
    const coming = bringCreation(c);
    await soon();
    expect(glass?.question.what).toBe('first');
    // Blocked from somewhere else while the question was up.
    stopBringing(id);
    answer(yes);
    expect(await coming).toBeNull();
    expect(store.installed(id)).toBeUndefined();
  });

  test('a yes is for the version that was shown, and not for one that came meanwhile', async () => {
    await install(read(publish()), yes);
    server.answer = () => publish({ release: '1.1.0', n: 2, permissions: ['chat.effects', 'network'] });
    await updates.lookForUpdates();
    const accepting = updates.acceptMore(id);
    await soon();
    expect(glass?.question.what).toBe('more');
    // It reads messages as well, which nobody was told of.
    server.answer = () => publish({ release: '1.2.0', n: 3, permissions: ['chat.effects', 'network', 'message.selected'] });
    await updates.lookForUpdate(id);
    answer(['network']);
    await soon();
    expect(store.installed(id)!.release).toBe('1.0.0');
    // What is there now is asked about, whole.
    expect(glass?.question).toMatchObject({ what: 'more', it: { next: { release: '1.2.0' } } });
    answer(null);
    expect(await accepting).toBe(false);
    expect(store.installed(id)!.release).toBe('1.0.0');
  });
});

describe('an age', () => {
  test('that goes up waits for somebody who never said theirs', async () => {
    await install(read(publish()), yes);
    server.answer = () => publish({ release: '1.1.0', n: 2, age: '16+' });
    await updates.lookForUpdates();
    expect(store.installed(id)).toMatchObject({ release: '1.0.0', age: 4, next: { release: '1.1.0', ready: true } });
    expect(updates.moreOf(store.installed(id)!)).toMatchObject({ age: 16 });
    // Asking for it asks the year first, and too young the old one stays.
    const accepting = updates.acceptMore(id);
    await soon();
    expect(glass?.question.what).toBe('age');
    sayYear(new Date().getFullYear() - 10);
    answer(true);
    expect(await accepting).toBe(false);
    expect(store.installed(id)!.release).toBe('1.0.0');
  });

  test('that goes up and is known to be enough changes nothing else', async () => {
    sayYear(1990);
    await install(read(publish()), yes);
    server.answer = () => publish({ release: '1.1.0', n: 2, age: '16+' });
    await updates.lookForUpdates();
    expect(store.installed(id)!.release).toBe('1.1.0');
  });

  test('is the one that was sealed, whatever its page says', async () => {
    const coming = bringCreation(read(publish({ age: '16+', page: '4+' })));
    await soon();
    expect(glass?.question.what).toBe('age');
    answer(null);
    expect(await coming).toBeNull();
    expect(store.installed(id)).toBeUndefined();
  });
});

describe('a test that this person is no longer in', () => {
  const inTest = async () => {
    allowTests(true);
    await install(read(publish({ channel: 'beta' })), yes, { channels: ['beta'] });
  };
  test('leaves the phone, and one line says why', async () => {
    await inTest();
    server.answer = () => new ApiError(404, 'not_found');
    await updates.lookForUpdates();
    expect(store.installed(id)).toBeUndefined();
    expect(said).toEqual(['testing.taken_out']);
  });
  test('stays when it was only the network, the server, or a shop that has no tests', async () => {
    await inTest();
    for (const no of [new TypeError('Network request failed'), new ApiError(500, 'internal'), new ApiError(403, 'testing_off'), new ApiError(404, 'x')]) {
      server.answer = () => no;
      await updates.lookForUpdates();
      expect(store.installed(id)).toBeDefined();
    }
    expect(said).toEqual([]);
  });
  test('one that its creator took back stays, off, and the next one takes its place', async () => {
    await inTest();
    await switchOff([{ id, build: store.installed(id)!.build, reason: 'withdrawn' }]);
    server.answer = () => new ApiError(404, 'not_found');
    await updates.lookForUpdates();
    expect(stopOfId(id)).toEqual({ why: 'withdrawn' });
    server.answer = () => publish({ channel: 'beta', release: '1.0.1', n: 2 });
    await updates.lookForUpdates();
    expect(store.installed(id)?.release).toBe('1.0.1');
    expect(stopOfId(id)).toBeNull();
    expect(said).toEqual([]);
  });
  test('a phone that is open hears of it at once', async () => {
    await inTest();
    const { handleCreationsEvent } = await import('../data/creations/events');
    for (const bad of [null, {}, { creation: 3 }, { creation: '../x' }, { creation: 'ao.exemplo.outro' }]) expect(handleCreationsEvent('testing.over', bad)).toBe(true);
    await soon();
    expect(store.installed(id)).toBeDefined();
    expect(handleCreationsEvent('testing.over', { creation: id })).toBe(true);
    await soon();
    expect(store.installed(id)).toBeUndefined();
    expect(said).toEqual(['testing.taken_out']);
    expect(handleCreationsEvent('play.table', { creation: id })).toBe(false);
  });
  test('and says nothing to whoever left by themselves', async () => {
    await inTest();
    const { handleCreationsEvent } = await import('../data/creations/events');
    // The phone hears of it before the answer comes.
    server.answer = async () => {
      handleCreationsEvent('testing.over', { creation: id });
      await soon();
      return undefined;
    };
    await leaveTest(id);
    expect(store.installed(id)).toBeUndefined();
    expect(said).toEqual([]);
  });
  test('can be left when there is nothing under test, and when somebody was out of it already', async () => {
    await inTest();
    server.answer = () => new ApiError(404, 'not_found');
    await leaveTest(id);
    expect(store.installed(id)).toBeUndefined();
    await inTest();
    server.answer = () => new TypeError('Network request failed');
    expect(await leaveTest(id).catch(() => 'no')).toBe('no');
    expect(store.installed(id)).toBeDefined();
  });
  test('something from the gallery stays: whoever has it goes on with it', async () => {
    await install(read(publish()), yes);
    server.answer = () => new ApiError(404, 'not_found');
    await updates.lookForUpdates();
    expect(store.installed(id)).toBeDefined();
  });
});

describe('blocked', () => {
  test('from anywhere, what is installed of it goes, and what was on its way does not come', async () => {
    await install(read(publish()), yes);
    await blockThis({ handle: 'exemplo' });
    expect(store.installed(id)).toBeUndefined();
    expect(gallery.isMakerBlocked('exemplo')).toBe(true);

    let go = () => {};
    way.hold = new Promise((r) => (go = r));
    disk.clear();
    const coming = bringCreation(read(publish()));
    await soon();
    answer(yes);
    await soon();
    await blockThis({ handle: 'exemplo' });
    go();
    expect(await coming).toBeNull();
    expect(store.installed(id)).toBeUndefined();
  });

  test('when the server does not hear of it, nothing goes', async () => {
    await install(read(publish()), yes);
    server.answer = () => new TypeError('Network request failed');
    expect(await blockThis({ id }).catch(() => 'no')).toBe('no');
    expect(store.installed(id)).toBeDefined();
  });

  test('the page of somebody who was blocked before the app was opened says so', async () => {
    const page = (blocked: boolean) => ({ creator: { handle: 'exemplo', name: 'Exemplo', about: '', site: '', verified: false }, items: [], blocked });
    server.answer = () => page(true);
    expect((await gallery.askMaker('exemplo'))?.blocked).toBe(true);
    // Taken back on another phone, it is taken back here too.
    server.answer = () => page(false);
    expect((await gallery.askMaker('exemplo'))?.blocked).toBe(false);
    expect(gallery.isMakerBlocked('exemplo')).toBe(false);
  });
});

test('taken away, what goes is what that version kept, and nothing can start it again meanwhile', async () => {
  const { keepsFor } = await import('../data/creations/kept');
  const gone: unknown[] = [];
  keepsFor('mod', { size: async () => 0, all: async () => ({}), empty: async () => {}, drop: async (what, channel) => void gone.push([what, channel, store.installed(what)]) });
  allowTests(true);
  await install(read(publish({ channel: 'beta' })), yes, { channels: ['beta'] });
  await uninstall(id);
  expect(gone).toEqual([[id, 'beta', undefined]]);
});
