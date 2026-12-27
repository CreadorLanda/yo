import type { Playing } from './api.ts';
import type { Ground } from './format.ts';
import type { V3 } from './piece.ts';

/**
 * What is heard. The sounds of the kit are made of numbers: noise through a filter, and notes of a kisanji. Those of a game are
 * files from its folder. Whatever comes from a place is louder near it, and on its own side.
 */
type How = { at?: V3; near?: number; loud?: number; pitch?: number; loop?: boolean };
type Air = 'lowpass' | 'highpass' | 'bandpass';
const SCALE = [0, 2, 4, 7, 9];
const note = (i: number) => 392 * 2 ** (Math.floor(i / 5) + SCALE[((i % 5) + 5) % 5] / 12);
/** What was waited for ends with the page of the sound, and that is no fault. */
const nothing = () => {};
const quiet: Playing = { stop() {}, loud() {} };
/** What a foot sounds like on each kind of ground: how high, how long, how loud, and how much of it is a knock. */
const STEPS: Record<Ground | 'wood' | 'water', [air: Air, hz: number, q: number, long: number, loud: number, knock: number]> = {
  grass: ['bandpass', 2600, 0.6, 0.075, 0.16, 0],
  dry: ['highpass', 3400, 0.5, 0.07, 0.15, 0],
  flowers: ['bandpass', 2900, 0.6, 0.07, 0.14, 0],
  moss: ['lowpass', 900, 0.4, 0.08, 0.17, 0],
  sand: ['bandpass', 1500, 0.4, 0.11, 0.17, 0],
  red: ['bandpass', 900, 0.5, 0.075, 0.2, 60],
  earth: ['lowpass', 800, 0.5, 0.08, 0.22, 62],
  path: ['bandpass', 1250, 0.6, 0.06, 0.2, 74],
  mud: ['lowpass', 620, 1.6, 0.12, 0.3, 0],
  snow: ['bandpass', 3800, 1.3, 0.1, 0.13, 0],
  stone: ['bandpass', 1900, 1, 0.035, 0.2, 130],
  tiles: ['bandpass', 2500, 1.4, 0.03, 0.2, 180],
  wood: ['bandpass', 820, 1.6, 0.05, 0.3, 118],
  water: ['bandpass', 1300, 0.7, 0.17, 0.26, 0],
};

export class Sound {
  private c: AudioContext | null = null;
  private out!: GainNode;
  private room!: GainNode;
  private hiss!: AudioBuffer;
  private readonly files = new Map<string, Promise<AudioBuffer | null>>();
  private readonly ear = { x: 0, y: 0, z: 0, yaw: 0 };
  private readonly going = new Set<{ how: How; g: GainNode; pan: StereoPannerNode | null; loud: number }>();
  private song: { file: string; el: HTMLAudioElement; g: GainNode } | null = null;
  private wants: { file: string; loud: number } | null = null;
  private air: { wind: GainNode; tone: BiquadFilterNode; sea: GainNode } | null = null;
  private motor: { a: OscillatorNode; b: OscillatorNode; g: GainNode; f: BiquadFilterNode; hiss: GainNode; blows: AudioBufferSourceNode } | null = null;
  private last = new Map<string, number>();
  private hushed = false;

