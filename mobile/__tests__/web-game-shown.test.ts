import { beforeEach, expect, mock, test } from 'bun:test';

import type { Installed } from '../data/creations/installed';
import { phone, signed, who } from './support/phone';

(globalThis as { __DEV__?: boolean }).__DEV__ = false;
phone();
const MINE = '1.s2h7k1f3t8b0o4w5n10.D9553F.F1E7D2';
let mine = MINE;
mock.module('expo-image-manipulator', () => ({ ImageManipulator: {}, SaveFormat: {} }));
mock.module('../data/media-cache', () => ({ ensureLocal: async () => null, mediaIdFromURL: () => null }));
mock.module('../data/character/store', () => ({ freshenLook: async () => {}, myLook: () => mine }));
const store = await import('../data/creations/installed');
const { seesLookUntold, setShown, shownTo } = await import('../data/creations/grants');
const { isLook, lookFor, writeLook } = await import('../data/character/look');
const { personIn } = await import('../data/mods/ids');
const { lookTo, myCard, onDraws, whoPlays } = await import('../data/web-games/shown');
const { loadNotes, wipeNotes } = await import('../data/creations/notes');

const game = (id: string, more: Partial<Installed> = {}): Installed => ({
  id, kind: 'game', category: 'party', by: { handle: 'exemplo', name: 'Exemplo', verified: false }, since: 1, used: 1,
  release: '1.0.0', build: 'build-0001', hash: 'a'.repeat(64), channel: 'public', sealed: { seal: '{}', signature: `${'A'.repeat(86)}==`, key: '00000000' }, manifest: '{}',
  url: 'https://api.example/g/x/', name: 'Jogo', about: { pt: 'x', en: 'x' }, age: 4, size: 1, ends: null, network: [], permissions: ['profile.basic', 'rooms'],
  grants: { 'profile.basic': { yes: true, at: 1 } }, shown: { picture: true, look: true }, ...more,
});
const [ONE, TWO] = ['ao.exemplo.um', 'ao.exemplo.dois'];

beforeEach(async () => {
  store.resetInstalled();
  await wipeNotes();
  signed.in = true;
  who.id = 'ana';
  mine = MINE;
  await loadNotes();
  await store.loadInstalled();
  store.putInstalled(game(ONE));
  store.putInstalled(game(TWO));
});

test('a character goes only to a game that says that it draws people, and from then on to the others at its table', async () => {
  let told = 0;
  const off = onDraws(() => told++);
  expect((await whoPlays(ONE)).look).toBeUndefined();
  expect(myCard(ONE).look).toBeUndefined();
  expect((await whoPlays(ONE, { draws: true })).look).toBe(MINE);
  expect([myCard(ONE).look, myCard(TWO).look, told]).toEqual([MINE, undefined, 1]);
  await whoPlays(ONE, { draws: true });
  expect(told).toBe(1);
  // Asking for the name alone brings the name alone.
  expect((await whoPlays(ONE)).look).toBeUndefined();
  off();
});

test('not shown, or under another name, each game has one of its own, always the same, that leads to nobody', async () => {
  const seen = new Set<string>();
  for (const id of [ONE, TWO])
    for (const shown of [{ picture: true, look: false }, { picture: true, look: true, name: 'Mango' }]) {
      setShown(id, shown);
      const { look } = await whoPlays(id, { draws: true });
      expect(isLook(look)).toBe(true);
      expect(look).not.toBe(MINE);
      expect([lookTo(id), myCard(id).look]).toEqual([look!, look!]);
      seen.add(look!);
      // A game knows how a look comes out of an id, and who plays: it cannot tell from it that this one is not theirs.
      expect(look).not.toBe(writeLook(lookFor(personIn(id, 'ana'))));
      expect(look).not.toBe(writeLook(lookFor('ana')));
    }
  // One for each game, however it came to be.
  expect(seen.size).toBe(2);
  // Made anew, nothing of it is seen there.
  mine = '1.s1h3k0f1t2b2o1w0n7.0587AC.F6D56B';
  expect(seen.has(lookTo(ONE))).toBe(true);
  setShown(ONE, { picture: true, look: true });
  expect(lookTo(ONE)).toBe(mine);
});

test('what they said that they are is told to our games and to no other, nor to the others at its table', async () => {
  mine = '1.s2h7k1f3t8b0o4w5n10e1g2x4.D9553F.F1E7D2';
  const without = '1.s2h7k1f3t8b0o4w5n10e1x4.D9553F.F1E7D2';
  expect((await whoPlays('trumuno', { draws: true })).look).toBe(mine);
  expect([lookTo('trumuno'), myCard('trumuno').look]).toEqual([mine, mine]);
  expect((await whoPlays(ONE, { draws: true })).look).toBe(without);
  expect([lookTo(ONE), myCard(ONE).look]).toEqual([without, without]);
  expect(isLook(without)).toBe(true);
  // Nor what a newer app may have there.
  mine = '1.s2h7g17k1.D9553F.F1E7D2';
  expect(lookTo(ONE)).toBe('1.s2h7k1.D9553F.F1E7D2');
  // Who said nothing goes as they are.
  mine = MINE;
  expect(lookTo(ONE)).toBe(MINE);
});

test('who said yes before they were told of it: as with the picture, and they are told', () => {
  store.putInstalled(game(ONE, { shown: { picture: true } }));
  expect([shownTo(ONE).look, seesLookUntold(ONE)]).toEqual([true, true]);
  setShown(ONE, { picture: true, look: true });
  expect(seesLookUntold(ONE)).toBe(false);
  store.putInstalled(game(TWO, { shown: { picture: false } }));
  expect([shownTo(TWO).look, seesLookUntold(TWO)]).toEqual([false, false]);
  // One of ours has nobody else behind it.
  expect([shownTo('kalandula').look, seesLookUntold('kalandula')]).toEqual([true, false]);
});

test('the answer is kept with the rest', async () => {
  setShown(ONE, { picture: true, look: false });
  await new Promise((r) => setTimeout(r, 5));
  store.resetInstalled();
  await store.loadInstalled();
  expect(store.installed(ONE)?.shown).toEqual({ picture: true, look: false });
});
