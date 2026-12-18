import type { CallMode } from '@/data/call-actions';

/**
 * Whether to turn the caller's own camera on while a video call rings, so they
 * can get ready (#507). Once per call: if the person turns the camera off, or
 * it cannot start, it is not forced back on.
 *
 * Only for the person calling, only on a video call, only with a camera the
 * phone really has, only once the room is up, and not while the app is away
 * (the pause rule above owns that case).
 */
export function shouldPreviewWhileRinging(input: {
  mode: CallMode;
  incoming: boolean;
  isGroup: boolean;
  cameraAvailable: boolean;
  roomConnected: boolean;
  connected: boolean;
  away: boolean;
  alreadyTried: boolean;
}): boolean {
  return (
    input.mode === 'video' &&
    !input.incoming &&
    !input.isGroup &&
    input.cameraAvailable &&
    input.roomConnected &&
    !input.connected &&
    !input.away &&
    !input.alreadyTried
  );
}
