/** Sharing the screen in a video call. */

type Screen = { participant: { isLocal: boolean }; publication?: { isMuted: boolean } };

/**
 * The shared screen that takes the whole call, if there is one to show.
 *
 * Nobody who is sharing is shown a screen: their own would mirror itself
 * forever, and somebody else's would be shared back.
 */
export function screenToShow<T extends Screen>(screens: readonly T[]): T | undefined {
  if (screens.some((s) => s.participant.isLocal)) return undefined;
  return screens.find((s) => s.publication && !s.publication.isMuted);
}

/** Capture is Android only for now: an iPhone needs a broadcast extension. */
export function canShareScreen({ os, mode, connected }: { os: string; mode: 'voice' | 'video'; connected: boolean }): boolean {
  return os === 'android' && mode === 'video' && connected;
}
