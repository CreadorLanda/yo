import { useSyncExternalStore } from 'react';

/**
 * Whether the device has an internet connection right now (#349).
 *
 * Driven by what the device reports (airplane mode, data off, no network) and,
 * when it says it is connected, by whether the internet answers once a
 * request gets nothing back (createInternetCheck). A failed request alone
 * never decides it: a server that is down or slow must not look like "you
 * have no internet", so the warning shows when the person really is offline
 * and not otherwise. Going offline
 * waits a couple of seconds, so a handover between Wi-Fi and mobile data does
 * not flash it; coming back is shown at once.
 */
export type ConnectionClock = {
  setTimer: (fn: () => void, ms: number) => unknown;
  clearTimer: (h: unknown) => void;
};

const realClock: ConnectionClock = {
  setTimer: (fn, ms) => setTimeout(fn, ms),
  clearTimer: (h) => clearTimeout(h as ReturnType<typeof setTimeout>),
};

export function createConnection(clock: ConnectionClock = realClock, graceMs = 2000) {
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

/**
 * Whether the internet answers, for when the device says it is connected and
 * it is not: a signal too weak to carry anything, a Wi-Fi with no way out that
 * the system has not noticed, a captive portal. The device only reports
 * those as offline when data is switched off, so a request or the realtime
 * socket getting no answer starts a check against hosts that are not ours.
 * Only when they fail too is it "no internet": our server being down is not.
 * While offline it checks again, more slowly each time, until one answers.
 */
export type InternetCheckDeps = {
  /** True when the internet answered. */
  probe: () => Promise<boolean>;
  clock: ConnectionClock;
  now: () => number;
  onChange: (offline: boolean) => void;
  /** Wait before each new check while offline; the last one repeats. */
  retryMs?: number[];
  /** After the internet answered, failures this soon after are the server's. */
  quietMs?: number;
};

export function createInternetCheck(d: InternetCheckDeps) {
  const retry = d.retryMs ?? [3000, 5000, 10000, 15000];
  const quietMs = d.quietMs ?? 10000;
  let offline = false;
  let running = false;
  let timer: unknown = null;
  let attempt = 0;
  let lastAnswer = -Infinity;

  const clear = () => {
    if (timer != null) {
      d.clock.clearTimer(timer);
      timer = null;
    }
  };
  const set = (next: boolean) => {
    if (next === offline) return;
    offline = next;
    d.onChange(next);
  };
  const schedule = () => {
    clear();
    if (!offline) {
      attempt = 0;
      return;
    }
    const ms = retry[Math.min(attempt, retry.length - 1)];
    attempt += 1;
    timer = d.clock.setTimer(() => {
      timer = null;
      void run();
    }, ms);
  };
  async function run() {
    if (running) return;
    running = true;
    let ok = false;
    try {
      ok = await d.probe();
    } catch {
      ok = false;
    }
    running = false;
    if (ok) lastAnswer = d.now();
    set(!ok);
    schedule();
  }

  return {
    get offline() {
      return offline;
    },
    /** A request or the socket got no answer at all. */
    failed() {
      if (running || timer != null) return;
      if (!offline && d.now() - lastAnswer < quietMs) return;
      void run();
    },
    /** Something answered, so the internet is there. */
    answered() {
      lastAnswer = d.now();
      clear();
      attempt = 0;
      set(false);
    },
    /** Check now: the device says it is back, or the app came to the front. */
    check() {
      if (running) return;
      clear();
      void run();
    },
  };
}

/**
 * Hosts the phone makers use for the same question. A captive portal answers
 * them with its own page, which does not count. Either one answering is enough.
 */
const PROBES: { url: string; ok: (r: Response) => Promise<boolean> }[] = [
  { url: 'https://clients3.google.com/generate_204', ok: async (r) => r.status === 204 },
  {
    url: 'https://captive.apple.com/hotspot-detect.html',
    ok: async (r) => r.ok && (await r.text()).includes('Success'),
  },
];

function probeInternet(timeoutMs = 5000): Promise<boolean> {
  return new Promise((resolve) => {
    let left = PROBES.length;
    let done = false;
    const finish = (answered: boolean) => {
      if (done) return;
      if (answered || --left === 0) {
        done = true;
        resolve(answered);
      }
    };
    for (const p of PROBES) {
      const ctl = new AbortController();
      const t = setTimeout(() => ctl.abort(), timeoutMs);
      fetch(p.url, { cache: 'no-store', signal: ctl.signal })
        .then(p.ok)
        .then(finish, () => finish(false))
        .finally(() => clearTimeout(t));
    }
  });
}

let deviceOffline = false;

function sync() {
  if (deviceOffline || internet.offline) connection.unreachable();
  else connection.reachable();
}

export const internet = createInternetCheck({
  probe: () => probeInternet(),
  clock: realClock,
  now: () => Date.now(),
  onChange: () => sync(),
});

/** A request or the realtime socket got no answer (see isNetworkError). */
export function reportNoAnswer() {
  if (!deviceOffline) internet.failed();
}

/** Our server answered, whatever it said. */
export function reportAnswer() {
  if (internet.offline) internet.answered();
}

function apply(s: DeviceNetwork) {
  deviceOffline = isDeviceOffline(s);
  // The device being connected again does not mean the internet answers.
  if (!deviceOffline && internet.offline) internet.check();
  sync();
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
    // require, not import(): a dynamic import copies every export of
    // react-native, and reading PushNotificationIOS crashes an iPhone.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { AppState } = require('react-native') as typeof import('react-native');
    AppState.addEventListener('change', (state) => {
      if (state === 'active' && internet.offline) internet.check();
    });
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