  /** A browser only lets a page sound from a touch on. */
  wake() {
    if (this.c) {
      if (this.c.state === 'suspended' && !this.hushed) this.c.resume().catch(nothing);
      return;
    }
    type Old = Window & { webkitAudioContext?: typeof AudioContext };
    const Kind = window.AudioContext ?? (window as Old).webkitAudioContext;
    if (!Kind) return;
    const c = (this.c = new Kind());
    const press = c.createDynamicsCompressor();
    press.threshold.value = -14;
    press.ratio.value = 5;
    press.attack.value = 0.003;
    press.release.value = 0.18;
    this.out = c.createGain();
    this.out.gain.value = 0.8;
    this.out.connect(press).connect(c.destination);
    this.hiss = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
    const d = this.hiss.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    // Open air answers a little, and late.
    const echo = c.createBuffer(2, c.sampleRate * 1.1, c.sampleRate);
    for (let k = 0; k < 2; k++) {
      const e = echo.getChannelData(k);
      for (let i = 0; i < e.length; i++) e[i] = (Math.random() * 2 - 1) * Math.exp((-i / c.sampleRate) * 7) * 0.4;
    }
    const conv = c.createConvolver();
    conv.buffer = echo;
    this.room = c.createGain();
    this.room.gain.value = 0.13;
    this.room.connect(conv).connect(this.out);
    this.breeze();
    if (this.wants) this.music(this.wants.file, this.wants.loud);
  }
  /** Something can be heard now. */
  get on() {
    return this.c?.state === 'running';
  }
  /** Where a game puts the sounds that it makes itself. */
  get own() {
    return this.c ? { context: this.c, out: this.out as AudioNode } : null;
  }
  hush(yes: boolean) {
    this.hushed = yes;
    if (this.c) (yes ? this.c.suspend() : this.c.resume()).catch(nothing);
    if (this.song) void (yes ? this.song.el.pause() : this.song.el.play().catch(() => {}));
  }
  /** Where the ears are, each picture. */
  hear(at: { x: number; y: number; z: number }, yaw: number) {
    Object.assign(this.ear, at, { yaw });
    for (const it of this.going) this.aim(it.how, it.g, it.pan, it.loud);
  }

  // ---- bricks

  /** How loud something is from here, and on which side. */
  private from(how: How): [loud: number, side: number] {
    if (!how.at) return [1, 0];
    const { ear } = this;
    const [dx, dy, dz] = [how.at[0] - ear.x, how.at[1] - ear.y, how.at[2] - ear.z];
    const far = Math.hypot(dx, dy, dz);
    const most = how.near ?? 26;
    const loud = Math.max(0, 1 - far / most) ** 1.6;
    const a = (ear.yaw * Math.PI) / 180;
    // Across the way that is looked at: to the right is to the right.
    const side = far > 0.5 ? (-dx * Math.cos(a) + dz * Math.sin(a)) / far : 0;
    return [loud, side * Math.min(1, far / 4) * 0.8];
  }
  private aim(how: How, g: GainNode, pan: StereoPannerNode | null, loud: number) {
    const [much, side] = this.from(how);
    const t = this.c!.currentTime;
    g.gain.setTargetAtTime(much * loud, t, 0.05);
    pan?.pan.setTargetAtTime(side, t, 0.05);
  }
  /** Where a sound goes in, already as loud as it is from here. Null when nobody would hear it. */
  private way(how: How, base = 1): AudioNode | null {
    const [much, side] = this.from(how);
    const loud = much * (how.loud ?? 1) * base;
    if (loud < 0.015) return null;
    const c = this.c!;
    const g = c.createGain();
    g.gain.value = loud;
    if (c.createStereoPanner && side) {
      const pan = c.createStereoPanner();
      pan.pan.value = side;
      g.connect(pan);
      pan.connect(this.out);
      pan.connect(this.room);
    } else {
      g.connect(this.out);
      g.connect(this.room);
    }
    return g;
  }
  private noise(at: number, long: number) {
    const s = this.c!.createBufferSource();
    s.buffer = this.hiss;
    s.loop = true;
    s.start(at, Math.random() * 1.9);
    if (long < 1e5) s.stop(at + long);
    return s;
  }
  private burst(to: AudioNode, at: number, long: number, kind: Air, hz: number, q: number, loud: number, ends?: number, slow = 0.002) {
    const c = this.c!;
    const [f, g] = [c.createBiquadFilter(), c.createGain()];
    f.type = kind;
    f.frequency.setValueAtTime(hz, at);
    if (ends) f.frequency.exponentialRampToValueAtTime(ends, at + long);
    f.Q.value = q;
    g.gain.setValueAtTime(0.0001, at);
    g.gain.linearRampToValueAtTime(loud, at + slow);
    g.gain.exponentialRampToValueAtTime(0.0004, at + long);
    this.noise(at, long + 0.02).connect(f).connect(g).connect(to);
  }
  private tone(to: AudioNode, at: number, long: number, hz: number, loud: number, ends?: number, type: OscillatorType = 'sine') {
    const c = this.c!;
    const [o, g] = [c.createOscillator(), c.createGain()];
    o.type = type;
    o.frequency.setValueAtTime(hz, at);
    if (ends) o.frequency.exponentialRampToValueAtTime(ends, at + long * 0.75);
    g.gain.setValueAtTime(0.0001, at);
    g.gain.linearRampToValueAtTime(loud, at + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0004, at + long);
    o.connect(g).connect(to);
    o.start(at);
    o.stop(at + long + 0.03);
  }
  /** A tine of a kisanji: a note, and the metal in it. */
  private tine(to: AudioNode, at: number, hz: number, loud = 1) {
    for (const [k, g, long] of [[1, 1, 1.1], [2.02, 0.16, 0.42], [5.42, 0.2, 0.09], [8.9, 0.06, 0.05]]) this.tone(to, at, long, hz * k, 0.2 * g * loud);
  }

