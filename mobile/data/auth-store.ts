import * as SecureStore from 'expo-secure-store';
import { useSyncExternalStore } from 'react';

import { authLogout } from './api/auth';
import type { ApiUser, Tokens } from './api/auth';
import { ACCESS_KEY, REFRESH_KEY, SESSION_STORAGE } from './api/client';
import { clearLies, secureLieStore } from './game-secrets';
import { makeReadableWhileLocked } from './locked-readable';
import { phoneIsLocked } from './phone-lock';
import { sessionStarted } from './session-ended';
import { forgetTerms } from './terms-store';

/**
 * Authenticated-session store, persisted to the OS keychain via
 * expo-secure-store. The API client reads the tokens directly from
 * SecureStore; this module owns the *user* cache + reactive hook so
 * screens can re-render when sign-in / sign-out happens.
 */

const USER_KEY = 'auth.user';
/**
 * The signed-in number, kept on the device.
 *
 * The server stores only a hash of it — deliberately, so a breach cannot
 * hand out phone numbers — which means it can never tell us what ours is.
 * The device is the only place that can answer, so it keeps its own copy.
 */
const PHONE_KEY = 'auth.phone';
/** Whose history is still on this phone after a session ended by itself. */
const LEFT_BEHIND_KEY = 'auth.left_behind';
/** Set once the session was moved to storage a locked iPhone can read. */
const READABLE_KEY = 'auth.readable_locked.v1';

let cachedUser: ApiUser | null = null;
let booted = false;
const listeners = new Set<() => void>();

function emit() {
  listeners.forEach((l) => l());
}

function subscribe(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}

// One-time load at app startup so screens that mount before bootstrap
// finishes don't flash a logged-out view. Safe to call multiple times.
/**
 * In flight, so a second caller waits for the answer instead of being told
 * there is no session.
 *
 * The flag alone was a race: `booted` was set before the `await`, so anything
 * that called this while the keychain read was still running got `cachedUser`
 * — still null — and concluded the person was signed out. A reply typed into
 * a notification does exactly that on a cold start, which is how it silently
 * sent nothing.
 */
let booting: Promise<ApiUser | null> | null = null;

export async function bootstrapAuth(): Promise<ApiUser | null> {
  // In-flight first: `booted` only flips once the read has finished, so a
  // caller arriving mid-read joins it instead of reading a still-null cache.
  if (booting) return booting;
  if (booted) return cachedUser;
  booting = (async () => {
    // A call can start the app on a locked iPhone, where most of its storage
    // cannot be read. That is not an answer to "who is signed in", so it is
    // not remembered as one: the next caller asks again. What the call itself
    // needs comes from `storedSession`.
    if (await phoneIsLocked()) return null;
    const user = await restoreSession();
    booted = true;
    return user;
  })().finally(() => {
    booting = null;
  });
  return booting;
}

/**
 * Who is signed in, for a call answered or refused on a locked iPhone. Only a
 * read: the app itself starts when the phone is unlocked.
 */
export async function storedSession(): Promise<ApiUser | null> {
  if (cachedUser) return cachedUser;
  try {
    const json = await SecureStore.getItemAsync(USER_KEY);
    return json ? (JSON.parse(json) as ApiUser) : null;
  } catch {
    return null;
  }
}

/** iPhone only: sessions saved before this could not be read while locked. */
async function moveSessionForLockedPhone(): Promise<void> {
  if (!isIOS()) return;
  try {
    await makeReadableWhileLocked(
      {
        get: (k) => SecureStore.getItemAsync(k),
        set: (k, v) => SecureStore.setItemAsync(k, v, SESSION_STORAGE),
        remove: (k) => SecureStore.deleteItemAsync(k),
      },
      [ACCESS_KEY, REFRESH_KEY, USER_KEY],
      READABLE_KEY,
    );
  } catch (err) {
    // Tried again on the next start; until then a locked phone cannot answer.
    console.warn('[auth] session not readable while locked yet:', err);
  }
}

// Read lazily and guarded: the unit tests load this outside React Native.
function isIOS(): boolean {
  try {
    return (require('react-native') as typeof import('react-native')).Platform.OS === 'ios';
  } catch {
    return false;
  }
}

