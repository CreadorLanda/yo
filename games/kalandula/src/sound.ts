/**
 * What is heard of the falls: their roar, the drums that come in as the water gets nearer, and the bell. All of it is made of
 * numbers, and begins with the first touch, as browsers want.
 */
let c: AudioContext | null = null;
let out: GainNode;
let roar: GainNode;
let tone: BiquadFilterNode;
let hiss: AudioBuffer;
let next = 0;
let beat = 0;
let near = 0;

const BEATS = 116;
/** Sixteen beats of each drum, how loud from 0 to 9: the big one, the one that answers, and the shaker. */
const DRUMS = [
  { line: '9..4..7...4.8...', from: 0.12, hz: 62, long: 0.42, hit: 0.12 },
  { line: '..6..5..6..5.67.', from: 0.4, hz: 168, long: 0.16, hit: 0.3 },
  { line: '5353535353535387', from: 0.7, hz: 0, long: 0.05, hit: 0.5 },
];

function wake() {
  if (c) return void c.resume().catch(() => {});
  c = new AudioContext();
  out = c.createGain();
  out.connect(c.destination);
  hiss = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
  const data = hiss.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  const water = c.createBufferSource();
  water.buffer = hiss;
  water.loop = true;
  tone = c.createBiquadFilter();
  tone.type = 'lowpass';
  tone.frequency.value = 400;
  roar = c.createGain();
  roar.gain.value = 0;
  water.connect(tone).connect(roar).connect(out);
  water.start();
}
if (typeof document !== 'undefined') for (const event of ['pointerdown', 'keydown']) addEventListener(event, wake);

/** One stroke: a skin that falls in tone, and the hand on it. */
function strike(at: number, { hz, long, hit }: (typeof DRUMS)[number], loud: number) {
  if (!c) return;
  if (hz) {
    const [o, g] = [c.createOscillator(), c.createGain()];
    o.frequency.setValueAtTime(hz * 1.9, at);
    o.frequency.exponentialRampToValueAtTime(hz, at + 0.05);
    g.gain.setValueAtTime(loud, at);
    g.gain.exponentialRampToValueAtTime(0.001, at + long);
    o.connect(g).connect(out);
    o.start(at);
    o.stop(at + long);
  }
  const [n, f, g] = [c.createBufferSource(), c.createBiquadFilter(), c.createGain()];
  n.buffer = hiss;
  f.type = hz ? 'bandpass' : 'highpass';
  f.frequency.value = hz ? hz * 9 : 5200;
  g.gain.setValueAtTime(loud * hit, at);
  g.gain.exponentialRampToValueAtTime(0.001, at + (hz ? 0.03 : long));
  n.connect(f).connect(g).connect(out);
  n.start(at, Math.random());
  n.stop(at + long);
}

/** Each picture. `danger`: how near the water is behind them, 0 to 1. `falls`: how near the falls are. */
export function hear(danger: number, falls: number, quiet: boolean) {
  if (!c || c.state !== 'running') return;
  out.gain.setTargetAtTime(quiet ? 0 : 0.8, c.currentTime, 0.2);
  roar.gain.setTargetAtTime(0.02 + falls * 0.16, c.currentTime, 0.4);
  tone.frequency.setTargetAtTime(300 + falls * 1500, c.currentTime, 0.4);
  near += (danger - near) * 0.02;
  if (next < c.currentTime) next = c.currentTime + 0.05;
  while (next < c.currentTime + 0.12) {
    for (const drum of DRUMS) {
      const much = Math.min(1, Math.max(0, (near - drum.from) / 0.25));
      const loud = Number(drum.line[beat % 16]) || 0;
      if (much && loud) strike(next, drum, (loud / 9) * much * 0.34);
    }
    beat++;
    next += 60 / BEATS / 4;
  }
}

/** The bell: tones that are not quite in order, and go at their own pace. */
export function ring() {
  if (!c) return;
  const at = c.currentTime;
  for (const [much, loud, long] of [[0.5, 0.2, 5], [1, 0.26, 4], [1.19, 0.16, 3.2], [1.5, 0.12, 2.6], [2.01, 0.14, 2], [2.74, 0.09, 1.3], [4.07, 0.05, 0.7]]) {
    const [o, g] = [c.createOscillator(), c.createGain()];
    o.frequency.value = 523 * much;
    g.gain.setValueAtTime(0, at);
    g.gain.linearRampToValueAtTime(loud * 0.6, at + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0005, at + long);
    o.connect(g).connect(out);
    o.start(at);
    o.stop(at + long);
  }
}
