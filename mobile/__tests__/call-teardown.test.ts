import { expect, test } from 'bun:test';
import { installCallTeardownGuard, isTeardownPeerConnectionNoise } from '../data/call-teardown';

const ISSUE_304 =
  'PeerConnection cannot create an answer in a state other than have-remote-offer or have-local-pranswer';

test('matches the exact unhandled rejection from issue #304', () => {
  expect(isTeardownPeerConnectionNoise(new Error(ISSUE_304))).toBe(true);
  expect(isTeardownPeerConnectionNoise(ISSUE_304)).toBe(true);
});

test('matches teardown noise variants, not real errors', () => {
  // same class on other signaling states
  expect(isTeardownPeerConnectionNoise(new Error('PeerConnection cannot create an answer in a state other than have-local-offer'))).toBe(true);
  // @livekit/react-native-webrtc after close
  expect(isTeardownPeerConnectionNoise(new Error('Peer Connection is closed'))).toBe(true);
  // livekit-client NegotiationError on a closed engine
  expect(isTeardownPeerConnectionNoise(new Error('cannot negotiate on closed engine'))).toBe(true);
  expect(isTeardownPeerConnectionNoise({ message: 'Peer Connection is closed' })).toBe(true);

  // real failures must NOT be swallowed
  expect(isTeardownPeerConnectionNoise(new Error('network request failed'))).toBe(false);
  expect(isTeardownPeerConnectionNoise(new Error('Could not join the call.'))).toBe(false);
  expect(isTeardownPeerConnectionNoise(new TypeError('x is not a function'))).toBe(false);
  expect(isTeardownPeerConnectionNoise(undefined)).toBe(false);
  expect(isTeardownPeerConnectionNoise(null)).toBe(false);
  expect(isTeardownPeerConnectionNoise('')).toBe(false);
});

test('global guard preventDefault only on teardown noise and uninstalls', () => {
  const listeners = new Map<string, EventListener[]>();
  const target = {
    addEventListener(type: string, l: EventListener) {
      listeners.set(type, [...(listeners.get(type) ?? []), l]);
    },
    removeEventListener(type: string, l: EventListener) {
      listeners.set(type, (listeners.get(type) ?? []).filter((x) => x !== l));
    },
  };

  const uninstall = installCallTeardownGuard(target);
  const fire = (reason: unknown) => {
    let prevented = false;
    const event = { type: 'unhandledrejection', reason, preventDefault() { prevented = true; } };
    for (const l of listeners.get('unhandledrejection') ?? []) (l as (e: unknown) => void)(event);
    return prevented;
  };

  expect(listeners.get('unhandledrejection')?.length).toBe(1);
  expect(fire(new Error(ISSUE_304))).toBe(true); // teardown noise swallowed
  expect(fire(new Error('network request failed'))).toBe(false); // real error passes through
  uninstall();
  expect(listeners.get('unhandledrejection')?.length).toBe(0);
});

test('guard is a no-op when there is no event target', () => {
  expect(() => installCallTeardownGuard(undefined)()).not.toThrow();
  expect(installCallTeardownGuard({} as never)).toBeTypeOf('function');
});

test('on Hermes, registers a promise rejection tracker: filters teardown noise, passes rest to default', () => {
  const g = globalThis as { HermesInternal?: unknown };
  const prevHermes = g.HermesInternal;

  let registered: { onUnhandled: (id: number, r: unknown) => void; allRejections?: boolean; onHandled?: unknown } | null = null;
  g.HermesInternal = {
    enablePromiseRejectionTracker(opts: { onUnhandled: (id: number, r: unknown) => void; allRejections?: boolean; onHandled?: unknown }) {
      registered = opts;
    },
  };

  // observe what reaches the (default) handler for non-noise rejections
  const origWarn = console.warn;
  const warned: unknown[][] = [];
  console.warn = (...args: unknown[]) => { warned.push(args); };

  try {
    const uninstall = installCallTeardownGuard();
    expect(registered).not.toBeNull();
    expect(registered!.allRejections).toBe(true);

    registered!.onUnhandled(1, new Error(ISSUE_304)); // teardown noise -> swallowed
    expect(warned.length).toBe(0);

    registered!.onUnhandled(2, new Error('network request failed')); // real error -> not swallowed
    expect(warned.length).toBe(1);

    registered!.onUnhandled(3, new Error('Peer Connection is closed')); // teardown noise -> swallowed
    expect(warned.length).toBe(1);

    uninstall();
  } finally {
    console.warn = origWarn;
    g.HermesInternal = prevHermes;
  }
});
