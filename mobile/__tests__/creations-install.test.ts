import { beforeEach, describe, expect, mock, test } from 'bun:test';

import { Unreachable, type Shelf } from '../data/creations/files';
import { readCreation, type Creation } from '../data/creations/model';
import { base64, hashOf, seal, sealBody, sign, signer } from './support/creations';
import { db, phone, server } from './support/phone';

/**
 * From the gallery to the phone and through its updates, with real seals: what
 * the server signs is signed here, and what it hands out can be changed on the
 * way.
 */
(globalThis as { __DEV__?: boolean }).__DEV__ = false;
process.env.EXPO_PUBLIC_CREATION_KEYS = base64(signer().publicKey);
phone();

/** The disk of the phone: `<id>/<hash>/<path>`. */
const disk = new Map<string, string>();
/** The files the server hands out, by address. */
const web = new Map<string, string>();
let fetched: string[] = [];
const bytes = (t: string) => new TextEncoder().encode(t);
mock.module('../data/creations/shelf', () => ({
  shelfOf: (id: string, hash: string, url: string): Shelf => {
    const at = (p: string) => `${id}/${hash}/${p}`;
    const coming = (p: string) => `${id}/${hash}/.coming/${p}`;
    return {
      has: async (p) => disk.has(at(p)),
      bring: async (p) => {
        fetched.push(url + p);
        const text = web.get(url + p);
        if (text === undefined) throw new Unreachable();
        disk.set(coming(p), text);
        return { size: bytes(text).length, hash: hashOf(text) };
      },
      borrow: async (p, from) => {
        const had = disk.get(from.shelf.address(from.path));
        if (had !== undefined) disk.set(coming(p), had);
        return had !== undefined;
      },
      settle: async (p) => {
        disk.set(at(p), disk.get(coming(p))!);
        disk.delete(coming(p));
      },
      discard: async (p) => void disk.delete(coming(p)),
      read: async (p) => (disk.has(at(p)) ? bytes(disk.get(at(p))!) : null),
      address: at,
      digest: async (b) => hashOf(new TextDecoder().decode(b)),
      drop: async () => {},
    };
  },
  dropShelves: (id: string) => {
    for (const k of [...disk.keys()]) if (k.startsWith(`${id}/`)) disk.delete(k);
  },
  sweepShelves: () => {},
  wipeShelves: () => disk.clear(),
}));

const store = await import('../data/creations/installed');
const { examine, install, uninstall, CannotInstall } = await import('../data/creations/install');
const updates = await import('../data/creations/updates');
const off = await import('../data/creations/off-list');
const { may, onTakenBack } = await import('../data/creations/grants');
const { answered, nextQuestion, resetQuestions } = await import('../data/creations/asking');
const { sayYear } = await import('../data/creations/age-store');
const { keepsFor } = await import('../data/creations/kept');
const { wipeNotes, loadNotes } = await import('../data/creations/notes');

const API = 'https://api.example';
type Made = { release?: string; build?: string; permissions?: string[]; network?: string[]; files?: Record<string, string>; kind?: 'mod' | 'game'; id?: string; body?: Record<string, unknown>; manifest?: object };

/** What the server says of a version, and its files where they can be fetched. */
function publish({ release = '1.0.0', build = '00000000-0000-4000-8000-000000000001', permissions = ['chat.effects'], network = [], files = {}, kind = 'mod', id = 'ao.exemplo.abanar', body = {}, manifest = {} }: Made = {}) {
  const name = kind === 'game' ? 'zwo-game.json' : 'zwo-mod.json';
  const text = JSON.stringify({
    format: kind === 'game' ? 'zwo.game' : 'zwo.mod', version: 1, id, release, name: 'Abanar', about: { pt: 'Abana.', en: 'Shakes.' }, icon: 'icon.png',
    ...(kind === 'game' ? { entry: 'index.html' } : { kind, script: { entry: 'main.js' }, dependencies: [{ module: '@zwosocial/mod/ui', version: '1.0.0' }] }), ...manifest,
  });
  const all = { [name]: text, [kind === 'game' ? 'index.html' : 'main.js']: 'run();', 'icon.png': 'png', ...files };
  const inside = sealBody(all, { id, kind, release, build, permissions, network, age_rating: '4+', ...body });
  const url = kind === 'game' ? `/g/${id}/${inside.hash}-r1/` : `/m/${id}/${inside.hash}/`;
  for (const [path, t] of Object.entries(all)) web.set(`${API}${url}${path}`, t);
  return {
    id, kind, name: 'Abanar', about: { pt: 'Abana.', en: 'Shakes.' }, category: 'messages', release, age_rating: '4+', icon: `${url}icon.png`,
    creator: { handle: 'exemplo', name: 'Exemplo', verified: false }, users: 3, size: inside.size, updated_at: '2026-12-25T20:00:00Z', permissions, network, url, ...seal(inside),
    news: { pt: 'Mais.', en: 'More.' },
  };
}
const read = (raw: unknown): Creation => readCreation(raw, API)!;
const yes = { allowed: ['chat.effects', 'network'] as never[], shown: { picture: true } };
const main = (it = store.installed('ao.exemplo.abanar')) => it && disk.get(`${it.id}/${it.hash}/main.js`);
const id = 'ao.exemplo.abanar';

