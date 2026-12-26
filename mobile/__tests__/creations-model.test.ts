import { describe, expect, test } from 'bun:test';

import { isCreationId, readAge, readCreation, readHome, readItem, readItems, readPage, readSealed } from '../data/creations/model';
import { newlyAsked, PERMISSIONS, readHosts, readPermissions, sorted } from '../data/creations/permissions';
import { oneLine, paragraphs } from '../data/plain-words';
import { seal, sealBody } from './support/creations';

const API = 'https://api.example';
const HASH = 'ab'.repeat(32);
const item = (more: Record<string, unknown> = {}) => ({
  id: 'ao.exemplo.corrida', kind: 'game', name: 'Corrida de Luanda', about: { pt: 'Chega primeiro à Marginal.', en: 'Be first to the Marginal.' },
  category: 'racing', release: '1.2.0', age_rating: '9+', icon: `/g/ao.exemplo.corrida/${HASH}-r1/icon.png`, cover: `/g/ao.exemplo.corrida/${HASH}-r1/cover.webp`,
  creator: { handle: 'exemplo', name: 'Exemplo', verified: true }, users: 1200, size: 5_242_880, updated_at: '2026-12-25T20:00:00Z', ...more,
});
const read = (more: Record<string, unknown> = {}) => readItem(item(more), API);

test('an item is read whole', () => {
  expect(read()).toEqual({
    id: 'ao.exemplo.corrida', kind: 'game', name: 'Corrida de Luanda', about: { pt: 'Chega primeiro à Marginal.', en: 'Be first to the Marginal.' },
    category: 'racing', release: '1.2.0', age: 9, icon: `${API}/g/ao.exemplo.corrida/${HASH}-r1/icon.png`, cover: `${API}/g/ao.exemplo.corrida/${HASH}-r1/cover.webp`,
    by: { handle: 'exemplo', name: 'Exemplo', verified: true }, users: 1200, size: 5_242_880, updated: Date.parse('2026-12-25T20:00:00Z'), house: false,
  });
});

describe('what is missing or odd', () => {
  test('without a name, an age, a kind or somebody who made it, there is nothing to show', () => {
    for (const more of [{ name: ' \u200b ' }, { age_rating: '18+' }, { age_rating: undefined }, { kind: 'app' }, { creator: null }, { creator: { handle: 'A B' } }, { id: '../x' }, { about: { pt: 1 } }])
      expect(read(more)).toBeNull();
    for (const raw of [null, 7, 'x', []]) expect(readItem(raw, API)).toBeNull();
  });
  test('in one language only, it is said in that one', () => {
    expect(read({ about: { en: 'Go.' } })?.about).toEqual({ pt: 'Go.', en: 'Go.' });
  });
  test('names cannot hide, turn around or run on', () => {
    expect(read({ name: 'Zwo\u202Eoficial\u200B\n\nsim' })?.name).toBe('Zwo oficial sim');
    expect([...read({ name: '🎮'.repeat(60) })!.name].length).toBe(40);
    expect(read({ creator: { handle: 'exemplo', name: '', verified: 'yes' } })?.by).toEqual({ handle: 'exemplo', name: 'exemplo', verified: false });
  });
  test('numbers are held to what they can be', () => {
    expect(read({ users: -4, size: 1e99, updated_at: 'x' })).toMatchObject({ users: 0, size: Number.MAX_SAFE_INTEGER, updated: 0 });
    expect(read({ users: '12', category: 'casino' })).toMatchObject({ users: 0, category: 'other' });
  });
});

