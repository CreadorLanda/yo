import { beforeEach, expect, mock, test } from 'bun:test';

import { choicesDue } from '@/data/old-choices-due';
import { readKept, stepLeft, type SignupStep } from '@/data/signup-steps';

/**
 * A sign-up from the code of the phone to the last screen, with the app closed
 * at every point of it (#813). What the server knows moves with each step saved;
 * what the phone kept is the last screen that was open.
 */
const store = new Map<string, string>();
mock.module('expo-secure-store', () => ({
  getItemAsync: async (k: string) => store.get(k) ?? null,
  setItemAsync: async (k: string, v: string) => void store.set(k, v),
  deleteItemAsync: async (k: string) => void store.delete(k),
}));
let mine: Record<string, unknown> | null = null;
let server: () => Promise<Record<string, unknown>> = async () => ({});
mock.module('@/data/auth-store', () => ({ getCurrentUser: () => mine, setUser: async (u: Record<string, unknown>) => void (mine = u) }));
mock.module('@/data/api/users', () => ({ me: () => server() }));

const fresh = { id: 'ana', display_name: '', username_pending: true };
const named = { ...fresh, display_name: 'Ana' };
const done = { id: 'ana', display_name: 'Ana' };
const at = (step: SignupStep, userId = 'ana') => ({ userId, step });

beforeEach(() => store.clear());

test('closed on any screen, it opens on that one', () => {
  expect(stepLeft(fresh, at('email'))).toBe('email');
  expect(stepLeft(fresh, at('profile'))).toBe('profile');
  expect(stepLeft(named, at('pin'))).toBe('pin');
  expect(stepLeft(named, at('username'))).toBe('username');
  expect(stepLeft(done, at('permissions'))).toBe('permissions');
});

test('closed between saving a step and the next screen, it goes on with the next', () => {
  expect(stepLeft(fresh, null)).toBe('profile');
  expect(stepLeft({ ...fresh, email_verified: true }, at('email'))).toBe('profile');
  expect(stepLeft(named, at('profile'))).toBe('pin');
  expect(stepLeft(done, at('username'))).toBe('permissions');
});

test('an account that stopped long ago, or on another phone, is asked what is missing', () => {
  expect(stepLeft(named, null)).toBe('username');
  expect(stepLeft(named, at('permissions', 'somebody else'))).toBe('username');
});

test('whoever finished goes in', () => {
  expect(stepLeft(done, null)).toBeNull();
  expect(stepLeft(done, at('username', 'somebody else'))).toBeNull();
});

test('what cannot be read is no step', () => {
  for (const raw of [null, '', '{', 'null', '3', '{"userId":"ana"}', '{"userId":"ana","step":"tabs"}', '{"userId":1,"step":"pin"}']) expect(readKept(raw)).toBeNull();
});

test('an old session learns from the server that there is a name to choose, once, and not without a network', async () => {
  const { nameStillToChoose, signupLeft } = await import('@/data/signup');
  mine = { id: 'ana', display_name: 'Ana' };
  let calls = 0;
  server = async () => {
    calls++;
    throw new Error('Network request failed');
  };
  expect(await nameStillToChoose()).toBe(false);
  server = async () => (calls++, named);
  expect(await nameStillToChoose()).toBe(true);
  expect(await signupLeft(mine as typeof named)).toBe('username');
  expect(await nameStillToChoose()).toBe(false);
  expect(calls).toBe(2);
});

test('of the old switches, only what the old screen left off is asked about', () => {
  const off = { messages: false, groups: false, stories: false };
  const on = { messages: true, groups: true, stories: true };
  const ask = (prefs: typeof off, contactsVisible: boolean, isPublic = true, phoneAllows = true) => choicesDue({ prefs, contactsVisible, isPublic, phoneAllows });
  expect(ask(off, false)).toEqual(['notices', 'found']);
  expect(ask(on, true)).toEqual([]);
  expect(ask({ ...off, stories: true }, true)).toEqual([]);
  expect(ask(off, true, true, false)).toEqual([]);
  expect(ask(on, false, false)).toEqual([]);
});
