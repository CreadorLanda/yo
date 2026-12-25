// Every sound is made here: the ball, the net, the ones on the wall, and the
// drums and kisanji when it goes in. There is no sound file to download.
const SCALE = [0, 2, 4, 7, 9],
  BASE = 392;
type Kind = 'lowpass' | 'highpass' | 'bandpass';

export class Sound {
  private c: BaseAudioContext | null = null;
  private out!: GainNode;
  private air!: BiquadFilterNode;
  private room!: GainNode;
  private hiss!: AudioBuffer;
  private fly!: { g: GainNode; f: BiquadFilterNode };
  off = false;
  /** How loud the sound that is being made now is, against the others. */
  private k = 1;

  wake() {
    if (this.off) return;
    if (this.c) {
      const c = this.c as AudioContext;
      if (c.state === 'suspended') void c.resume();
      return;
    }
    this.build(new AudioContext());
  }
  build(c: BaseAudioContext) {
    this.c = c;
    this.out = c.createGain();
    this.out.gain.value = 0.85;
    const press = c.createDynamicsCompressor();
    press.threshold.value = -12;
    press.ratio.value = 6;
    press.attack.value = 0.002;
    press.release.value = 0.16;
    this.air = c.createBiquadFilter();
    this.air.type = 'lowpass';
    this.air.frequency.value = 19000;
    this.air.Q.value = 0.4;
    this.out.connect(this.air).connect(press).connect(c.destination);
    const len = c.sampleRate * 2;
    this.hiss = c.createBuffer(1, len, c.sampleRate);
    const d = this.hiss.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    // The street answers: a short echo from the walls.
    const ir = c.createBuffer(2, c.sampleRate * 0.9, c.sampleRate);
    for (let k = 0; k < 2; k++) {
      const e = ir.getChannelData(k);
      for (let i = 0; i < e.length; i++) {
        const t = i / c.sampleRate;
        e[i] =
          (Math.random() * 2 - 1) * Math.exp(-t * 9) * 0.5 +
          (Math.abs(t - 0.061 - k * 0.009) < 0.0012 ? 0.8 : 0) +
          (Math.abs(t - 0.118 + k * 0.007) < 0.0012 ? 0.45 : 0);
      }
    }
    const echo = c.createConvolver();
    echo.buffer = ir;
    this.room = c.createGain();
    this.room.gain.value = 0.16;
    this.room.connect(echo).connect(this.air);
    const n = this.noise(0, 1e6),
      f = c.createBiquadFilter(),
      g = c.createGain();
    f.type = 'bandpass';
    f.frequency.value = 500;
    f.Q.value = 0.7;
    g.gain.value = 0;
    n.connect(f).connect(g).connect(this.out);
    this.fly = { g, f };
  }
  hush(yes: boolean) {
    const c = this.c as AudioContext | null;
    if (c) void (yes ? c.suspend() : c.resume());
  }
  private noise(t: number, T: number) {
    const s = this.c!.createBufferSource();
    s.buffer = this.hiss;
    s.loop = true;
    s.start(t, Math.random());
    if (T < 1e5) s.stop(t + T);
    return s;
  }
  private burst(t: number, T: number, kind: Kind, hz: number, q: number, loud: number, to?: number, room = true) {
    const c = this.c!,
      f = c.createBiquadFilter(),
      g = c.createGain();
    f.type = kind;
    f.frequency.setValueAtTime(hz, t);
    if (to) f.frequency.exponentialRampToValueAtTime(to, t + T);
    f.Q.value = q;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(loud * this.k, t + 0.002);
    g.gain.exponentialRampToValueAtTime(0.0004, t + T);
    this.noise(t, T + 0.02)
      .connect(f)
      .connect(g);
    g.connect(this.out);
    if (room) g.connect(this.room);
  }
  private tone(t: number, T: number, hz: number, loud: number, to?: number, type: OscillatorType = 'sine', room = false) {
    const c = this.c!,
      o = c.createOscillator(),
      g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(hz, t);
    if (to) o.frequency.exponentialRampToValueAtTime(to, t + T * 0.7);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(loud * this.k, t + 0.003);
    g.gain.exponentialRampToValueAtTime(0.0004, t + T);
    o.connect(g).connect(this.out);
    if (room) g.connect(this.room);
    o.start(t);
    o.stop(t + T + 0.03);
  }
  private get now() {
    return this.c!.currentTime + 0.005;
  }

