/**
 * A call answered while this phone is in a live.
 *
 * There is one microphone. A live that keeps publishing it sends this side of
 * the call to everyone watching, unencrypted, which nobody who picks up means
 * to do. So whatever the live was sending stops when the call starts, and it
 * does not come back by itself: speaking to an audience again is for the
 * person to decide.
 */
export type LiveSending = { microphone: boolean; camera: boolean; screen: boolean };

export function silencedByCall(inCall: boolean, sending: LiveSending): (keyof LiveSending)[] {
  if (!inCall) return [];
  return (Object.keys(sending) as (keyof LiveSending)[]).filter((k) => sending[k]);
}

/**
 * Whether leaving a live that was still loading has to end it: only one this
 * screen started. A host coming back to a live already on air, and changing
 * their mind, must not drop everyone who is watching.
 */
export function endsWhenAbandoned(opened: { host: boolean; started: boolean }): boolean {
  return opened.host && opened.started;
}