describe('a picture is only from the folder of its own creation', () => {
  const icon = (at: unknown) => read({ icon: at })?.icon;
  test('here, or on the host of the games', () => {
    expect(icon(`/m/ao.exemplo.corrida/${HASH}/icon.png`)).toBe(`${API}/m/ao.exemplo.corrida/${HASH}/icon.png`);
    expect(icon(`https://games.example/g/ao.exemplo.corrida/${HASH}-r1/art/icon.png`)).toBeString();
  });
  test('and nowhere else', () => {
    for (const at of [
      'https://tracker.example/pixel.png', `/m/ao.exemplo.outra/${HASH}/icon.png`, `//evil.example/m/ao.exemplo.corrida/${HASH}/icon.png`, `/m/ao.exemplo.corrida/${HASH}/../../x.png`,
      `/m/ao.exemplo.corrida/${HASH}/icon.png?who=me`, `javascript:/m/ao.exemplo.corrida/${HASH}/icon.png`, 'data:image/png;base64,AAAA', `/m/ao.exemplo.corrida/${HASH}/`, '/m/ao.exemplo.corrida/icon.png', 7,
    ]) expect(icon(at)).toBeUndefined();
  });
  test('one of ours may have a picture for each theme', () => {
    expect(read({ id: 'papagaio', house: true, icon: null, cover: `/g/papagaio/${HASH}/cover-{hue}-{scheme}.webp` })).toMatchObject({ house: true, cover: `${API}/g/papagaio/${HASH}/cover-{hue}-{scheme}.webp` });
  });
});

test('nobody passes for one of ours', () => {
  // Ours are the ones with no dot, and the first of them were here before there were creators.
  expect(read({ house: true })?.house).toBe(false);
  expect(read({ id: 'papagaio' })?.house).toBe(false);
});

test('ids', () => {
  for (const id of ['ao.exemplo.corrida', 'a.b.c', 'com.x-1.y', 'papagaio', 'four-in-line']) expect(isCreationId(id)).toBe(true);
  for (const id of ['A.b.c', 'a..b', '.a.b', 'a.b.', 'a.b', 'a.b.c.d.e.f', 'a b.c', '', 'x'.repeat(65), 'zé.b.c', null]) expect(isCreationId(id)).toBe(false);
});

test('ages', () => {
  expect(['4+', '9+', '13+', '16+', '17+', '9', 9, null].map(readAge)).toEqual([4, 9, 13, 16, null, null, null, null]);
});

describe('lists', () => {
  test('the same one twice is one, and what cannot be read is not there', () => {
    expect(readItems([item(), item(), null, item({ id: 'ao.exemplo.outra', icon: null, cover: null })], API).map((i) => i.id)).toEqual(['ao.exemplo.corrida', 'ao.exemplo.outra']);
    expect(readItems({ length: 3 }, API)).toEqual([]);
    expect(readItems(Array.from({ length: 300 }, (_, i) => item({ id: `ao.exemplo.n${i}`, icon: null, cover: null })), API)).toHaveLength(100);
  });
  test('a page says where the next one begins', () => {
    expect(readPage({ items: [item()], next: 'abc' }, API)).toMatchObject({ next: 'abc' });
    expect(readPage({ items: [], next: '' }, API).next).toBeNull();
    expect(readPage(null, API)).toEqual({ items: [], next: null });
  });
  test('a section with nothing in it is not shown', () => {
    const title = { pt: 'Novos', en: 'New' };
    const home = readHome({ open: true, sections: [{ id: 'new', title, items: [item()] }, { id: 'empty', title, items: [] }, { id: 'x', items: [item()] }, 7] }, API);
    expect(home.open).toBe(true);
    expect(home.sections.map((s) => s.id)).toEqual(['new']);
    expect(readHome(null, API)).toEqual({ open: false, sections: [] });
  });
});

