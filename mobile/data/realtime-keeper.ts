/**
 * Keeps one realtime socket alive for as long as a screen wants it.
 *
 * Each screen that listens used to open its socket once and reconnect only
 * when `onclose` fired. A socket can die without that: iOS drops it while the
 * app is in the background, a phone moves from Wi-Fi to mobile data, a NAT
 * forgets an idle connection. The screen then looked live and received
 * nothing, and only leaving and opening the chat again (a new socket) brought
 * the messages back. Nothing fetched what arrived while the socket was down
 * either.
 *
 * So this:
 *  - reconnects with a backoff on close, on failure, and when there is no
 *    token yet, instead of giving up;
 *  - starts a fresh socket when the app comes back from the background,
 *    because the old one cannot be trusted to have survived;
 *  - calls `onReconnect` each time a socket opens after the first, so the
 *    screen can fetch what it missed, and `onFirstOpen` on the first.
 *
 * Pure: the socket opener and the app-state source are passed in, so the
 * logic is testable without React Native.
 */

// `onopen` is set, never called, by the keeper: typed loosely so a real
// WebSocket (whose handler takes an Event) fits.
export type LiveSocket = { close: () => void; onopen: ((ev: any) => void) | null };

export type AppStateSource = {
  currentState: string;
  addEventListener: (type: 'change', listener: (state: string) => void) => { remove: () => void };
};

export type RealtimeKeeperDeps<E> = {
  /** Opens a socket, or resolves null when there is no session yet. */
  open: (onEvent: (ev: E) => void, onClose: () => void) => Promise<LiveSocket | null>;
  appState?: AppStateSource;
  setTimer?: (fn: () => void, ms: number) => unknown;
  clearTimer?: (handle: unknown) => void;
};

const openListeners = new Set<() => void>();

/** Run `fn` every time any realtime socket opens, first open included. */
export function onRealtimeOpen(fn: () => void): () => void {
  openListeners.add(fn);
  return () => {
    openListeners.delete(fn);
  };
}

/** 1 s, 2 s, 4 s … up to 30 s between attempts. */
export function retryDelay(attempt: number): number {
  return Math.min(30_000, 1000 * 2 ** Math.min(attempt, 5));
}

export function keepRealtimeWith<E>(
  deps: RealtimeKeeperDeps<E>,
  onEvent: (ev: E) => void,
  onReconnect?: () => void,
  onFirstOpen?: () => void,
): () => void {
  const setTimer = deps.setTimer ?? ((fn: () => void, ms: number) => setTimeout(fn, ms));
  const clearTimer = deps.clearTimer ?? ((h: unknown) => clearTimeout(h as ReturnType<typeof setTimeout>));

  let stopped = false;
  let sock: LiveSocket | null = null;
  let retry: unknown = null;
  let attempt = 0;
  let everOpened = false;
  // Each attempt has a number; a socket that is no longer the current
  // attempt (closed on purpose, or superseded) must not schedule anything.
  let generation = 0;

  const schedule = () => {
    if (stopped || retry != null) return;
    const wait = retryDelay(attempt);
    attempt += 1;
    retry = setTimer(() => {
      retry = null;
      connect();
    }, wait);
  };

  const connect = () => {
    if (stopped) return;
    const mine = ++generation;
    deps
      .open(
        (ev) => {
          if (!stopped && mine === generation) onEvent(ev);
        },
        () => {
          if (stopped || mine !== generation) return;
          sock = null;
          schedule();
        },
      )
      .then((s) => {
        if (stopped || mine !== generation) {
          s?.close();
          return;
        }
        if (!s) {
          schedule();
          return;
        }
        sock = s;
        s.onopen = () => {
          if (stopped || mine !== generation) return;
          attempt = 0;
          openListeners.forEach((fn) => fn());
          if (everOpened) onReconnect?.();
          else onFirstOpen?.();
          everOpened = true;
        };
      })
      .catch(() => {
        if (!stopped && mine === generation) schedule();
      });
  };

  const restart = () => {
    if (stopped) return;
    generation += 1;
    sock?.close();
    sock = null;
    if (retry != null) {
      clearTimer(retry);
      retry = null;
    }
    attempt = 0;
    connect();
  };

  let wasAway = false;
  const sub = deps.appState?.addEventListener('change', (state) => {
    if (state === 'background') wasAway = true;
    else if (state === 'active' && wasAway) {
      wasAway = false;
      restart();
    }
  });

  connect();

  return () => {
    stopped = true;
    generation += 1;
    sub?.remove();
    if (retry != null) clearTimer(retry);
    sock?.close();
    sock = null;
  };
}