  // ---- the kit

  play(name: string, how: How = {}): Playing {
    const { c } = this;
    if (!c || c.state !== 'running') return quiet;
    if (/\.\w{3,4}$/.test(name)) return this.file(name, how);
    // Many of the same in one moment are one.
    const now = c.currentTime;
    if (now - (this.last.get(name) ?? -1) < 0.045) return quiet;
    this.last.set(name, now);
    const to = this.way(how);
    if (!to) return quiet;
    const [t, k] = [now + 0.004, how.pitch ?? 1];
    switch (name) {
      case 'coin':
        this.tine(to, t, note(7) * k, 0.75);
        this.tine(to, t + 0.07, note(10) * k, 0.85);
        break;
      case 'jump':
        this.tone(to, t, 0.17, 210 * k, 0.14, 430 * k, 'triangle');
        this.burst(to, t, 0.13, 'bandpass', 900 * k, 0.6, 0.09, 2100 * k);
        break;
      case 'land':
        this.tone(to, t, 0.13, 118 * k, 0.36, 56 * k);
        this.burst(to, t, 0.1, 'lowpass', 900 * k, 0.4, 0.26);
        break;
      case 'bounce':
        this.tone(to, t, 0.32, 170 * k, 0.4, 420 * k);
        this.tone(to, t + 0.02, 0.24, 345 * k, 0.12, 760 * k, 'triangle');
        this.burst(to, t, 0.05, 'bandpass', 640 * k, 1.1, 0.35);
        break;
      case 'splash':
        this.burst(to, t, 0.5, 'bandpass', 1500 * k, 0.5, 0.55, 480 * k, 0.012);
        this.burst(to, t + 0.05, 0.75, 'highpass', 3200 * k, 0.4, 0.16, undefined, 0.05);
        for (let i = 0; i < 4; i++) this.tone(to, t + 0.1 + i * 0.07 + Math.random() * 0.04, 0.08, (520 + Math.random() * 500) * k, 0.05, 1200 * k);
        break;
      case 'door':
        this.burst(to, t, 0.42, 'bandpass', 420 * k, 1.2, 0.3, 780 * k, 0.05);
        this.tone(to, t + 0.36, 0.12, 130 * k, 0.26, 80 * k);
        break;
      case 'click':
        this.tone(to, t, 0.07, 620 * k, 0.2, 420 * k, 'triangle');
        this.burst(to, t, 0.02, 'bandpass', 2400 * k, 1, 0.28);
        break;
      case 'pop':
        this.tone(to, t, 0.1, 330 * k, 0.34, 900 * k);
        break;
      case 'hit':
        this.tone(to, t, 0.17, 150 * k, 0.55, 58 * k);
        this.burst(to, t, 0.07, 'bandpass', 1100 * k, 0.7, 0.5);
        break;
      case 'whoosh':
        this.burst(to, t, 0.42, 'bandpass', 420 * k, 0.9, 0.34, 2600 * k, 0.12);
        break;
      case 'tick':
        this.tine(to, t, note(5) * k, 0.9);
        break;
      case 'go':
        [5, 9, 12].forEach((n) => this.tine(to, t, note(n) * k, 0.75));
        this.drum(to, t, 1);
        break;
      case 'check':
        [5, 7, 10].forEach((n, i) => this.tine(to, t + i * 0.075, note(n) * k, 0.8));
        break;
      case 'lose':
        [7, 5, 3, 0].forEach((n, i) => this.tine(to, t + i * 0.16, note(n) * k, 0.8));
        break;
      case 'win': {
        const beat = 0.108;
        [5, 7, 9, 10, 12, 10, 12, 14].forEach((n, i) => {
          this.tine(to, t + i * beat, note(n) * k, 0.8);
          if (i % 2 === 0) this.tine(to, t + i * beat, note(n - 5) * k, 0.4);
        });
        [0, 3, 6, 8].forEach((i) => this.drum(to, t + i * beat, 0.8));
        break;
      }
      case 'step': {
        const [air, hz, q, long, loud, knock] = STEPS.path;
        this.burst(to, t, long, air, hz * k, q, loud * 1.6, undefined, 0.004);
        this.tone(to, t, 0.05, knock * k * 1.4, loud, knock * k);
        break;
      }
      default:
        console.warn(`[world] There is no sound "${name}" in the kit. A file of the game has its ending: "${name}.mp3".`);
    }
    return quiet;
  }
  private drum(to: AudioNode, at: number, k: number) {
    this.tone(to, at, 0.24, 132, 0.45 * k, 48);
    this.burst(to, at, 0.03, 'bandpass', 1000, 0.8, 0.18 * k);
  }
  /** A foot comes down. */
  step(on: Ground | 'wood' | 'water', at: V3, hard: number) {
    const { c } = this;
    if (!c || c.state !== 'running') return;
    const to = this.way({ at, near: 16 }, Math.min(1.3, 0.4 + hard * 0.8));
    if (!to) return;
    const [air, hz, q, long, loud, knock] = STEPS[on] ?? STEPS.grass;
    const t = c.currentTime + 0.003;
    const k = 0.92 + Math.random() * 0.18;
    this.burst(to, t, long, air, hz * k, q, loud, undefined, 0.004);
    if (knock) this.tone(to, t, 0.05, knock * k * 1.4, loud * 0.75, knock * k);
    if (on === 'water') this.tone(to, t + 0.05, 0.07, 700 * k, 0.03, 1300 * k);
  }
  thunder(far: number) {
    const { c } = this;
    if (!c || c.state !== 'running') return;
    const t = c.currentTime + Math.min(3, far / 340);
    const loud = Math.max(0.1, 0.8 - far / 1500);
    this.burst(this.out, t, 2.6, 'lowpass', 220, 0.4, loud, 60, 0.05);
    this.burst(this.out, t + 0.12, 1.2, 'lowpass', 700, 0.3, loud * 0.35, 120, 0.02);
  }

