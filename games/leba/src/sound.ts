// The engine, the tyres, the wind and the knocks. Nothing is recorded: all of it is made here.
import { clamp, lerp } from './way';

const GEARS = [0, 11.5, 18.5, 26, 34, 43, 60];
export function gearOf(v: number): { gear: number; rev: number } {
  let g = 1;
  while (g < 6 && v > GEARS[g]) g++;
  const lo = g === 1 ? 0 : GEARS[g - 1] * 0.62;
  return { gear: g, rev: clamp(0.24 + 0.76 * ((v - lo) / (GEARS[g] - lo)), 0.2, 1) };
}

export class Sound {
  private ctx: AudioContext | null = null;
  private out!: GainNode;
  private osc: OscillatorNode[] = [];
  private parts: GainNode[] = [];
  private tone!: BiquadFilterNode;
  private engine!: GainNode;
  private wind!: { g: GainNode; f: BiquadFilterNode };
  private tyre!: { g: GainNode; f: BiquadFilterNode };
  private grit!: { g: GainNode; f: BiquadFilterNode };
  private noise!: AudioBuffer;
  private rev = 0.2;
  private gear = 1;
  private cut = 0;

  /** Called from a touch: a browser lets a page sound only then. */
  wake() {
    if (!this.ctx) this.make();
    if (this.ctx!.state === 'suspended') void this.ctx!.resume();
  }
  rest(on: boolean) {
    if (!this.ctx) return;
    if (on) void this.ctx.suspend();
    else void this.ctx.resume();
  }

  private make() {
    const c = (this.ctx = new AudioContext());
    this.out = c.createGain();
    this.out.gain.value = 0.7;
    const squeeze = c.createDynamicsCompressor();
    this.out.connect(squeeze).connect(c.destination);
    this.noise = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    // Four cylinders: the note of the explosions, half of it, and what they carry, bent by a throat of steel.
    this.engine = c.createGain();
    this.engine.gain.value = 0;
    const bend = c.createWaveShaper(),
      curve = new Float32Array(1024);
    for (let i = 0; i < 1024; i++) {
      const x = (i / 512 - 1) * 2.4;
      curve[i] = Math.tanh(x + 0.35 * x * x) * 0.75;
    }
    bend.curve = curve;
    this.tone = c.createBiquadFilter();
    this.tone.type = 'lowpass';
    this.tone.Q.value = 1.4;
    const mix = c.createGain();
    mix.gain.value = 0.42;
    for (const [type, gain] of [
      ['sawtooth', 0.55],
      ['square', 0.30],
      ['sawtooth', 0.26],
      ['triangle', 0.7],
    ] as const) {
      const o = c.createOscillator(),
        g = c.createGain();
      o.type = type;
      g.gain.value = gain;
      o.connect(g).connect(mix);
      o.start();
      this.osc.push(o);
      this.parts.push(g);
    }
    mix.connect(bend).connect(this.tone).connect(this.engine).connect(this.out);
    const hiss = (type: BiquadFilterType, f: number, q: number) => {
      const s = c.createBufferSource(),
        flt = c.createBiquadFilter(),
        g = c.createGain();
      s.buffer = this.noise;
      s.loop = true;
      flt.type = type;
      flt.frequency.value = f;
      flt.Q.value = q;
      g.gain.value = 0;
      s.connect(flt).connect(g).connect(this.out);
      s.start();
      return { g, f: flt };
    };
    this.wind = hiss('bandpass', 500, 0.5);
    this.tyre = hiss('bandpass', 1150, 5);
    this.grit = hiss('lowpass', 700, 0.6);
  }

  tick(dt: number, speed: number, note: number, gas: number, inGear: boolean, slide: number, rough: number, on: boolean) {
    const c = this.ctx;
    if (!c || c.state !== 'running') return;
    const v = Math.abs(speed),
      t = c.currentTime;
    let { gear, rev } = gearOf(v);
    // With nothing in gear, or hardly moving, the engine turns as the foot asks.
    if (!inGear) {
      gear = this.gear;
      rev = 0.18 + gas * 0.78;
    } else if (speed < 0) rev = clamp(0.24 + v / 13, 0, 0.95);
    else if (gear === 1) rev = Math.max(rev, 0.18 + gas * 0.34);
    if (gear !== this.gear) {
      this.cut = gear > this.gear ? 0.10 : 0.05;
      if (gear > this.gear && gas > 0.5) this.pop(0.10);
      this.gear = gear;
    }
    this.cut -= dt;
    this.rev = lerp(this.rev, rev * (0.9 + 0.1 * gas), 1 - Math.exp(-dt * 14));
    const hz = lerp(38, 236, this.rev) * note * (1 + 0.012 * Math.sin(t * 61)),
      load = this.cut <= 0 ? 0.42 + 0.58 * gas : 0.42;
    [1, 0.5, 1.5, 0.25].forEach((k, i) => this.osc[i].frequency.setTargetAtTime(hz * k, t, 0.012));
    this.tone.frequency.setTargetAtTime(lerp(420, 3400, this.rev ** 1.5) * lerp(0.45, 1, load), t, 0.03);
    this.engine.gain.setTargetAtTime(on ? lerp(0.10, 0.22, this.rev) * lerp(0.5, 1, load) : 0, t, 0.03);
    this.wind.g.gain.setTargetAtTime(on ? (v / 58) ** 2 * 0.24 : 0, t, 0.1);
    this.wind.f.frequency.setTargetAtTime(380 + v * 16, t, 0.1);
    this.tyre.g.gain.setTargetAtTime(on ? clamp((slide - 0.22) * 1.2) * 0.30 * (1 - rough) : 0, t, 0.04);
    this.tyre.f.frequency.setTargetAtTime(860 + v * 11 + slide * 260, t, 0.05);
    this.grit.g.gain.setTargetAtTime(on ? (0.05 + rough * 0.55) * clamp(v / 22) : 0, t, 0.05);
  }

  private burst(f: number, q: number, gain: number, lasts: number, type: BiquadFilterType = 'bandpass') {
    const c = this.ctx;
    if (!c) return;
    const s = c.createBufferSource(),
      flt = c.createBiquadFilter(),
      g = c.createGain(),
      t = c.currentTime;
    s.buffer = this.noise;
    flt.type = type;
    flt.frequency.value = f;
    flt.Q.value = q;
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0008, t + lasts);
    s.connect(flt).connect(g).connect(this.out);
    s.start(t, Math.random(), lasts);
  }
  private pop(gain: number) {
    this.burst(260, 0.8, gain * 2, 0.12, 'lowpass');
  }
  hit(k: number) {
    this.burst(180, 0.7, 0.5 + k * 0.7, 0.28, 'lowpass');
    this.burst(2300, 4, 0.10 + k * 0.22, 0.4);
  }
  /** The lever falling into its place. */
  click() {
    this.burst(1700, 3, 0.35, 0.05);
    this.burst(300, 1, 0.5, 0.07, 'lowpass');
  }
  beep(high: boolean) {
    const c = this.ctx;
    if (!c) return;
    const o = c.createOscillator(),
      g = c.createGain(),
      t = c.currentTime;
    o.type = 'triangle';
    o.frequency.value = high ? 1046 : 523;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.34, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0008, t + (high ? 0.7 : 0.22));
    o.connect(g).connect(this.out);
    o.start(t);
    o.stop(t + 0.8);
  }
}
