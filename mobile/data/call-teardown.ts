/**
 * Swallow only the PeerConnection noise that fires when a call is torn down.
 *
 * Issue #304: when the last other person leaves, the app disconnects at the
 * moment the server sends a renegotiation offer. `livekit-client` then fails
 * inside its own async `onOffer`/`onAnswer`/renegotiation chain with
 * "PeerConnection cannot create an answer in a state other than
 * have-remote-offer or have-local-pranswer" (or "Peer Connection is closed"
 * / "cannot negotiate on closed engine") as an *unhandled promise rejection*.
 *
 * The call itself ends correctly; nothing in app code can `.catch` these —
 * they are rejected inside `livekit-client`, which exposes no
 * PeerConnection-error event and forwards nothing to `LiveKitRoom.onError`.
 * A global `unhandledrejection` hook that swallows *only* this known
 * teardown noise keeps the dev-client red toast / console noise away without
 * hiding real errors.
 */

const TEARDOWN_PEER_CONNECTION_PATTERNS: RegExp[] = [
  // The exact string from issue #304 ("have-local-pranswer"), and the same
  // class on other signaling states ("have-local-offer", "closed", ...).
  /PeerConnection cannot create (an answer|an offer) in a state other than/i,
  // `@livekit/react-native-webrtc` throws this from addIceCandidate/addTrack/removeTrack after close.
  /Peer Connection is closed/i,
  /PeerConnection is closed/i,
  // `livekit-client` NegotiationError when the engine/PC is already closed.
  /cannot negotiate on closed engine/i,
  /negotiation aborted/i,
];

/** True for PeerConnection renegotiation rejections caused by tearing the room down. */
export function isTeardownPeerConnectionNoise(reason: unknown): boolean {
  const message =
    reason instanceof Error
      ? `${reason.name}: ${reason.message}`
      : typeof reason === 'string'
        ? reason
        : reason && typeof (reason as { message?: unknown }).message === 'string'
          ? String((reason as { message?: unknown }).message)
          : '';
  if (!message) return false;
  return TEARDOWN_PEER_CONNECTION_PATTERNS.some((re) => re.test(message));
}

/**
 * Hermes promise-rejection tracker (React Native 0.81).
 *
 * React Native does NOT expose a global `unhandledrejection` event in
 * RN/Hermes. On Hermes, `react-native/Libraries/Core/polyfillPromise.js`
 * calls `HermesInternal.enablePromiseRejectionTracker(...)` in `__DEV__`
 * with `react-native/Libraries/promiseRejectionTrackingOptions`, whose
 * `onUnhandled(id, rejection)` logs a LogBox warning ("Possible unhandled
 * promise rejection" / the dev-client red toast). There is no
 * `addEventListener('unhandledrejection')`. So on native we register our
 * own tracker that swallows ONLY teardown noise and passes every other
 * rejection to the default handler.
 */
type HermesRejectionTracker = {
  allRejections?: boolean;
  onUnhandled: (id: number, rejection: unknown) => void;
  onHandled?: (id: number, rejection?: unknown) => void;
};

type HermesInternal = {
  enablePromiseRejectionTracker?: (options: HermesRejectionTracker) => void;
};

function defaultRejectionOptions(): HermesRejectionTracker | undefined {
  try {
    // react-native/Libraries/promiseRejectionTrackingOptions (no bundled types).
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const mod = require('react-native/Libraries/promiseRejectionTrackingOptions') as
      | { default?: HermesRejectionTracker }
      | HermesRejectionTracker;
    return (mod as { default?: HermesRejectionTracker }).default ?? (mod as HermesRejectionTracker);
  } catch {
    return undefined;
  }
}

/** Fallback when React Native's own handler can't be loaded. */
function defaultOnUnhandled(id: number, rejection: unknown): void {
  // eslint-disable-next-line no-console
  console.warn(`Possible unhandled promise rejection (id: ${id}):`, rejection);
}

type RejectionTarget = {
  addEventListener: (type: string, listener: EventListenerOrEventListenerObject) => void;
  removeEventListener: (type: string, listener: EventListenerOrEventListenerObject) => void;
};

/**
 * Install a global unhandled-rejection guard.
 *
 * - Native (React Native / Hermes): `HermesInternal.enablePromiseRejectionTracker`
 *   with an `onUnhandled` that ignores {@link isTeardownPeerConnectionNoise}
 *   and forwards everything else to React Native's default handler.
 * - Web (non-Hermes): `unhandledrejection` + `preventDefault()` for matching
 *   rejections only.
 *
 * Only known teardown PeerConnection noise is filtered; real rejections are
 * untouched. Native has no uninstaller (`enablePromiseRejectionTracker`
 * replaces the tracker); the returned function restores the default tracker
 * on Hermes and removes the listener on web.
 */
export function installCallTeardownGuard(target?: RejectionTarget): () => void {
  const g = globalThis as {
    HermesInternal?: HermesInternal;
  } & Partial<RejectionTarget>;

  const hermes = g.HermesInternal;
  if (hermes && typeof hermes.enablePromiseRejectionTracker === 'function') {
    const defaults = defaultRejectionOptions();
    const onUnhandled = (id: number, rejection: unknown): void => {
      if (isTeardownPeerConnectionNoise(rejection)) return; // swallow only teardown noise
      (defaults?.onUnhandled ?? defaultOnUnhandled)(id, rejection); // pass the rest through
    };
    hermes.enablePromiseRejectionTracker({
      allRejections: defaults?.allRejections ?? true,
      onUnhandled,
      onHandled: defaults?.onHandled,
    });
    return () => {
      if (defaults && hermes.enablePromiseRejectionTracker) hermes.enablePromiseRejectionTracker(defaults);
    };
  }

  const t = (target ?? g) as RejectionTarget | undefined;
  if (!t || typeof t.addEventListener !== 'function') return () => {};
  const handler = ((event: Event & { reason?: unknown }) => {
    if (isTeardownPeerConnectionNoise(event.reason)) {
      event.preventDefault?.();
    }
  }) as EventListener;
  t.addEventListener('unhandledrejection', handler);
  return () => t.removeEventListener('unhandledrejection', handler);
}