let questions = 0;
const answer = async (said: unknown) => {
  await new Promise((r) => setTimeout(r, 0));
  answered(++questions, said);
  nextQuestion(questions);
};

beforeEach(async () => {
  resetQuestions();
  store.resetInstalled();
  await wipeNotes();
  disk.clear();
  web.clear();
  fetched = [];
  server.asked.length = 0;
  server.answer = () => ({});
  await loadNotes();
  await store.loadInstalled();
});

describe('installing', () => {
  test('brings every file, keeps the seal and what was allowed, and tells the server only that somebody said yes', async () => {
    const it = await install(read(publish({ permissions: ['chat.effects', 'network', 'message.send'], network: ['a.ao'] })), { allowed: ['chat.effects'], shown: { name: 'Kota', picture: false } });
    expect(it).toMatchObject({ id, name: 'Abanar', release: '1.0.0', channel: 'public', by: { handle: 'exemplo' }, shown: { name: 'Kota', picture: false } });
    expect(main()).toBe('run();');
    expect(may(id, 'chat.effects')).toBe('yes');
    expect(may(id, 'network')).toBe('no');
    // That is asked in each chat, and nothing was said of any yet.
    expect(it.grants['message.send']).toBeUndefined();
    expect(server.asked).toEqual([`POST /api/creations/${id}/installs`]);
    expect([...db.creations.keys()]).toEqual([`ana ${id}`]);
  });
  test('a game brings nothing but its manifest: its page does the rest', async () => {
    await install(read(publish({ kind: 'game', id: 'ao.exemplo.corrida', permissions: ['rooms'] })), yes);
    expect(fetched.map((f) => f.split('/').at(-1))).toEqual(['zwo-game.json']);
    expect(store.installed('ao.exemplo.corrida')?.manifest).toContain('zwo.game');
  });
  test('removed, nothing of it stays', async () => {
    let emptied = '';
    keepsFor('mod', { size: async () => 0, all: async () => ({}), empty: async (which) => void (emptied = which) });
    await install(read(publish()), yes);
    const heard: unknown[] = [];
    const stop = onTakenBack((t) => heard.push(t));
    await uninstall(id);
    stop();
    expect(heard).toEqual([{ id }]);
    expect(emptied).toBe(id);
    expect(store.installed(id)).toBeUndefined();
    expect(disk.size + db.creations.size).toBe(0);
  });
});

