import { beforeEach, describe, expect, mock, test } from 'bun:test';
import nacl from 'tweetnacl';

import type { WebTable } from '../data/api/play';
import type { LineEars, Topic } from '../data/web-games/line';
import { phone, signed, who } from './support/phone';

(globalThis as { __DEV__?: boolean }).__DEV__ = false;
globalThis.fetch = (async () => new Response('ok')) as unknown as typeof fetch;
phone();
let ears: LineEars;
const sent: [topic: Topic, bytes: Uint8Array][] = [];
const left: string[] = [];
mock.module('expo-localization', () => ({ getLocales: () => [{ languageCode: 'pt' }] }));
mock.module('../data/web-games/line', () => ({
  ownLine: (_: string, e: LineEars) => ((ears = e), { send: (t: Topic, b: Uint8Array) => sent.push([t, b]), maySend: () => true, again() {}, close() {} }),
  sharedLine: () => null,
}));
mock.module('../data/api/play', () => ({
  getWebTable: async () => null,
  heartbeatTable: async () => ({ version: 0 }),
  isWebTable: (t: { web?: unknown } | null) => !!t?.web,
  joinWebTable: async () => ({}),
  leaveTable: async (id: string) => void left.push(id),
}));
// What was not sealed comes back as it is, as in a chat.
mock.module('../data/crypto', () => ({
  decryptFromPeer: async (_: string, text: string) => text.replace(/^soc1\./, ''),
  isEnvelope: (text: string) => text.startsWith('soc1.'),
  encryptForPeerOrFail: async () => Promise.reject(new Error('offline')),
  ensurePeerIdentityCurrent: async () => {},
}));
mock.module('../data/character/store', () => ({ onMyLook: () => () => {}, myLook: () => undefined }));
mock.module('../data/play-chat', () => ({ refreshChatTables() {} }));
mock.module('../data/play-store', () => ({ alsoAt() {} }));
mock.module('../data/web-games/shown', () => ({ onDraws: () => () => {}, myCard: () => ({ name: 'Nzinga', picture: false }), smallPicture: async () => undefined }));

const { bytesToB64url, utf8Encode } = await import('../data/crypto/encoding');
const { keyFrom, opener } = await import('../data/web-games/sealed');
const at = await import('../data/web-games/at-table');

const person = (user_id: string, seat: number) => ({ user_id, name: user_id, username: user_id, avatar: '', seat });
const table = { id: 't1', web: { id: 'trumuno', build: 'b', name: 'T', seats: 2 }, origin: 'table', people: [person('nzinga', 0), person('beto', 1)], version: 1, requests: [] } as unknown as WebTable;
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

beforeEach(() => {
  signed.in = true;
  who.id = 'nzinga';
  sent.length = left.length = 0;
  at.startWebTable(table, { opened: true });
});

describe('the table that this phone is at', () => {
  test('a key that nobody sealed is no key, and a sealed one is', async () => {
    ears.came('beto');
    ears.open();
    const [low] = Array.from({ length: 3000 }, () => keyFrom(nacl.randomBytes(32), 1)!).sort((a, b) => (a.kid < b.kid ? -1 : 1));
    const open = opener({ table: 't1' });
    const given = JSON.stringify({ zwo: 'table-key', table: 't1', key: bytesToB64url(low.key), gen: 1 });
    const under = () => sent.filter(([t]) => t === 'zwo.game').map(([, b]) => open.kidOf(b));
    for (const box of [given, `${given}`, JSON.stringify(given)]) ears.heard('beto', 'zwo.key', utf8Encode(JSON.stringify({ t: 'key', box })));
    await wait(1300);
    expect(under().length).toBeGreaterThan(0);
    expect(under()).not.toContain(low.kid);
    // It waited, after ones that were none. The same thing sealed is the key.
    ears.heard('beto', 'zwo.key', utf8Encode(JSON.stringify({ t: 'key', box: `soc1.${given}` })));
    await wait(2200);
    expect(under()).toContain(low.kid);
    at.leaveWebTable();
    expect(left).toEqual(['t1']);
  }, 10_000);

  test('opened on another phone, this one closes and does not take the person from the table', async () => {
    ears.open();
    ears.lost('elsewhere');
    expect(at.getWebTableState().ended).toBe('elsewhere');
    at.leaveWebTable();
    await wait(5);
    expect(left).toEqual([]);
    expect(at.getWebTableState().table).toBeNull();
  });
});
