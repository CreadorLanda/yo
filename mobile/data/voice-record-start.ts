/**
 * How a press on the microphone starts a recording, given the permission.
 *
 * - `hold`: the permission was already there; the finger is still on the
 *   button, so recording follows the hold (release sends, a swipe locks).
 * - `locked`: this press had to ask. The system dialog takes the finger off the
 *   button, so there is no hold to follow; recording starts hands free, in the
 *   state a swipe up reaches, with send and cancel in reach (#301). The first
 *   voice note takes one gesture instead of two.
 * - `refused`: the person said no; nothing is recorded.
 */
export type RecordingStart = 'hold' | 'locked' | 'refused';

export function recordingStart(input: {
  alreadyGranted: boolean;
  /** The answer to the dialog, when this press had to open it. */
  grantedNow?: boolean;
}): RecordingStart {
  if (input.alreadyGranted) return 'hold';
  return input.grantedNow ? 'locked' : 'refused';
}