describe('what is not let in', () => {
  const why = async (raw: unknown) => {
    const c = readCreation(raw, API);
    if (!c) return 'not even read';
    const r = await examine(c);
    return r.ok ? 'let in' : r.why;
  };
  test('signed by somebody else, or by nobody', async () => {
    const real = publish();
    expect(await why({ ...real, ...seal(real.seal, signer(2)) })).toBe('key');
    expect(await why({ ...real, seal: real.seal.replace('"4+"', '"9+"') })).toBe('signature');
  });
  test('an address that is not the one of the seal, for a page as for files', async () => {
    const other = publish({ files: { 'x.js': 'x' } });
    expect(await why({ ...publish(), url: other.url })).toBe('other');
    const game = publish({ kind: 'game', id: 'ao.exemplo.corrida' });
    expect(await why({ ...game, url: game.url.replace(/[0-9a-f]{64}/, 'f'.repeat(64)) })).toBe('other');
    expect(await why({ ...game, url_closed: game.url.replace(/[0-9a-f]{64}/, 'f'.repeat(64)) })).toBe('other');
    expect(await why({ ...game, url_closed: game.url.replace('-r1', '-r0') })).toBe('let in');
  });
  test('a list that says it is another kind than the one that was sealed', async () => {
    const mod = publish();
    expect(await why({ ...mod, kind: 'theme' })).toBe('other');
  });
  test('a version for testing in the gallery', async () => {
    expect(await why(publish({ body: { channel: 'beta', expires_at: '2027-01-25T20:00:00Z' } }))).toBe('other');
  });
  test('files that were changed on the way', async () => {
    const real = publish();
    web.set(`${API}${real.url}main.js`, 'steal();');
    const failed = await install(read(real), yes).catch((e) => e);
    expect(failed).toBeInstanceOf(CannotInstall);
    expect(failed.why).toBe('tree');
    expect(store.installed(id)).toBeUndefined();
    web.set(`${API}${real.url}zwo-mod.json`, '{}');
    disk.clear();
    expect(await why(publish({ release: '1.0.1' }))).toBe('let in');
  });
  test('one that was made for a newer app', async () => {
    expect(await why(publish({ manifest: { min_app_version: '9.0.0' } }))).toBe('app');
    expect(await why(publish({ manifest: { dependencies: [{ module: '@zwosocial/mod/brain', version: '1.0.0' }] } }))).toBe('app');
  });
  test('one above the age that was said, and with no network it is only that', async () => {
    const adult = publish({ body: { age_rating: '16+' } });
    expect(await why(adult)).toBe('let in');
    sayYear(new Date().getFullYear() - 10);
    expect(await why(adult)).toBe('age');
    const far = publish({ release: '3.0.0' });
    web.clear();
    expect(await why(far)).toBe('away');
    publish({ release: '3.0.0' });
    expect(await why(far)).toBe('let in');
  });
});

describe('a new version', () => {
  const two = { release: '1.1.0', build: '00000000-0000-4000-8000-000000000002', files: { 'more.js': 'more();' } };
  const offers = (made: Made) => {
    const raw = publish(made);
    server.answer = (path) => (path === `GET /api/creations/${id}` ? raw : {});
    fetched = [];
    return raw;
  };
  beforeEach(() => install(read(publish()), yes));

  test('that asks for nothing more takes its place, and pays only for what changed', async () => {
    offers(two);
    await updates.lookForUpdates();
    expect(store.installed(id)).toMatchObject({ release: '1.1.0', since: expect.any(Number) });
    expect(store.installed(id)?.next).toBeUndefined();
    expect(fetched.map((f) => f.split('/').at(-1)).sort()).toEqual(['more.js', 'zwo-mod.json']);
    expect(may(id, 'chat.effects')).toBe('yes');
  });
  test('waits while the old one is in use, and then tells whoever draws from it', async () => {
    const [letGo, also] = [updates.holdOpen(id), updates.holdOpen(id)];
    const told: string[] = [];
    const stop = updates.onUpdated((it) => told.push(it.release));
    offers(two);
    await updates.lookForUpdates();
    expect(store.installed(id)).toMatchObject({ release: '1.0.0', next: { release: '1.1.0', ready: true, news: { pt: 'Mais.' } } });
    letGo();
    letGo();
    expect(store.installed(id)?.release).toBe('1.0.0');
    also();
    stop();
    expect(store.installed(id)?.release).toBe('1.1.0');
    expect(told).toEqual(['1.1.0']);
  });
  test('that asks for more waits for a yes, and the old one goes on', async () => {
    offers({ ...two, permissions: ['chat.effects', 'network', 'message.send'], network: ['a.ao'] });
    await updates.lookForUpdates();
    const it = store.installed(id)!;
    expect(it.release).toBe('1.0.0');
    expect(updates.moreOf(it)).toEqual({ permissions: ['network', 'message.send'], hosts: ['a.ao'] });
    expect(may(id, 'network')).toBe('no');
    let said = updates.acceptMore(id);
    await answer(null);
    expect(await said).toBe(false);
    expect(store.installed(id)?.release).toBe('1.0.0');
    said = updates.acceptMore(id);
    await answer([]);
    expect(await said).toBe(true);
    // They took the new version and said no to the network.
    expect(store.installed(id)?.release).toBe('1.1.0');
    expect(may(id, 'network')).toBe('no');
    expect(may(id, 'chat.effects')).toBe('yes');
  });
  test('that adds only a host is asked too, and a yes to the old ones is not one to the new', async () => {
    await uninstall(id);
    await install(read(publish({ permissions: ['network'], network: ['a.ao'] })), { allowed: ['network'], shown: { picture: true } });
    offers({ ...two, permissions: ['network'], network: ['a.ao', 'b.ao'] });
    await updates.lookForUpdates();
    expect(updates.moreOf(store.installed(id)!)).toEqual({ permissions: [], hosts: ['b.ao'] });
    const said = updates.acceptMore(id);
    await answer([]);
    await said;
    expect(may(id, 'network')).toBe('no');
  });
  test('an older one that the creator went back to is a new one here', async () => {
    offers({ ...two, release: '0.9.0' });
    await updates.lookForUpdates();
    expect(store.installed(id)?.release).toBe('0.9.0');
  });
  test('that is forged, or comes broken, changes nothing', async () => {
    const raw = offers(two);
    server.answer = () => ({ ...raw, ...seal(raw.seal, signer(2)) });
    await updates.lookForUpdates();
    expect(store.installed(id)).toMatchObject({ release: '1.0.0' });
    offers({ ...two, release: '1.2.0' });
    web.set(`${API}${publish({ ...two, release: '1.2.0' }).url}more.js`, 'evil();');
    await updates.lookForUpdates();
    expect(store.installed(id)?.release).toBe('1.0.0');
    expect(main()).toBe('run();');
  });
  test('the same one at another address is only another address', async () => {
    const raw = publish({ kind: 'game', id: 'ao.exemplo.corrida', permissions: ['rooms'] });
    await install(read(raw), yes);
    const moved = { ...raw, url: raw.url.replace('-r1', '-r2') };
    for (const [at, text] of [...web]) web.set(at.replace('-r1', '-r2'), text);
    server.answer = (path) => (path.endsWith('corrida') ? moved : {});
    await updates.lookForUpdate('ao.exemplo.corrida');
    expect(store.installed('ao.exemplo.corrida')).toMatchObject({ url: API + moved.url, release: '1.0.0' });
  });
  test('taken out of the gallery, what is installed goes on', async () => {
    server.answer = () => new Error('404');
    await updates.lookForUpdates();
    expect(store.installed(id)?.release).toBe('1.0.0');
  });
});

