/**
 * The call entry points a conversation offers — one per call type, in the
 * order they should appear.
 *
 * This exists because the person's profile and the chat header each used to
 * spell the buttons out by hand, and the two drifted: the profile offered
 * voice twice (a button and a row) while the header drew voice with a house
 * icon, because `home` happened to sit where the phone glyph should be (#502).
 * One list makes "exactly one entry per call type" something the tests can
 * check rather than something a reviewer has to spot.
 */

export type CallMode = 'voice' | 'video';

export type CallAction = {
  /** Also the `?mode=` value the call screen reads. */
  mode: CallMode;
  /** Must match the action: a house is never a phone. */
  icon: 'call-outline' | 'videocam-outline';
  labelKey: 'call.voice_call' | 'call.video_call';
};

export const CALL_ACTIONS: readonly CallAction[] = [
  { mode: 'voice', icon: 'call-outline', labelKey: 'call.voice_call' },
  { mode: 'video', icon: 'videocam-outline', labelKey: 'call.video_call' },
];
