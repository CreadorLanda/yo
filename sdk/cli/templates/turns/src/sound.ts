// A small thumb piano, made here: there is no sound file to download.
const SCALE = [0, 2, 4, 7, 9];
let audio: AudioContext | undefined;

/** A browser only lets a page sound from a touch on: call it when a finger goes down or up. */
export function wake() {
  audio ??= new AudioContext();
  void audio.resume();
}
export const hush = () => void audio?.suspend();

/** One tine, `after` so many seconds. Higher `step`, higher note: any two of them sound well together. */
export function note(step: number, loud = 1, after = 0) {
  if (audio?.state !== 'running') return;
  const from = audio.currentTime + after;
  const pitch = 262 * 2 ** (Math.floor(step / 5) + SCALE[((step % 5) + 5) % 5] / 12);
  for (const [times, much, long] of [
    [1, 0.16, 0.9],
    [2.01, 0.03, 0.35],
    [5.4, 0.035, 0.08],
  ]) {
    const string = audio.createOscillator();
    const fade = audio.createGain();
    string.frequency.value = pitch * times;
    fade.gain.setValueAtTime(0, audio.currentTime);
    fade.gain.setValueAtTime(much * loud, from);
    fade.gain.exponentialRampToValueAtTime(0.0001, from + long);
    string.connect(fade).connect(audio.destination);
    string.start(from);
    string.stop(from + long);
  }
}
