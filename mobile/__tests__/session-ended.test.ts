import { afterEach, beforeEach, expect, mock, test } from 'bun:test';

const store = new Map<string, string>();
/** The app is closed by the phone as it writes one of these. */
const closes = new Set<string>();
mock.module('expo-secure-store', () => ({
  AFTER_FIRST_UNLOCK: 0,
  AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY: 1,
  WHEN_UNLOCKED: 5,
  getItemAsync: async (k: string) => store.get(k) ?? null,
  setItemAsync: async (k: string, v: string) => {
    if (closes.has(k)) throw new Error('the phone closed the app');
    store.set(k, v);
  },
  deleteItemAsync: async (k: string) => void store.delete(k),
}));

const { api } = await import('@/data/api/client');
// Its own copy: other tests put a stand-in in place of the store, for the whole run.
const { bootstrapAuth, dropEndedSession, getCurrentUser, leftBehindBySomeoneElse, setSession } = (await import(
  '@/data/auth-store?session-ended' as string
)) as typeof import('@/data/auth-store');
const { onSessionEnded, sessionStarted } = await import('@/data/session-ended');

/**
 * On 2026-12-22 a phone lost the answer to a refresh. The app stayed open,
 * signed in to the eye, with every request refused and nothing on screen.
 */
const realFetch = globalThis.fetch;
let refreshAnswer: () => Response | Promise<Response>;
let ended = 0;
let stop = () => {};

const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status });
const user = (id: string) => ({ id, username: id }) as never;
const tokens = (n: string) => ({ access_token: `a${n}`, refresh_token: `r${n}` }) as never;

beforeEach(async () => {
  closes.clear();
  store.clear();
  ended = 0;
  sessionStarted();
  stop = onSessionEnded(() => (ended += 1));
  await setSession(user('ana'), tokens('1'));
  globalThis.fetch = (async (url: string, init?: RequestInit) => {
    if (String(url).endsWith('/api/auth/refresh')) return refreshAnswer();
    const auth = (init?.headers as Record<string, string>)?.Authorization;
    return auth === 'Bearer a2' ? json(200, { ok: true }) : json(401, { error: 'expired_token' });
  }) as never;
});
afterEach(async () => {
  stop();
  // The client shares one refresh between requests until the next tick.
  await new Promise((r) => setTimeout(r, 1));
  globalThis.fetch = realFetch;
});

test('a refused refresh ends the session, once for any number of requests', async () => {
  refreshAnswer = () => json(401, { error: 'invalid_refresh' });
  await Promise.allSettled([api.get('/api/chats'), api.get('/api/channels')]);
  await api.get('/api/calls').catch(() => {});
  expect(ended).toBe(1);
});

test('no answer, a busy server or a broken one do not end it', async () => {
  const answers: (() => Response | Promise<Response>)[] = [
    () => Promise.reject(new TypeError('Network request failed')),
    () => json(429, { error: 'rate_limited' }),
    () => json(500, { error: 'internal' }),
  ];
  for (const answer of answers) {
    refreshAnswer = answer;
    await api.get('/api/chats').catch(() => {});
    await new Promise((r) => setTimeout(r, 1));
  }
  expect(ended).toBe(0);
  expect(store.get('auth.refresh')).toBe('r1');
});

test('a refusal of a token that was renewed meanwhile is retried with the new one', async () => {
  refreshAnswer = () => {
    store.set('auth.access', 'a2');
    store.set('auth.refresh', 'r2');
    return json(401, { error: 'invalid_refresh' });
  };
  expect(await api.get<{ ok: boolean }>('/api/chats')).toEqual({ ok: true });
  expect(ended).toBe(0);
});

test('whoever listens late still hears it', async () => {
  refreshAnswer = () => json(401, { error: 'invalid_refresh' });
  stop();
  await api.get('/api/chats').catch(() => {});
  let late = 0;
  stop = onSessionEnded(() => (late += 1));
  expect(late).toBe(1);
});

test('ended before anything read who was signed in: whose history it is is still kept', async () => {
  // A second copy of the store, as in a task that Android starts with no screen.
  const fresh = await import('@/data/auth-store?fresh' as string);
  expect(fresh.getCurrentUser()).toBeNull();
  await fresh.dropEndedSession();
  expect(await fresh.leftBehindBySomeoneElse('rui')).toBe(true);
  expect(store.has('auth.refresh')).toBe(false);
});

test('only the session goes, and the history left here is for the same person', async () => {
  await dropEndedSession();
  expect(getCurrentUser()).toBeNull();
  expect(store.has('auth.access') || store.has('auth.refresh') || store.has('auth.user')).toBe(false);
  expect(await leftBehindBySomeoneElse('ana')).toBe(false);
  expect(await leftBehindBySomeoneElse('rui')).toBe(true);
  await setSession(user('ana'), tokens('3'));
  expect(await leftBehindBySomeoneElse('rui')).toBe(false);
  expect((await bootstrapAuth())?.id).toBe('ana');
});

test('closed by the phone in the middle of a renewal, it goes on with the new refresh token', async () => {
  // With the old one the server takes the next renewal for a stolen copy, and ends the session: somebody lost it in a game.
  refreshAnswer = () => json(200, { tokens: tokens('2') });
  closes.add('auth.access');
  await api.get('/api/chats').catch(() => {});
  expect([store.get('auth.refresh'), store.get('auth.access')]).toEqual(['r2', 'a1']);
  closes.clear();
  await new Promise((r) => setTimeout(r, 1));
  expect(await api.get<unknown>('/api/chats')).toEqual({ ok: true });
  expect(ended).toBe(0);
});

test('an ended session leaves its number, for the way back to the same account', async () => {
  await setSession(user('ana'), tokens('1'), '+244923456789');
  await dropEndedSession();
  expect(store.get('auth.phone')).toBe('+244923456789');
});