  /** The world holds its breath, or lets it go. */
  breath(on: boolean) {
    if (this.c) this.air.frequency.setTargetAtTime(on ? 620 : 19000, this.c.currentTime, on ? 0.05 : 0.03);
  }
  wind(speed: number) {
    if (!this.c) return;
    const t = this.c.currentTime,
      k = Math.min(1, speed / 28);
    this.fly.g.gain.setTargetAtTime(k * k * 0.3, t, 0.04);
    this.fly.f.frequency.setTargetAtTime(360 + 900 * k, t, 0.05);
  }

  kick(power: number) {
    if (!this.c) return;
    this.k = 3.2;
    const t = this.now;
    this.tone(t, 0.2, 172 + 30 * power, 0.85, 52);
    this.burst(t, 0.05, 'bandpass', 900 + 500 * power, 0.8, 0.8 + 0.5 * power);
    this.burst(t, 0.014, 'highpass', 2600, 0.5, 0.42);
    this.burst(t + 0.01, 0.16, 'lowpass', 520, 0.4, 0.3);
    this.k = 1;
  }
  touch(v = 0.5) {
    if (!this.c) return;
    this.k = 3;
    const t = this.now;
    this.tone(t, 0.11, 150, 0.36 * v + 0.12, 70);
    this.burst(t, 0.035, 'bandpass', 760, 0.9, 0.5 * v + 0.1);
    this.k = 1;
  }
  post() {
    if (!this.c) return;
    this.k = 1.5;
    const t = this.now;
    for (const [k, g, T] of [
      [392, 0.42, 1.1],
      [1046, 0.3, 0.75],
      [2060, 0.2, 0.5],
      [3390, 0.11, 0.3],
      [5170, 0.06, 0.16],
    ])
      this.tone(t, T, k, g, undefined, 'sine', true);
    this.burst(t, 0.03, 'bandpass', 1700, 0.8, 0.7);
    this.k = 1;
  }
  net() {
    if (!this.c) return;
    this.k = 2.6;
    const t = this.now;
    this.burst(t, 0.34, 'bandpass', 5200, 0.6, 0.55, 1700);
    this.burst(t + 0.05, 0.42, 'highpass', 3800, 0.4, 0.2);
    this.tone(t, 0.16, 110, 0.4, 60);
    this.k = 1;
  }
  /** A goat that did not see that coming. */
  bleat() {
    if (!this.c) return;
    const c = this.c,
      t = this.now + 0.05,
      T = 0.78,
      o = c.createOscillator(),
      g = c.createGain(),
      a = c.createGain(),
      trem = c.createOscillator(),
      depth = c.createGain();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(390, t);
    o.frequency.linearRampToValueAtTime(470, t + 0.12);
    o.frequency.linearRampToValueAtTime(345, t + T);
    trem.type = 'triangle';
    trem.frequency.value = 10.5;
    depth.gain.value = 0.5;
    a.gain.value = 0.55;
    trem.connect(depth).connect(a.gain);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(1.5, t + 0.05);
    g.gain.setValueAtTime(1.3, t + T * 0.7);
    g.gain.linearRampToValueAtTime(0, t + T);
    for (const [hz, q, k] of [
      [760, 5, 1],
      [1750, 7, 0.75],
      [2900, 8, 0.4],
    ]) {
      const f = c.createBiquadFilter(),
        v = c.createGain();
      f.type = 'bandpass';
      f.frequency.value = hz;
      f.Q.value = q;
      v.gain.value = k;
      o.connect(f).connect(v).connect(a);
    }
    a.connect(g).connect(this.out);
    g.connect(this.room);
    o.start(t);
    trem.start(t);
    o.stop(t + T + 0.05);
    trem.stop(t + T + 0.05);
  }
  rubber() {
    if (!this.c) return;
    this.k = 2.4;
    const t = this.now;
    this.tone(t, 0.26, 118, 0.8, 64);
    this.burst(t, 0.07, 'bandpass', 520, 1.2, 0.7);
    this.k = 1;
  }
  slap() {
    if (!this.c) return;
    this.k = 3.4;
    const t = this.now;
    this.burst(t, 0.06, 'bandpass', 1250, 0.7, 0.95);
    this.tone(t, 0.14, 140, 0.5, 62);
    this.k = 1;
  }
  fall() {
    if (!this.c) return;
    this.k = 3.2;
    const t = this.now;
    this.tone(t, 0.16, 92, 0.45, 46);
    this.burst(t, 0.2, 'lowpass', 640, 0.3, 0.32);
    this.k = 1;
  }

