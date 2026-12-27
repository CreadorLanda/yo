import * as SecureStore from 'expo-secure-store';
import { useSyncExternalStore } from 'react';

import { acceptTermsVersion } from './api/terms';
import { parseAcceptance, TERMS_VERSION, termsNeeded, type Acceptance } from './terms/model';

/**
 * Whether the terms were accepted on this phone, and by whom.
 *
 * They are asked for before there is an account, so the answer lives here
 * first and reaches the server once somebody is signed in. Kept beside the
 * session rather than in the encrypted database, which only opens for one.
 *
 * Signing out forgets it (`clearSession`), not `resetAllStores`: whoever
 * registers next on this phone is asked before registering, while a person
 * whose session merely ended is not asked twice.
 */
const KEY = 'terms.accepted.v1';

let acceptance: Acceptance | null = null;
let loaded = false;
let loading: Promise<void> | null = null;
/** Moves on whenever the answer is given or forgotten here, so a slow read does not undo it. */
let turn = 0;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
};

/** Read what was accepted. Never rejects: what cannot be read is asked again. */
export function bootstrapTerms(): Promise<void> {
  loading ??= (async () => {
    const from = turn;
    const raw = await SecureStore.getItemAsync(KEY).catch(() => null);
    if (turn === from) acceptance = parseAcceptance(raw);
    loaded = true;
    emit();
  })();
  return loading;
}

function keep(next: Acceptance): void {
  turn += 1;
  acceptance = next;
  loaded = true;
  emit();
  // Not kept, it is asked again on the next start: better than losing the answer now.
  void SecureStore.setItemAsync(KEY, JSON.stringify(next)).catch(() => {});
}

/** Whether to ask now. False until the phone has answered: the splash is still up. */
export function useTermsNeeded(userId: string | null): boolean {
  return useSyncExternalStore(subscribe, () => loaded && termsNeeded(acceptance, userId));
}

/** An earlier version was accepted here, so what is asked about is a change. */
export function useTermsChanged(): boolean {
  return useSyncExternalStore(subscribe, () => !!acceptance && acceptance.version !== TERMS_VERSION);
}

/** Accept the version in force. Signed in, it goes on the account at once. */
export function acceptTerms(userId: string | null): void {
  keep({ version: TERMS_VERSION, userId, sent: false });
  if (userId) void recordTerms(userId);
}

/**
 * Put what was accepted on the account, once somebody is signed in.
 *
 * Quiet when it fails: the acceptance stands on the phone, and the next start
 * tries again.
 */
export async function recordTerms(userId: string): Promise<void> {
  await bootstrapTerms();
  if (!acceptance || termsNeeded(acceptance, userId)) return;
  if (acceptance.userId !== userId) keep({ ...acceptance, userId, sent: false });
  else if (acceptance.sent) return;
  const from = turn;
  try {
    await acceptTermsVersion(TERMS_VERSION);
  } catch {
    return;
  }
  // Signed out meanwhile, or accepted again: this answer is about what was.
  if (turn === from && acceptance) keep({ ...acceptance, sent: true });
}

/** Signed out for good: the next person on this phone answers for themselves. */
export async function forgetTerms(): Promise<void> {
  turn += 1;
  acceptance = null;
  loaded = true;
  emit();
  await SecureStore.deleteItemAsync(KEY).catch(() => {});
}