  // ---- what goes on all the time

  private breeze() {
    const c = this.c!;
    const make = (kind: Air, hz: number, q: number) => {
      const [f, g] = [c.createBiquadFilter(), c.createGain()];
      f.type = kind;
      f.frequency.value = hz;
      f.Q.value = q;
      g.gain.value = 0;
      this.noise(0, 1e6).connect(f).connect(g).connect(this.out);
      return { f, g };
    };
    const [wind, sea] = [make('bandpass', 420, 0.8), make('lowpass', 520, 0.3)];
    this.air = { wind: wind.g, tone: wind.f, sea: sea.g };
  }
  /** The wind in the ears, more of it up high and when one goes fast, and the sea nearby. */
  around(wind: number, sea: number, t: number) {
    if (!this.air || !this.c) return;
    const now = this.c.currentTime;
    const gust = 0.72 + 0.28 * Math.sin(t * 0.43) * Math.sin(t * 0.17 + 2);
    this.air.wind.gain.setTargetAtTime(Math.min(0.16, wind * 0.05 * gust), now, 0.3);
    this.air.tone.frequency.setTargetAtTime(340 + 380 * Math.min(1.4, wind) * gust, now, 0.4);
    this.air.sea.gain.setTargetAtTime(sea * 0.085 * (0.6 + 0.4 * Math.sin(t * 0.62)), now, 0.5);
  }
  /** What the person rides: how fast it goes, 0 to 1, or null when it is nothing. */
  engine(kind: 'car' | 'boat' | 'kite' | null, much: number) {
    const { c } = this;
    if (!c) return;
    if (!kind) {
      if (this.motor) {
        const { a, b, g, hiss, blows } = this.motor;
        g.gain.setTargetAtTime(0, c.currentTime, 0.1);
        hiss.gain.setTargetAtTime(0, c.currentTime, 0.1);
        for (const o of [a, b, blows]) o.stop(c.currentTime + 0.5);
        this.motor = null;
      }
      return;
    }
    if (!this.motor) {
      const [a, b, g, f, hiss, air] = [c.createOscillator(), c.createOscillator(), c.createGain(), c.createBiquadFilter(), c.createGain(), c.createBiquadFilter()];
      a.type = 'sawtooth';
      b.type = 'square';
      f.type = 'lowpass';
      f.Q.value = 1.4;
      g.gain.value = 0;
      a.connect(f);
      b.connect(f);
      f.connect(g).connect(this.out);
      air.type = 'bandpass';
      air.frequency.value = 900;
      hiss.gain.value = 0;
      const blows = this.noise(c.currentTime, 1e6);
      blows.connect(air).connect(hiss).connect(this.out);
      a.start();
      b.start();
      this.motor = { a, b, g, f, hiss, blows };
    }
    const m = this.motor;
    const t = c.currentTime;
    const hz = kind === 'car' ? 46 + 92 * much : 38 + 46 * much;
    m.a.frequency.setTargetAtTime(hz, t, 0.08);
    m.b.frequency.setTargetAtTime(hz * 0.502, t, 0.08);
    m.f.frequency.setTargetAtTime(170 + 620 * much, t, 0.1);
    m.g.gain.setTargetAtTime(kind === 'car' ? 0.06 + 0.06 * much : kind === 'boat' ? 0.03 : 0, t, 0.1);
    m.hiss.gain.setTargetAtTime(kind === 'boat' ? 0.09 * much : kind === 'kite' ? 0.05 + 0.1 * much : 0.02 * much, t, 0.15);
  }

