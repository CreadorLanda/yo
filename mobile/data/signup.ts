import * as SecureStore from 'expo-secure-store';
import { useEffect } from 'react';

import { me } from './api/users';
import { getCurrentUser, setUser } from './auth-store';
import { readKept, stepLeft, type HalfwayUser, type SignupStep } from './signup-steps';

const KEY = 'zwo.signup.v1';

/** The step that is on the screen now is where the sign-up goes on, if the app closes. */
export function useSignupStep(step: SignupStep): void {
  useEffect(() => {
    const userId = getCurrentUser()?.id;
    if (userId) void SecureStore.setItemAsync(KEY, JSON.stringify({ userId, step })).catch(() => {});
  }, [step]);
}

export async function signupLeft(user: HalfwayUser): Promise<SignupStep | null> {
  const raw = await SecureStore.getItemAsync(KEY).catch(() => null);
  return stepLeft(user, readKept(raw));
}

export async function endSignup(): Promise<void> {
  await SecureStore.deleteItemAsync(KEY).catch(() => {});
}

let asked: string | null = null;

/**
 * Whether the account still has a name to choose, asked of the server once while
 * the app is open: a session from before the account could say it does not know.
 */
export async function nameStillToChoose(): Promise<boolean> {
  const user = getCurrentUser();
  if (!user || asked === user.id) return false;
  const fresh = await me().catch(() => null);
  if (!fresh || getCurrentUser()?.id !== fresh.id) return false;
  asked = fresh.id;
  const left = stepLeft(fresh, null) !== null;
  if (left) await setUser(fresh);
  return left;
}
