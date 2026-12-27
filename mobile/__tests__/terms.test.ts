import { afterEach, beforeEach, expect, mock, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const stored = new Map<string, string>();
let slowRead: Promise<void> | null = null;
mock.module('expo-secure-store', () => ({
  getItemAsync: async (k: string) => {
    const v = stored.get(k) ?? null;
    await slowRead;
    return v;
  },
  setItemAsync: async (k: string, v: string) => void stored.set(k, v),
  deleteItemAsync: async (k: string) => void stored.delete(k),
}));

const sent: string[] = [];
let answer: () => Promise<void> = async () => {};
mock.module('../data/api/terms', () => ({
  acceptTermsVersion: async (v: string) => {
    sent.push(v);
    await answer();
  },
}));

const { TERMS_VERSION, parseAcceptance, termsDate, termsNeeded } = await import('../data/terms/model');
const { en } = await import('../data/terms/en');
const { pt } = await import('../data/terms/pt');
const { privacyPolicyUrl, termsText } = await import('../data/terms/text');
const { termsPages } = await import('../scripts/terms.mjs');

const KEY = 'terms.accepted.v1';
const kept = () => JSON.parse(stored.get(KEY) ?? 'null');

/** The store as a fresh start of the app finds it. */
let starts = 0;
async function start(): Promise<typeof import('../data/terms-store')> {
  starts += 1;
  return import(`../data/terms-store?start=${starts}`);
}

beforeEach(() => {
  stored.clear();
  sent.length = 0;
  answer = async () => {};
  slowRead = null;
});
afterEach(() => stored.clear());

test('asked until this version is accepted by whoever is here', () => {
  const mine = { version: TERMS_VERSION, userId: 'me', sent: true };
  expect(termsNeeded(null, null)).toBe(true);
  expect(termsNeeded(null, 'me')).toBe(true);
  expect(termsNeeded({ ...mine, version: '2020-01-01' }, 'me')).toBe(true);
  expect(termsNeeded(mine, 'me')).toBe(false);
  // Accepted before registering: good for the account that comes out of it.
  expect(termsNeeded({ ...mine, userId: null }, 'me')).toBe(false);
  // A session that ended leaves it for the same person, not for another.
  expect(termsNeeded(mine, null)).toBe(false);
  expect(termsNeeded(mine, 'someone else')).toBe(true);
});

test('what cannot be read as an acceptance is none', () => {
  for (const raw of [null, '', 'x', 'null', '1', '{}', '{"version":3}']) expect(parseAcceptance(raw)).toBeNull();
  expect(parseAcceptance('{"version":"2026-12-26","userId":5}')).toEqual({ version: '2026-12-26', userId: null, sent: false });
});

test('accepted before registering, it reaches the account after signing in, once', async () => {
  const terms = await start();
  await terms.bootstrapTerms();
  terms.acceptTerms(null);
  expect(sent).toEqual([]);
  expect(kept()).toEqual({ version: TERMS_VERSION, userId: null, sent: false });
  await terms.recordTerms('me');
  expect(sent).toEqual([TERMS_VERSION]);
  expect(kept()).toEqual({ version: TERMS_VERSION, userId: 'me', sent: true });
  await (await start()).recordTerms('me');
  expect(sent).toHaveLength(1);
});

test('a server that does not answer is tried again on the next start', async () => {
  const terms = await start();
  await terms.bootstrapTerms();
  answer = async () => {
    throw new Error('offline');
  };
  terms.acceptTerms('me');
  await Bun.sleep(0);
  expect(kept().sent).toBe(false);
  answer = async () => {};
  await (await start()).recordTerms('me');
  expect(sent).toHaveLength(2);
  expect(kept().sent).toBe(true);
});

test('nothing is recorded for somebody who has not accepted', async () => {
  const terms = await start();
  await terms.recordTerms('me');
  stored.set(KEY, JSON.stringify({ version: TERMS_VERSION, userId: 'me', sent: true }));
  await (await start()).recordTerms('someone else');
  expect(sent).toEqual([]);
  expect(kept().userId).toBe('me');
});

test('signing out while the server answers leaves nothing behind', async () => {
  const terms = await start();
  await terms.bootstrapTerms();
  let done = () => {};
  answer = () => new Promise((r) => (done = r));
  terms.acceptTerms('me');
  await Bun.sleep(0);
  await terms.forgetTerms();
  done();
  await Bun.sleep(0);
  expect(stored.has(KEY)).toBe(false);
});

test('a slow read does not undo an answer given meanwhile', async () => {
  let release = () => {};
  slowRead = new Promise((r) => (release = r));
  const terms = await start();
  const reading = terms.bootstrapTerms();
  terms.acceptTerms(null);
  release();
  await reading;
  await terms.recordTerms('me');
  expect(sent).toEqual([TERMS_VERSION]);
});

test('both languages say the same number of things in the same order', () => {
  const shape = (x: typeof en) => x.sections.map((s) => s.body.map((b) => (typeof b === 'string' ? 1 : [b.length])));
  expect(shape(pt)).toEqual(shape(en));
  expect(termsText('pt')).toBe(pt);
  expect(termsText('en')).toBe(en);
  expect(privacyPolicyUrl('pt')).toContain('/docs/pt/security/privacy-policy.md');
  expect(privacyPolicyUrl('en')).toContain('/docs/security/privacy-policy.md');
});

test('the pages in docs say what the app shows', () => {
  for (const { file, text } of termsPages()) expect(readFileSync(file, 'utf8')).toBe(text);
});

test('the server accepts the version the app asks for', () => {
  const go = readFileSync(join(import.meta.dir, '../../server/internal/modules/terms/model.go'), 'utf8');
  expect(/var versions = \[\]string\{([^}]*)\}/.exec(go)?.[1]).toContain(`"${TERMS_VERSION}"`);
});

test('the date is the one written, wherever the phone is', () => {
  expect(termsDate('2026-12-26', 'en')).toBe('December 26, 2026');
});