  // ---- files of the game

  private load(name: string): Promise<AudioBuffer | null> {
    let it = this.files.get(name);
    if (!it) {
      it = fetch(name)
        .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(String(r.status)))))
        .then((b) => new Promise<AudioBuffer>((yes, no) => void this.c!.decodeAudioData(b, yes, no)))
        .catch((e: Error) => {
          console.warn(`[world] The sound "${name}" cannot be played: ${e.message}.`);
          return null;
        });
      this.files.set(name, it);
    }
    return it;
  }
  private file(name: string, how: How): Playing {
    const c = this.c!;
    const g = c.createGain();
    const pan = c.createStereoPanner ? c.createStereoPanner() : null;
    if (pan) g.connect(pan).connect(this.out);
    else g.connect(this.out);
    const it = { how, g, pan, loud: how.loud ?? 1 };
    const [much, side] = this.from(how);
    g.gain.value = much * it.loud;
    if (pan) pan.pan.value = side;
    let source: AudioBufferSourceNode | null = null;
    let over = false;
    const stop = () => {
      over = true;
      this.going.delete(it);
      try {
        source?.stop();
      } catch {
        // It had not begun.
      }
    };
    void this.load(name).then((b) => {
      if (!b || over) return;
      source = c.createBufferSource();
      source.buffer = b;
      source.loop = !!how.loop;
      source.playbackRate.value = how.pitch ?? 1;
      source.connect(g);
      source.onended = stop;
      source.start();
      this.going.add(it);
    });
    return { stop, loud: (v) => (it.loud = v) };
  }
  music(file: string | null, loud: number) {
    this.wants = file ? { file, loud } : null;
    const { c } = this;
    if (this.song && this.song.file !== file) {
      const { el, g } = this.song;
      if (c) g.gain.setTargetAtTime(0, c.currentTime, 0.4);
      setTimeout(() => el.pause(), 1600);
      this.song = null;
    }
    if (!file || !c) return;
    if (this.song) {
      this.song.g.gain.setTargetAtTime(loud * 0.6, c.currentTime, 0.3);
      return;
    }
    const el = new Audio(file);
    el.loop = true;
    el.crossOrigin = 'anonymous';
    const g = c.createGain();
    g.gain.value = 0;
    c.createMediaElementSource(el).connect(g).connect(this.out);
    g.gain.setTargetAtTime(loud * 0.6, c.currentTime + 0.1, 0.8);
    void el.play().catch((e: Error) => console.warn(`[world] The music "${file}" cannot be played: ${e.message}.`));
    this.song = { file, el, g };
  }
  drop() {
    this.song?.el.pause();
    this.c?.close().catch(nothing);
    this.c = null;
  }
}
