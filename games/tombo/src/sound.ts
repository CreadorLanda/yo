import type { World } from '@zwosocial/world';

/**
 * What is heard of Tombo, made of numbers and with no file: a kissange, the thumb piano of Angola, that goes round by itself while
 * one waits; drums that come in under it when the race is on; and in the final a bass that does not let go. And tin, under the feet.
 */
type Audio = NonNullable<World['audio']>;
export type Part = 'wait' | 'race' | 'final';
let c: AudioContext | null = null;
let out: GainNode;
let hiss: AudioBuffer;
let next = 0;
let beat = 0;
const much = { drums: 0, bass: 0, keys: 1 };

/** Sixteen beats in a bar. The second line answers the first, and nothing falls where one waits for it. */
const PACE = { wait: 104, race: 126, final: 134 };
const KICK = '9.....7.9.....5.',
  SNARE = '...6..6....6..7.',
  SHAKE = '4263426342634364';
/** The tones of the kissange, as steps of a scale of five over D, four bars of them. A point is a rest. */
const KEYS = ['0.2.4.2.5.4.2.1.', '0.2.4.7.5.4.2.4.', '1.3.5.3.6.5.3.2.', '0.2.4.2.7.5.4.2.'];
const LOW = [0, 0, 3, 4];
const SCALE = [0, 2, 4, 7, 9];
const tone = (step: number, from = 293.66) => from * 2 ** ((SCALE[step % 5] + 12 * Math.floor(step / 5)) / 12);

function begin(audio: Audio) {
  c = audio.context;
  out = c.createGain();
  out.gain.value = 0.62;
  // Many strokes at once must not break: what is too loud is held.
  const hold = c.createDynamicsCompressor();
  hold.threshold.value = -14;
  hold.ratio.value = 6;
  out.connect(hold).connect(audio.out);
  hiss = c.createBuffer(1, c.sampleRate, c.sampleRate);
  const data = hiss.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
}
/** One tone that begins at once and dies away. */
function ping(at: number, hz: number, loud: number, long: number, kind: OscillatorType = 'sine', from = hz) {
  const [o, g] = [c!.createOscillator(), c!.createGain()];
  o.type = kind;
  o.frequency.setValueAtTime(from, at);
  if (from !== hz) o.frequency.exponentialRampToValueAtTime(hz, at + 0.05);
  g.gain.setValueAtTime(0.0001, at);
  g.gain.exponentialRampToValueAtTime(loud, at + 0.004);
  g.gain.exponentialRampToValueAtTime(0.0001, at + long);
  o.connect(g).connect(out);
  o.start(at);
  o.stop(at + long + 0.02);
}
function breath(at: number, hz: number, q: number, loud: number, long: number, kind: BiquadFilterType = 'bandpass') {
  const [n, f, g] = [c!.createBufferSource(), c!.createBiquadFilter(), c!.createGain()];
  n.buffer = hiss;
  f.type = kind;
  f.frequency.value = hz;
  f.Q.value = q;
  g.gain.setValueAtTime(loud, at);
  g.gain.exponentialRampToValueAtTime(0.0001, at + long);
  n.connect(f).connect(g).connect(out);
  n.start(at, Math.random() * 0.7);
  n.stop(at + long);
}
/** A tongue of iron over wood: its own tone, two that are not quite in order, and the buzz of what is tied to it. */
function key(at: number, hz: number, loud: number) {
  ping(at, hz, loud, 0.62, 'triangle');
  ping(at, hz * 2.76, loud * 0.28, 0.16);
  ping(at, hz * 5.4, loud * 0.1, 0.06);
  breath(at, hz * 3, 6, loud * 0.16, 0.05);
}

/** Each picture. */
export function hear(audio: World['audio'], part: Part, on: boolean) {
  if (!audio) return;
  if (!c || c !== audio.context) begin(audio);
  if (c!.state !== 'running') return;
  const now = c!.currentTime;
  const to = { drums: part === 'wait' ? 0 : 1, bass: part === 'final' ? 1 : part === 'race' ? 0.55 : 0, keys: part === 'final' ? 0.6 : 1 };
  for (const k of ['drums', 'bass', 'keys'] as const) much[k] += (to[k] - much[k]) * 0.03;
  if (next < now) next = now + 0.06;
  while (next < now + 0.14) {
    const k = beat % 16,
      bar = Math.floor(beat / 16) % 4;
    // Every other beat comes a little late, or it would march.
    const at = next + (k % 2 ? 0.012 : 0);
    if (on) {
      const step = KEYS[bar][k];
      if (step !== '.' && much.keys > 0.05) key(at, tone(Number(step), part === 'final' ? 220 : 293.66), (part === 'wait' ? 0.21 : 0.12) * much.keys * (k % 4 ? 0.8 : 1));
      if (much.drums > 0.05) {
        const loud = (line: string) => (Number(line[k]) || 0) / 9 * much.drums;
        if (loud(KICK)) ping(at, 46, 0.5 * loud(KICK), 0.24, 'sine', 150);
        if (loud(SNARE)) breath(at, 1900, 0.8, 0.2 * loud(SNARE), 0.11), ping(at, 190, 0.14 * loud(SNARE), 0.08, 'triangle', 260);
        if (loud(SHAKE)) breath(at, 7200, 1, 0.09 * loud(SHAKE), 0.035, 'highpass');
      }
      if (much.bass > 0.05 && KICK[k] !== '.') ping(at, tone(LOW[bar], 73.42), 0.2 * much.bass, 0.3, 'triangle');
    }
    beat++;
    next += 60 / PACE[part] / 4;
  }
}

/** Tin that gives a little under somebody. `hard`: how much they come down on it, 0 to 1. */
export function clank(hard: number) {
  if (c?.state !== 'running') return;
  const at = c.currentTime,
    low = 0.92 + Math.random() * 0.16;
  for (const [k, loud, long] of [[1, 0.09, 0.16], [2.32, 0.05, 0.11], [4.25, 0.03, 0.07]]) ping(at, 318 * k * low, loud * (0.35 + hard), long, 'triangle');
  breath(at, 2600 * low, 1.2, 0.07 * (0.3 + hard), 0.05);
}
/** A sheet that begins to go. */
export function creak() {
  if (c?.state !== 'running') return;
  const at = c.currentTime;
  ping(at, 210 + Math.random() * 40, 0.05, 0.34, 'sawtooth', 390 + Math.random() * 90);
  breath(at + 0.05, 3400, 4, 0.05, 0.2);
}
