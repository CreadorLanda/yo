import * as SecureStore from 'expo-secure-store';
import { useEffect, useState } from 'react';

/**
 * Whether the iPhone is locked, for work that can start with nobody looking:
 * a call wakes a closed app while the phone is on the table (#402).
 *
 * While it is locked iOS refuses to read what the app stores for "unlocked
 * only", which is almost everything. That refusal is not "there is no session"
 * and not "there is no app lock", and reading it that way signed people out of
 * a running app and left the app lock off until the app was closed.
 */

/** Written on every sign-in and readable only while unlocked: the test itself. */
const PROBE_KEY = 'device.install.v1';

type ReactNative = typeof import('react-native');

// Read lazily and guarded: this is reached from code that the unit tests load
// outside React Native.
function reactNative(): Pick<ReactNative, 'AppState' | 'Platform'> | null {
  try {
    return require('react-native') as ReactNative;
  } catch {
    return null;
  }
}

/** Pure part of the answer, so the rule is tested without a phone. */
export async function readsAsLocked(
  os: string | undefined,
  appState: string | null | undefined,
  probe: () => Promise<unknown>,
): Promise<boolean> {
  // On screen, the phone is unlocked. A read that fails then is broken storage,
  // and waiting for an unlock that already happened would hang the app.
  if (os !== 'ios' || appState === 'active') return false;
  try {
    await probe();
    return false;
  } catch {
    return true;
  }
}

export function phoneIsLocked(): Promise<boolean> {
  const rn = reactNative();
  return readsAsLocked(rn?.Platform?.OS, rn?.AppState?.currentState, () =>
    SecureStore.getItemAsync(PROBE_KEY),
  );
}

/** Resolves once the app can read its storage: at once, or when it is opened. */
export async function untilPhoneUnlocked(): Promise<void> {
  while (await phoneIsLocked()) await nextTimeOnScreen();
}

/**
 * False while an app started on a locked iPhone waits for it to be unlocked.
 * True from the first frame everywhere else: only a start in the background can
 * be a locked one.
 */
export function useStartedUnlocked(): boolean {
  const [unlocked, setUnlocked] = useState(() => {
    const rn = reactNative();
    return !(rn?.Platform?.OS === 'ios' && rn.AppState.currentState === 'background');
  });
  useEffect(() => {
    if (unlocked) return;
    let mounted = true;
    void untilPhoneUnlocked().then(() => mounted && setUnlocked(true));
    return () => {
      mounted = false;
    };
  }, [unlocked]);
  return unlocked;
}

function nextTimeOnScreen(): Promise<void> {
  const appState = reactNative()?.AppState;
  if (!appState) return Promise.resolve();
  return new Promise((resolve) => {
    const sub = appState.addEventListener('change', (state) => {
      if (state !== 'active') return;
      sub.remove();
      resolve();
    });
    // It may have come forward between the read and this listener.
    if (appState.currentState === 'active') {
      sub.remove();
      resolve();
    }
  });
}
