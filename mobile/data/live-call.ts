/**
 * A live next to everything else that uses this phone's microphone.
 *
 * They are different promises made with one microphone: a live is heard by its
 * audience and not end-to-end encrypted, a call is for the people in it, a voice
 * message for one conversation. So while one of those has the microphone, the
 * live must not send it, nor the camera or the screen, which would show the
 * person talking to someone else.
 */

export type LiveSource = 'microphone' | 'camera' | 'screen';

type Sources = Record<LiveSource, boolean>;

/** What else is going on in this phone. */
export type Elsewhere = {
  call: boolean;
  /** A recording: a voice message, a sound. */
  recording: boolean;
  /** Another screen has the camera open. */
  camera: boolean;
};

export const NOTHING_ELSE: Elsewhere = { call: false, recording: false, camera: false };

/** What of the live has to be turned off now. */
export function silencedBy(other: Elsewhere, on: Sources): LiveSource[] {
  const off: LiveSource[] = [];
  if (on.microphone && (other.call || other.recording)) off.push('microphone');
  if (on.camera && (other.call || other.camera)) off.push('camera');
  if (on.screen && other.call) off.push('screen');
  return off;
}

/** The call alone, for the browser's live. */
export function silencedByCall(inCall: boolean, on: Sources): LiveSource[] {
  return silencedBy({ ...NOTHING_ELSE, call: inCall }, on);
}

/**
 * What comes back by itself. A voice message is over in seconds and everyone
 * expects to go on talking; only what this turned off returns, never what the
 * person had off. After a call nothing does: people hang up and go on talking
 * about it, and the audience would hear that.
 */
export function restoredAfter(other: Elsewhere, paused: ReadonlySet<LiveSource>): LiveSource[] {
  const back: LiveSource[] = [];
  if (paused.has('microphone') && !other.call && !other.recording) back.push('microphone');
  if (paused.has('camera') && !other.call && !other.camera) back.push('camera');
  return back;
}

/**
 * Whether walking out before the live opened should end it. Only the host who
 * just started it: one coming back to a live already on air found it as they
 * left it, with people inside, and a viewer never ends anything.
 */
export function endsWhenAbandoned(input: { host: boolean; started: boolean }): boolean {
  return input.host && input.started;
}
