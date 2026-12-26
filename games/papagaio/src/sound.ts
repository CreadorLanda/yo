// A kisanji and the wind, made here: there is no sound file to download.
const SCALE = [0, 2, 4, 7, 9];
const BASE = 392;

export class Sound {
  private c: AudioContext | null = null;
  private out!: GainNode;
  private wind!: { gain: GainNode; band: BiquadFilterNode; flap: GainNode };
  private step = 2;
  off = false;

  /** A page may only make sound after a touch. */
  wake() {
    if (this.off) return;
    if (this.c) {
      if (this.c.state === 'suspended') void this.c.resume();
      return;
    }
    const c = (this.c = new AudioContext());
    this.out = c.createGain();
    this.out.gain.value = 0.9;
    const press = c.createDynamicsCompressor();
    press.threshold.value = -14;
    press.ratio.value = 5;
    this.out.connect(press).connect(c.destination);
    const n = c.createBuffer(1, c.sampleRate * 3, c.sampleRate),
      d = n.getChannelData(0);
    let a = 0,
      b = 0;
    for (let i = 0; i < d.length; i++) {
      const w = Math.random() * 2 - 1;
      a = 0.985 * a + 0.06 * w;
      b = 0.9 * b + 0.12 * w;
      d[i] = a * 2.4 + b * 0.4;
    }
    for (let i = 0; i < 4000; i++) {
      const u = i / 4000;
      d[i] = d[i] * u + d[d.length - 4000 + i] * (1 - u);
    }
    const src = c.createBufferSource();
    src.buffer = n;
    src.loop = true;
    src.loopEnd = 3 - 4000 / c.sampleRate;
    const band = c.createBiquadFilter();
    band.type = 'bandpass';
    band.frequency.value = 420;
    band.Q.value = 0.55;
    const gain = c.createGain();
    gain.gain.value = 0;
    const flap = c.createGain();
    flap.gain.value = 0;
    const high = c.createBiquadFilter();
    high.type = 'highpass';
    high.frequency.value = 1700;
    const beat = c.createOscillator(),
      depth = c.createGain();
    beat.type = 'square';
    beat.frequency.value = 17;
    depth.gain.value = 0;
    src.connect(band).connect(gain).connect(this.out);
    src.connect(high).connect(flap).connect(this.out);
    src.start();
    beat.start();
    this.wind = { gain, band, flap };
  }
  hush(yes: boolean) {
    if (this.c) void (yes ? this.c.suspend() : this.c.resume());
  }

  blow(speed: number, height: number, loose: number, t: number) {
    if (!this.c) return;
    const now = this.c.currentTime,
      gust = 0.75 + 0.25 * Math.sin(t * 0.7) * Math.sin(t * 0.31 + 1);
    this.wind.gain.gain.setTargetAtTime(0.5 * speed * gust * (1 - 0.35 * loose), now, 0.12);
    this.wind.band.frequency.setTargetAtTime(330 + 420 * speed + 380 * Math.min(1, height / 2200), now, 0.2);
    this.wind.flap.gain.setTargetAtTime(loose > 0.04 ? 0.5 * loose * (0.35 + 0.65 * Math.max(0, Math.sin(t * 95))) : 0, now, 0.012);
  }

  /** One tine of the kisanji: a soft body, two bright partials that die at once, and its buzz. */
  tine(hz: number, when = 0, loud = 1) {
    if (!this.c) return;
    const c = this.c,
      t = c.currentTime + when,
      o = c.createGain();
    o.connect(this.out);
    o.gain.value = 0.2 * loud;
    for (const [k, g, d] of [
      [1, 1, 1.5],
      [2.02, 0.16, 0.5],
      [5.42, 0.24, 0.11],
      [8.9, 0.07, 0.05],
    ]) {
      const s = c.createOscillator(),
        e = c.createGain();
      s.frequency.value = hz * k;
      e.gain.setValueAtTime(0, t);
      e.gain.linearRampToValueAtTime(g, t + 0.003);
      e.gain.exponentialRampToValueAtTime(0.0004, t + d);
      s.connect(e).connect(o);
      s.start(t);
      s.stop(t + d + 0.05);
    }
  }
  private note(i: number) {
    return BASE * 2 ** (Math.floor(i / 5) + SCALE[((i % 5) + 5) % 5] / 12);
  }
  /** Bows play a tune that climbs and turns back, never the same twice. */
  bow() {
    const j = [1, 1, -1, 2, -2, 1, 3, -1][Math.floor(Math.random() * 8)];
    this.step += this.step + j > 9 || this.step + j < 0 ? -j : j;
    this.tine(this.note(this.step));
    this.tine(this.note(this.step - 5), 0.012, 0.35);
  }
  launch() {
    for (let i = 0; i < 4; i++) this.tine(this.note([0, 2, 4, 5][i]), i * 0.07, 0.7);
  }
  passed() {
    for (let i = 0; i < 6; i++) this.tine(this.note([5, 7, 9, 10, 12, 14][i]), i * 0.075, 0.95);
  }
  fall() {
    for (let i = 0; i < 4; i++) this.tine(this.note([6, 4, 3, 0][i]), i * 0.13, 0.55);
  }
  end() {
    for (let i = 0; i < 7; i++) this.tine(this.note([0, 4, 5, 7, 9, 10, 12][i]), i * 0.09, 0.6);
  }
}