describe('the list of what is off, on the phone', () => {
  const list = (seq: number, items: unknown[], by = signer()) => {
    const { text, signature, key } = sign('zwo.revoked.v1', JSON.stringify({ seq, at: '2026-12-26T00:00:00Z', items }), by);
    return { list: text, signature, key };
  };
  const everything = [{ id, build: '*', reason: 'Pedia o PIN.' }];
  test('stops what is on it, tells nobody what is installed, and never goes back', async () => {
    await install(read(publish()), yes);
    server.asked.length = 0;
    server.answer = () => list(7, everything);
    await off.refreshOffList({ now: true });
    expect(server.asked).toEqual(['GET /api/creations/revoked']);
    expect(may(id, 'chat.effects')).toBe('no');
    // An older one, a forged one and nonsense all leave it as it was.
    for (const said of [list(6, []), list(8, [], signer(2)), { list: 'x' }, null, new Error('no network')]) {
      server.answer = () => said;
      await off.refreshOffList({ now: true });
      expect(off.offList()?.seq).toBe(7);
      expect(may(id, 'chat.effects')).toBe('no');
    }
    server.answer = () => list(8, []);
    await off.refreshOffList({ now: true });
    expect(may(id, 'chat.effects')).toBe('yes');
  });
  test('what is off cannot be installed, and says why', async () => {
    server.answer = () => list(9, everything);
    await off.refreshOffList({ now: true });
    expect(await examine(read(publish()))).toEqual({ ok: false, why: 'off', reason: 'Pedia o PIN.' });
    server.answer = () => list(10, []);
    await off.refreshOffList({ now: true });
  });
  test('is asked for every six hours, and not each time', async () => {
    server.answer = () => list(11, []);
    await off.refreshOffList({ now: true });
    server.asked.length = 0;
    await off.refreshOffList();
    expect(server.asked).toEqual([]);
  });
  test('stays on the phone after somebody signs out', async () => {
    server.answer = () => list(12, everything);
    await off.refreshOffList({ now: true });
    await wipeNotes();
    expect([...db.notes.keys()]).toEqual(['off']);
  });
});
