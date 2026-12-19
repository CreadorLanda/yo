import { useSyncExternalStore } from 'react';

/**
 * Whether the device has an internet connection right now (#349).
 *
 * Driven only by what the device itself reports (airplane mode, no signal, a
 * Wi-Fi with no way out), never guessed from failed requests: a server that is
 * down or slow must not look like "you have no internet", so the warning
 * shows when the person really is offline and not otherwise. Going offline
 * waits a couple of seconds, so a handover between Wi-Fi and mobile data does
 * not flash it; coming back is shown at once.
 */
export type ConnectionClock = {
  setTimer: (fn: () => void, ms: number) => unknown;
  clearTimer: (h: unknown) => void;
};

export function createConnection(
  clock: ConnectionClock = {
    setTimer: (fn, ms) => setTimeout(fn, ms),
    clearTimer: (h) => clearTimeout(h as ReturnType<typeof setTimeout>),
  },
  graceMs = 2000,
) {
  let online = true;
  let pending: unknown = null;
  const listeners = new Set<() => void>();
  const emit = () => listeners.forEach((l) => l());

  return {
    get online() {
      return online;
    },
    reachable() {
      if (pending != null) {
        clock.clearTimer(pending);
        pending = null;
      }
      if (!online) {
        online = true;
        emit();
      }
    },
    unreachable() {
      if (!online || pending != null) return;
      pending = clock.setTimer(() => {
        pending = null;
        online = false;
        emit();
      }, graceMs);
    },
    subscribe(l: () => void) {
      listeners.add(l);
      return () => {
        listeners.delete(l);
      };
    },
  };
}

export const connection = createConnection();

/** What the device reports; `undefined` means it does not know, which is not offline. */
export type DeviceNetwork = { isConnected?: boolean; isInternetReachable?: boolean };

export function isDeviceOffline(s: DeviceNetwork): boolean {
  return s.isConnected === false || s.isInternetReachable === false;
}

function apply(s: DeviceNetwork) {
  if (isDeviceOffline(s)) connection.unreachable();
  else connection.reachable();
}

let watching = false;

/**
 * Start following the device's network state. The native module is loaded on
 * use: on a build made before it existed this does nothing, and the warning
 * simply never shows, rather than showing wrongly.
 */
export async function watchDeviceNetwork(): Promise<void> {
  if (watching) return;
  watching = true;
  try {
    const Network = await import('expo-network');
    apply(await Network.getNetworkStateAsync());
    Network.addNetworkStateListener(apply);
  } catch {
    watching = false;
  }
}

/** True while the server can be reached. */
export function useOnline(): boolean {
  return useSyncExternalStore(
    connection.subscribe,
    () => connection.online,
    () => true,
  );
}

/**
 * An error from a request that never got an answer (no connection, timeout),
 * as opposed to one the server gave (which carries an HTTP status).
 */
export function isNetworkError(e: unknown): boolean {
  if (e == null || typeof e !== 'object') return false;
  if (typeof (e as { status?: unknown }).status === 'number') return false;
  const msg = String((e as { message?: unknown }).message ?? '');
  return (e as { name?: string }).name === 'TypeError' || /network request failed|failed to fetch|timed out|network/i.test(msg);
}

/** A failed request that happened because the device is offline, not because the server is. */
export function isOfflineError(e: unknown): boolean {
  return isNetworkError(e) && !connection.online;
}