async function restoreSession(): Promise<ApiUser | null> {
  await moveSessionForLockedPhone();
  try {
    // The keychain read is inside the try too: on Android it throws outright
    // when the entry cannot be decrypted (restored backup, changed signing
    // key). Letting that escape would reject bootstrap and leave the caller
    // with no session *and* no resolution — worse than being signed out.
    const json = await SecureStore.getItemAsync(USER_KEY);
    if (!json) return null;
    cachedUser = JSON.parse(json) as ApiUser;
    emit();
    return cachedUser;
  } catch {
    return null;
  }
}

export async function setSession(user: ApiUser, tokens: Tokens, phone?: string): Promise<void> {
  await Promise.all([
    SecureStore.setItemAsync(ACCESS_KEY, tokens.access_token, SESSION_STORAGE),
    SecureStore.setItemAsync(REFRESH_KEY, tokens.refresh_token, SESSION_STORAGE),
    SecureStore.setItemAsync(USER_KEY, JSON.stringify(user), SESSION_STORAGE),
    ...(phone ? [SecureStore.setItemAsync(PHONE_KEY, phone)] : []),
    SecureStore.deleteItemAsync(LEFT_BEHIND_KEY),
  ]);
  cachedUser = user;
  sessionStarted();
  emit();
}

/**
 * The server ended the session. Only the session goes: the messages on this
 * phone exist nowhere else in readable form, and nobody asked to erase them.
 * Whose they are is kept, for `leftBehindBySomeoneElse`.
 */
export async function dropEndedSession(): Promise<void> {
  // It can end while the app is still starting, or in a task with no screen,
  // before anything has read who was signed in.
  const userId = ((await bootstrapAuth()) ?? (await storedSession()))?.id;
  if (userId) await SecureStore.setItemAsync(LEFT_BEHIND_KEY, userId).catch(() => {});
  await Promise.all(
    [ACCESS_KEY, REFRESH_KEY, USER_KEY].map((k) => SecureStore.deleteItemAsync(k).catch(() => {})),
  );
  cachedUser = null;
  emit();
}

/** Whether what an ended session left here belongs to another account. */
export async function leftBehindBySomeoneElse(userId: string): Promise<boolean> {
  const owner = await SecureStore.getItemAsync(LEFT_BEHIND_KEY).catch(() => null);
  return !!owner && owner !== userId;
}

export async function setUser(user: ApiUser): Promise<void> {
  await SecureStore.setItemAsync(USER_KEY, JSON.stringify(user), SESSION_STORAGE);
  cachedUser = user;
  emit();
}

export async function clearSession(): Promise<void> {
  // Best-effort server-side revocation BEFORE we wipe the token locally.
  // If the network is gone, we still proceed — the local wipe is what the
  // user expects from "logout". The family-tracking on the server means a
  // stale token won't be reusable for long anyway.
  const refresh = await SecureStore.getItemAsync(REFRESH_KEY);
  if (refresh) {
    try {
      // Race against a 3s deadline — fetch in RN has no default timeout,
      // so without this a flaky network would keep the user stuck on the
      // logout dialog forever.
      await Promise.race([
        authLogout(refresh),
        new Promise<void>((_, reject) =>
          setTimeout(() => reject(new Error('logout_timeout')), 3000),
        ),
      ]);
    } catch {
      /* server unreachable / timeout — proceed with the local wipe */
    }
  }
  await Promise.all([
    SecureStore.deleteItemAsync(ACCESS_KEY),
    SecureStore.deleteItemAsync(REFRESH_KEY),
    SecureStore.deleteItemAsync(USER_KEY),
    SecureStore.deleteItemAsync(PHONE_KEY),
  ]);
  // A signed-out device keeps no game secrets of the account.
  await clearLies(secureLieStore).catch(() => {});
  // Whoever registers next here is asked for themselves.
  await forgetTerms();
  cachedUser = null;
  emit();
}

/** Reactive — re-renders subscribers when the user changes. */
export function useCurrentUser(): ApiUser | null {
  return useSyncExternalStore(subscribe, () => cachedUser);
}

/** Non-reactive sync read, for cases where you only need the current value. */
export function getCurrentUser(): ApiUser | null {
  return cachedUser;
}

/** The signed-in number, or empty when this device never recorded one. */
export async function getSessionPhone(): Promise<string> {
  try {
    return (await SecureStore.getItemAsync(PHONE_KEY)) ?? '';
  } catch {
    return '';
  }
}