  /** Voices of children, each a little different: a buzz through the shape of a mouth. */
  private voices(n: number, T: number, from: number, to: number, mouth: number[], loud: number, spread = 0.12) {
    const c = this.c!,
      t = this.now;
    for (let i = 0; i < n; i++) {
      const at = t + Math.random() * spread,
        k = 0.82 + Math.random() * 0.5,
        o = c.createOscillator(),
        v = c.createOscillator(),
        vg = c.createGain(),
        g = c.createGain(),
        mix = c.createGain(),
        L = T * (0.75 + Math.random() * 0.4);
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(from * k, at);
      o.frequency.linearRampToValueAtTime(to * k, at + L * 0.35);
      o.frequency.linearRampToValueAtTime(to * k * 0.86, at + L);
      v.frequency.value = 5 + Math.random() * 2;
      vg.gain.value = 7;
      v.connect(vg).connect(o.frequency);
      g.gain.setValueAtTime(0, at);
      g.gain.linearRampToValueAtTime(loud / n, at + 0.07);
      g.gain.setValueAtTime(loud / n, at + L * 0.55);
      g.gain.linearRampToValueAtTime(0, at + L);
      mouth.forEach((hz, j) => {
        const f = c.createBiquadFilter();
        f.type = 'bandpass';
        f.frequency.value = hz * (0.94 + Math.random() * 0.14);
        f.Q.value = 5 + j * 2;
        const a = c.createGain();
        a.gain.value = [1, 0.62, 0.3][j];
        o.connect(f).connect(a).connect(mix);
      });
      const breath = c.createBiquadFilter();
      breath.type = 'bandpass';
      breath.frequency.value = 2300;
      breath.Q.value = 0.6;
      const bg = c.createGain();
      bg.gain.value = 0.05;
      this.noise(at, L).connect(breath).connect(bg).connect(mix);
      mix.connect(g);
      const pan = 'createStereoPanner' in c ? c.createStereoPanner() : null;
      if (pan) {
        pan.pan.value = Math.random() * 1.6 - 0.8;
        g.connect(pan).connect(this.out);
        pan.connect(this.room);
      } else g.connect(this.out);
      o.start(at);
      v.start(at);
      o.stop(at + L + 0.05);
      v.stop(at + L + 0.05);
    }
  }
  oh() {
    if (this.c) this.voices(6, 0.95, 400, 268, [560, 960, 2700], 2.1);
  }
  private claps(t: number, T: number) {
    for (let i = 0; i < T * 26; i++) {
      const at = t + Math.random() * T;
      this.burst(at, 0.03 + Math.random() * 0.02, 'bandpass', 1300 + Math.random() * 1400, 1.4, 0.18 * (1 - (at - t) / T) + 0.03, undefined, false);
    }
  }
  private whistle(t: number) {
    const c = this.c!,
      o = c.createOscillator(),
      g = c.createGain();
    o.frequency.setValueAtTime(1750, t);
    o.frequency.linearRampToValueAtTime(2700, t + 0.16);
    o.frequency.linearRampToValueAtTime(2050, t + 0.3);
    o.frequency.linearRampToValueAtTime(3050, t + 0.62);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.1, t + 0.05);
    g.gain.setValueAtTime(0.1, t + 0.5);
    g.gain.linearRampToValueAtTime(0, t + 0.66);
    o.connect(g).connect(this.out);
    g.connect(this.room);
    o.start(t);
    o.stop(t + 0.7);
  }

  tine(hz: number, t: number, loud = 1) {
    for (const [k, g, d] of [
      [1, 1, 1.3],
      [2.02, 0.16, 0.45],
      [5.42, 0.22, 0.1],
      [8.9, 0.07, 0.05],
    ])
      this.tone(t, d, hz * k, 0.17 * g * loud);
  }
  private note(i: number) {
    return BASE * 2 ** (Math.floor(i / 5) + SCALE[((i % 5) + 5) % 5] / 12);
  }
  private drum(t: number, what: 'low' | 'mid' | 'rim' | 'shake', k = 1) {
    if (what === 'low') {
      this.tone(t, 0.24, 132, 0.6 * k, 47);
      this.burst(t, 0.02, 'lowpass', 900, 0.4, 0.22 * k, undefined, false);
    } else if (what === 'mid') {
      this.tone(t, 0.16, 240, 0.32 * k, 150);
      this.burst(t, 0.03, 'bandpass', 1100, 0.8, 0.26 * k, undefined, false);
    } else if (what === 'rim') this.burst(t, 0.035, 'bandpass', 2300, 2.2, 0.36 * k);
    else this.burst(t, 0.04, 'highpass', 6800, 0.4, 0.09 * k, undefined, false);
  }
  /** The street goes up: voices, hands, a whistle, and eight beats to dance to. */
  goal() {
    if (!this.c) return;
    const t = this.now;
    this.voices(9, 1.9, 380, 560, [620, 1850, 2900], 2.4);
    this.whistle(t + 0.35);
    this.whistle(t + 1.15);
    this.claps(t + 0.1, 3);
    const b = 60 / 138 / 4,
      low = [0, 3, 6, 8, 11, 14],
      mid = [4, 7, 10, 12, 15],
      rim = [2, 5, 10, 13];
    for (let bar = 0; bar < 3; bar++)
      for (let i = 0; i < 16; i++) {
        const at = t + 0.42 + (bar * 16 + i) * b,
          k = bar === 2 ? 1 - i / 18 : 1;
        if (low.includes(i)) this.drum(at, 'low', k);
        if (mid.includes(i)) this.drum(at, 'mid', k);
        if (rim.includes(i)) this.drum(at, 'rim', k);
        this.drum(at, 'shake', k * (i % 2 ? 0.7 : 1.2));
      }
    [5, 7, 9, 7, 10, 9, 7, 5, 9, 10, 12, 10, 14, 12, 10, 12].forEach((n, i) => {
      const at = t + 0.42 + i * 3 * b * (i % 2 ? 1 : 1);
      this.tine(this.note(n), at, 0.85);
      if (i % 4 === 0) this.tine(this.note(n - 5), at, 0.5);
    });
  }
  /** One bottle cap after another. */
  cap(i: number, got: boolean) {
    if (!this.c) return;
    const t = this.now;
    if (!got) {
      this.burst(t, 0.05, 'bandpass', 900, 1.2, 0.9);
      this.tone(t, 0.07, 210, 0.16, 150);
      return;
    }
    this.k = 1.9;
    for (const [k, g, T] of [
      [2140, 0.12, 0.3],
      [3480, 0.08, 0.2],
      [5390, 0.05, 0.13],
    ])
      this.tone(t, T, k * (1 + i * 0.05), g, undefined, 'sine', true);
    this.burst(t, 0.02, 'highpass', 4200, 0.6, 0.2);
    this.tine(this.note([5, 7, 10][i]), t, 0.9);
    this.k = 1;
  }
  tick() {
    if (this.c) this.tine(this.note(5), this.now, 0.8);
  }
}