describe('a creation', () => {
  const sealed = seal(sealBody({ 'index.html': 'x' }));
  const whole = (more: Record<string, unknown> = {}) =>
    readCreation({
      ...item(), ...sealed, url: `/g/ao.exemplo.corrida/${HASH}-r1/`, description: { pt: 'Uma.\n\n\n\nDuas.', en: 'One.' }, news: { pt: 'Mais rápido.', en: 'Faster.' },
      screens: [`/g/ao.exemplo.corrida/${HASH}-r1/s1.webp`, 'https://x.example/s2.webp'], permissions: ['rooms', 'chat.read', 'message.send', 'rooms'], network: ['api.exemplo.ao', 'http://x', 'localhost'],
      versions: [{ release: '1.2.0', published_at: '2026-12-25T20:00:00Z' }, { release: 'x' }], favorite: true, ...more,
    }, API);
  test('brings what its page needs', () => {
    expect(whole()).toMatchObject({
      description: { pt: 'Uma.\n\nDuas.', en: 'One.' }, screens: [`${API}/g/ao.exemplo.corrida/${HASH}-r1/s1.webp`],
      // A permission of another kind, and one that nobody can have, are not there to be said yes to.
      permissions: ['rooms'], network: ['api.exemplo.ao'], favorite: true, blocked: false, sealed, url: `${API}/g/ao.exemplo.corrida/${HASH}-r1/`,
    });
    expect(whole()?.releases).toEqual([{ release: '1.2.0', at: Date.parse('2026-12-25T20:00:00Z') }]);
  });
  test('with no seal, or a folder that is not its own, there is none', () => {
    expect(whole({ signature: undefined })).toBeNull();
    expect(whole({ seal: undefined })).toBeNull();
    expect(whole({ url: `/g/ao.exemplo.outra/${HASH}-r1/` })).toBeNull();
    expect(whole({ url: 'https://evil.example/' })).toBeNull();
    // Saying that it is one of ours does not do away with the seal.
    expect(whole({ seal: undefined, house: true })).toBeNull();
  });
  test('ours need none', () => {
    expect(readCreation({ ...item({ id: 'papagaio', house: true, icon: null, cover: null }), url: `/g/papagaio/${HASH}/` }, API)).toMatchObject({ house: true, sealed: null });
  });
  test('a signature is 64 bytes, and nothing longer is kept', () => {
    expect(readSealed({ ...sealed, signature: `${sealed.signature}A` })).toBeNull();
    expect(readSealed({ ...sealed, key: 'zz' })).toBeNull();
    expect(readSealed({ ...sealed, seal: 'x'.repeat(1_300_000) })).toBeNull();
  });
});

describe('permissions', () => {
  test('each kind only has its own, in one order', () => {
    expect(readPermissions(['network', 'share', 'profile.basic', 'chat.effects'], 'game')).toEqual(['profile.basic', 'share', 'network']);
    expect(readPermissions(['network', 'share', 'profile.basic', 'chat.effects'], 'mod')).toEqual(['profile.basic', 'network', 'chat.effects']);
    expect(readPermissions(['network', 'profile.basic'], 'theme')).toEqual([]);
    expect(readPermissions(['toString', '__proto__', 'constructor', 'chat.read'], 'mod')).toEqual([]);
    expect(readPermissions('network', 'game')).toEqual([]);
  });
  test('hosts are names, small, and at most ten', () => {
    expect(readHosts(['API.exemplo.ao', 'api.exemplo.ao', '10.0.0.1', '10.0.0.1/x', 'a.b:80', '*.x.com', 'x', '-a.com', 'a'.repeat(260)])).toEqual(['api.exemplo.ao']);
    expect(readHosts(Array.from({ length: 30 }, (_, i) => `h${i}.ao`))).toHaveLength(10);
  });
  test('the sheet sets apart what is risky, and what will be asked later', () => {
    const all = Object.keys(PERMISSIONS) as (keyof typeof PERMISSIONS)[];
    expect(sorted(all).risky).toEqual(['network', 'message.compose']);
    expect(sorted(all).later).toEqual(['share', 'rooms', 'chat.context', 'message.send', 'message.selected', 'media.camera', 'media.mic', 'location']);
    const { has, risky, later } = sorted(all);
    expect([...has, ...risky, ...later].sort()).toEqual([...all].sort());
  });
  test('a new host is something new to ask, even when the network was already allowed', () => {
    expect(newlyAsked({ permissions: ['network'], network: ['a.ao'] }, { permissions: ['network', 'rooms'], network: ['a.ao', 'b.ao'] })).toEqual({ permissions: ['rooms'], hosts: ['b.ao'] });
    expect(newlyAsked({ permissions: ['network', 'rooms'], network: ['a.ao'] }, { permissions: ['rooms'], network: [] })).toEqual({ permissions: [], hosts: [] });
  });
});

test('words of others', () => {
  expect(oneLine('  a\tb\u0000c  ', 10)).toBe('a b c');
  expect(oneLine('\u202e\u200b', 10)).toBeUndefined();
  expect(oneLine(7, 10)).toBeUndefined();
  expect(oneLine('👩‍👩‍👧 x'.repeat(100_000), 5)!.length).toBeLessThan(20);
  expect(paragraphs('um\r\n\r\n\r\n\r\ndois   três\n', 100)).toBe('um\n\ndois três');
});
