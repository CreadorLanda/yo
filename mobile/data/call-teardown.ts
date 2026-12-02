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

type RejectionTarget = {
  addEventListener: (type: string, listener: EventListenerOrEventListenerObject) => void;
  removeEventListener: (type: string, listener: EventListenerOrEventListenerObject) => void;
};

/**
 * Install a global `unhandledrejection` guard. Only matches
 * {@link isTeardownPeerConnectionNoise}; every other rejection passes through
 * untouched. Returns an uninstaller.
 */
export function installCallTeardownGuard(target?: RejectionTarget): () => void {
  const t = (target ?? globalThis) as RejectionTarget | undefined;
  if (!t || typeof t.addEventListener !== 'function') return () => {};
  const handler = ((event: Event & { reason?: unknown }) => {
    if (isTeardownPeerConnectionNoise(event.reason)) {
      event.preventDefault?.();
    }
  }) as EventListener;
  t.addEventListener('unhandledrejection', handler);
  return () => t.removeEventListener('unhandledrejection', handler);
}
