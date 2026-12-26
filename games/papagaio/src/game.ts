// Papagaio: stay in the wind. Everything seen on the screen is drawn from here.
import { labToRgb, light, mix, type Lab, type Rgb } from '../../sdk/color';
import { calmed, KITE_AT } from './cover';
import { advance, clock, EVERY, steer, takeOff, type Clock, type Event, type Flight } from './flight';
import { Ink, picture, type GL, type Pt } from './gl';
import { KITE, Kite, type Pose } from './kite';
import { LAND, paintGirl, paintLand } from './land';
import { makeLook, type Look, type Theme } from './look';
import { Heaven } from './sky';
import { makeWind, METRE, random, WIDE, type Bow } from './wind';

export type Rival = { name: string; m: number; bows: number; path: number[] };
export type Phase = 'ground' | 'fly' | 'fall' | 'drawing';
export type Hooks = {
  tell: (e: Event | { kind: 'launch' } | { kind: 'passed' } | { kind: 'drawn' } | { kind: 'pull'; k: number }) => void;
};

/** How high over the roof the kite waits. */
const START = 262;
const HAND = 104;
const ROOF = 0.815;
const NODES = 30;
/** The size the kite has once it flies. */
const FLYING = 0.88;
const smooth = (v: number, a: number, b: number) => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

type Bit = { x: number; y: number; vx: number; vy: number; r: number; w: number; life: number; c: Rgb; s: number };

export class Game {
  phase: Phase = 'ground';
  flight: Flight;
  look: Look;
  rival: Rival | null = null;
  /** Seconds in the phase, and since the page opened. */
  since = 0;
  t = 0;
  /** How far the line is being pulled before the flight. */
  pull = 0;
  calm = false;
  top = 0;
  private clock!: Clock;
  private ink!: Ink;
  private heaven!: Heaven;
  private kite!: Kite;
  private land: { t: WebGLTexture; w: number }[] = [];
  private girl: { t: WebGLTexture; skin: Rgb } | undefined;
  private W = 1;
  private H = 1;
  private unit = 1;
  private dpr = 1;
  private cam = { y: START, z: 1.16, row: ROOF };
  private chain: { x: number; y: number; px: number; py: number }[] = [];
  private bits: Bit[] = [];
  private caught: { x: number; y: number; vx: number; vy: number; t: number }[] = [];
  private flash: number[] = [];
  private trail: { x: number; m: number }[] = [];
  private roll = 0;
  private yaw = 0;
  private pitch = 0;
  private fallen = 0;
  private ghostM = 0;
  private passed = false;
  private strokes: { u: number; k: number; v: number; l: number; w: number; a: number; curl: number }[] = [];
  private petals: { u: number; k: number; v: number; s: number; r: number }[] = [];
  private shoot = { at: 3, x: 0, y: 0, a: 0, t: 9 };
  private words = { up: 0, dark: false };
  private asCard = false;

  constructor(
    private gl: GL,
    private canvas: HTMLCanvasElement,
    theme: Theme,
    seed: number,
    private hooks: Hooks,
    private make: () => HTMLCanvasElement,
  ) {
    this.look = makeLook(theme);
    this.flight = takeOff(makeWind(seed));
    this.tools();
    const r = random(77);
    for (let i = 0; i < 32; i++) {
      // More of them near the banks, so that the eye finds where the wind ends.
      const side = i % 2 ? 1 : -1,
        u = i % 5 < 3 ? side * (0.66 + r() * 0.3) : side * r() * 0.6;
      this.strokes.push({
        u,
        k: (i * 0.618) % 1,
        v: 0.85 + r() * 0.4,
        l: 16 + r() * 24,
        w: 0.7 + r() * 1.5,
        a: 0.45 + r() * 0.55,
        curl: i % 8 === 1 ? side : 0,
      });
    }
    for (let i = 0; i < 11; i++) this.petals.push({ u: r() * 1.7 - 0.85, k: r(), v: 1.1 + r() * 0.7, s: 2.2 + r() * 2.4, r: r() * 7 });
    this.reset(seed);
  }

  reset(seed: number) {
    this.flight = takeOff(makeWind(seed));
    this.phase = 'ground';
    this.since = 0;
    this.pull = 0;
    this.clock = clock(this.flight);
    this.fallen = 0;
    this.ghostM = 0;
    this.passed = false;
    this.trail = [{ x: WIDE / 2, m: 0 }];
    this.bits = [];
    this.caught = [];
    this.flash = [];
    this.roll = this.yaw = this.pitch = 0;
    this.chain = Array.from({ length: NODES }, (_, i) => ({ x: WIDE / 2, y: -i * 8, px: WIDE / 2, py: -i * 8 }));
  }

  private tools() {
    this.ink = new Ink(this.gl);
    this.heaven = new Heaven(this.gl);
    this.kite = new Kite(this.gl);
  }
  /** The graphics were lost and are back, with nothing in them. The flight goes on where it was. */
  remake() {
    this.tools();
    this.land = [];
    this.girl = undefined;
    this.paint();
  }

  setTheme(theme: Theme) {
    this.look = makeLook(theme);
    this.paint();
  }

  resize(w: number, h: number, dpr: number) {
    this.dpr = dpr;
    this.canvas.width = this.W = Math.round(w * dpr);
    this.canvas.height = this.H = Math.round(h * dpr);
    // As wide as a phone, or as a phone would be at this height.
    this.unit = Math.min(w / WIDE, h / 700) * dpr;
    this.paint();
  }

  private paint() {
    const { gl, look } = this;
    for (const l of this.land) gl.deleteTexture(l.t);
    const wide = Math.max(this.W / this.unit, WIDE) * 1.34,
      res = Math.min(2.6, this.unit * 1.16);
    this.land = paintLand(look, wide, Math.min(res, 2040 / wide), this.make).map((c) => ({ t: picture(gl, c), w: wide }));
    const g = paintGirl(look, Math.min(3, res * 1.1), this.make);
    if (this.girl) gl.deleteTexture(this.girl.t);
    this.girl = { t: picture(gl, g.c), skin: labToRgb(g.skin) };
  }

  /** The picture for a card: the sky of a whole flight, and the kite at the end of it. Its line is for the app to draw. */
  card() {
    this.asCard = true;
    this.phase = 'drawing';
    this.since = 3;
    this.top = this.flight.m = this.flight.best = 1040;
    this.flight.bows = 5;
    for (let i = 0; i < 300; i++) {
      this.t += 1 / 60;
      this.pose(1 / 60);
      this.swing(1 / 60);
    }
    this.draw();
  }

  /** The line lets go and the wind takes the kite. */
  launch() {
    if (this.phase !== 'ground') return;
    this.phase = 'fly';
    this.since = 0;
    this.flight.up = 58 + 26 * this.pull;
    this.pull = 0;
    this.hooks.tell({ kind: 'launch' });
  }

  drag(dx: number) {
    if (this.phase === 'fly') steer(this.flight, ((dx * this.dpr) / this.unit) * 1.25);
  }

  tick(dt: number) {
    dt = Math.min(dt, 0.05);
    this.t += dt;
    this.since += dt;
    const f = this.flight;
    if (this.phase === 'fly') {
      const mark = () => {
        const e = this.trail[this.trail.length - 1];
        if (f.m - e.m >= 1.6) this.trail.push({ x: e.x + (f.x - e.x) * 0.42, m: f.m });
      };
      advance(f, this.clock, dt, mark, (e) => this.heard(e));
      if (this.rival && this.ghostM < this.rival.m) this.ghostM += f.wind.lift(this.ghostM) * 1.02 * dt * smooth(this.since, 0, 0.8);
      if (this.rival && !this.passed && Math.round(f.m) > Math.round(this.rival.m)) {
        this.passed = true;
        this.burst(f.x, START + f.m * METRE, 26, 330);
        this.hooks.tell({ kind: 'passed' });
      }
    } else if (this.phase === 'fall') {
      this.fallen += dt;
      f.vx *= Math.exp(-dt * 3);
      if (this.since > 1.15) {
        this.phase = 'drawing';
        this.since = 0;
      }
    } else if (this.phase === 'drawing' && this.since > 1.5 && this.since - dt <= 1.5) this.hooks.tell({ kind: 'drawn' });
    this.night(dt);
    this.pose(dt);
    this.swing(dt);
    this.fly(dt);
    this.look2(dt);
  }

  /** Now and then a star falls, where there are stars. */
  private night(dt: number) {
    const s = this.shoot;
    s.t += dt;
    s.at -= dt;
    if (s.at < 0 && !this.calm) {
      s.at = 4 + Math.random() * 6;
      if (this.look.dark || this.flight.m > 900) {
        s.t = 0;
        s.x = 0.15 + Math.random() * 0.7;
        s.y = 0.06 + Math.random() * 0.26;
        s.a = Math.random() > 0.5 ? 0.5 : Math.PI - 0.5;
      }
    }
  }

  private heard(e: Event) {
    if (e.kind === 'bow') {
      this.caught.push({ x: e.x, y: START + e.m * METRE, vx: 0, vy: 0, t: 0 });
      this.flash.push(0);
      this.burst(e.x, START + e.m * METRE, 7, 170);
    }
    if (e.kind === 'over') {
      this.phase = 'fall';
      this.since = 0;
      this.top = this.flight.best;
    }
    this.hooks.tell(e);
  }

  private burst(x: number, y: number, n: number, speed: number) {
    const cs = [this.look.accent, this.look.paper].map(labToRgb);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 7,
        v = speed * (0.35 + Math.random() * 0.65);
      this.bits.push({
        x,
        y,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v + 90,
        r: a,
        w: (Math.random() - 0.5) * 16,
        life: 0.55 + Math.random() * 0.4,
        c: cs[i % 2],
        s: 1.8 + Math.random() * 2.2,
      });
    }
  }

  private pose(dt: number) {
    const f = this.flight,
      k = 1 - Math.exp(-dt * 9);
    const still = this.phase === 'ground';
    const lean = still ? Math.sin(this.t * 0.9) * 0.1 : clamp(f.vx / 640, -0.62, 0.62);
    const wob = f.loose * (Math.sin(this.t * 11) * 0.22 + Math.sin(this.t * 17.3) * 0.1);
    this.roll += (-lean + wob - this.roll) * k;
    this.yaw += (clamp(f.vx / 520, -0.7, 0.7) + 0.16 * Math.sin(this.t * 1.7) - this.yaw) * k * 0.8;
    this.pitch += ((still ? 0.2 + 0.05 * Math.sin(this.t * 1.3) : 0.12 + 0.3 * f.loose) - this.pitch) * k;
  }

  /** The kite's own place in the world. */
  private spot() {
    const f = this.flight;
    if (this.phase === 'ground') return { x: WIDE / 2 + Math.sin(this.t * 0.9) * 13, y: START + Math.sin(this.t * 1.31) * 7 - this.pull * 34 };
    const s = this.fallen;
    return { x: f.x + Math.sin(s * 5.2) * 34 * Math.min(1, s), y: START + f.m * METRE - 130 * s * s };
  }

  private size() {
    return lerp(1.12, FLYING, this.phase === 'ground' ? 0 : this.phase === 'fly' ? smooth(this.since, 0, 1.2) : 1);
  }

  /** The kite as it is now, in world units and at the origin. */
  private shape(): Pose {
    const f = this.flight;
    return {
      x: 0,
      y: 0,
      scale: this.size(),
      roll: this.roll - this.fallen * 0.9 * Math.sin(this.t * 4),
      yaw: this.yaw,
      pitch: this.pitch,
      flutter: 0.12 + f.loose * 1.4 + Math.abs(f.vx) / 900,
      t: this.t,
      alpha: 1,
      ghost: 0,
      lamp: 0,
      sun: { x: 0, y: 0 },
    };
  }

  private swing(dt: number) {
    // The tail is a chain that the air holds back, tied to the lowest point of the kite.
    const p = this.spot(),
      c = this.chain,
      [ax, down] = this.kite.place(this.shape(), 0, -KITE.down * 0.97),
      ay = -down;
    const n = Math.max(1, Math.round(dt / 0.008)),
      h = dt / n,
      flying = this.phase === 'fly';
    const air = flying ? 1500 : 620,
      len = this.link();
    for (let s = 0; s < n; s++) {
      for (let i = 1; i < NODES; i++) {
        const q = c[i],
          vx = (q.x - q.px) * 0.976,
          vy = (q.y - q.py) * 0.95;
        q.px = q.x;
        q.py = q.y;
        const wave = this.calm ? 0 : Math.sin(this.t * (flying ? 7.5 : 3.2) - i * 0.42) * (flying ? 420 : 190) * (i / NODES);
        q.x += vx + (wave + (this.asCard ? 460 : this.phase === 'ground' ? 130 : 0)) * h * h;
        q.y += vy - air * h * h;
      }
      for (let it = 0; it < 7; it++) {
        c[0].x = p.x + ax;
        c[0].y = ay;
        for (let i = 1; i < NODES; i++) {
          const a = c[i - 1],
            b = c[i],
            dx = b.x - a.x,
            dy = b.y - a.y,
            d = Math.hypot(dx, dy) || 1,
            g = (d - len) / d;
          if (i === 1) {
            b.x -= dx * g;
            b.y -= dy * g;
          } else {
            a.x += dx * g * 0.5;
            a.y += dy * g * 0.5;
            b.x -= dx * g * 0.5;
            b.y -= dy * g * 0.5;
          }
        }
      }
    }
  }
  /** The tail gets longer with each bow. */
  private link() {
    return 4.2 + 3.4 * Math.min(1, this.flight.bows / 16);
  }

  private fly(dt: number) {
    for (const b of this.bits) {
      b.life -= dt;
      b.vy -= 520 * dt;
      b.vx *= Math.exp(-dt * 2.2);
      b.vy *= Math.exp(-dt * 1.4);
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.r += b.w * dt;
    }
    this.bits = this.bits.filter((b) => b.life > 0);
    this.flash = this.flash.map((v) => v + dt * 2.4).filter((v) => v < 1);
    for (const c of this.caught) c.t += dt * 3.2;
    this.caught = this.caught.filter((c) => c.t < 1);
  }

  private look2(dt: number) {
    const f = this.flight,
      cam = this.cam;
    const tall = this.H / this.unit;
    if (this.phase === 'ground') {
      cam.y = 0;
      cam.z = Math.min(1.16, (tall * 0.6) / 420);
      cam.row = ROOF;
      return;
    }
    const go = this.phase === 'fly' ? smooth(this.since, 0, 1.15) : 1;
    const y = START + f.m * METRE,
      z0 = Math.min(1.16, (tall * 0.6) / 420);
    const wantRow = 0.62 + 0.03 * Math.min(1, f.m / 1500),
      wantZ = 1 - 0.1 * smooth(f.m, 200, 1600);
    cam.z = lerp(z0, wantZ, go);
    cam.row = lerp(ROOF - (START * z0) / tall, wantRow, go);
    cam.y = y;
    void dt;
  }

  private X(x: number) {
    return this.W / 2 + (x - WIDE / 2) * this.unit * this.cam.z;
  }
  private Y(y: number) {
    return this.H * this.cam.row - (y - this.cam.y) * this.unit * this.cam.z;
  }

  /** 0 while flying, 1 when the whole flight is on the screen as one drawing. */
  private get drawn() {
    return this.phase === 'drawing' ? smooth(this.since, 0, 1.35) : 0;
  }

  /**
   * Where a point of a flight lands in the drawing. It is the line as seen from the
   * roof: it gets smaller as it goes away, and the higher the flight the calmer it is.
   */
  private at(x: number, m: number): [number, number] {
    const zl = 0.78,
      base = this.H * ROOF - (HAND + 3) * this.unit * zl;
    const full = Math.max(this.top, this.rival?.m ?? 0, 220),
      far = 0.75;
    const span = base - this.H * 0.37,
      u = m / full;
    const away = 1 / (1 + u * far);
    return [
      this.W / 2 + 2 * this.unit * zl + (x - WIDE / 2) * this.unit * 1.05 * away * smooth(m, 0, full * 0.2),
      base - span * u * away * (1 + far),
    ];
  }

  /** What the page needs to put its words over the picture. */
  get seen() {
    const m = this.flight.m;
    const f = this.flight;
    return {
      m: Math.max(f.best, 0),
      loose: f.loose,
      dark: this.words.dark,
      mark:
        this.rival && !this.passed
          ? { y: this.Y(START + this.rival.m * METRE) / this.dpr, on: this.phase === 'fly' && this.rival.m - m < 130 }
          : null,
      drawn: this.drawn,
      rivalAt: this.rival ? this.at(this.rival.path[this.rival.path.length - 1] ?? WIDE / 2, this.rival.m).map((v) => v / this.dpr) : null,
      topAt: this.at(this.flight.path[this.flight.path.length - 1], this.top).map((v) => v / this.dpr),
    };
  }

  draw() {
    const { gl, ink, look, W, H, unit } = this;
    const R: [number, number] = [W, H];
    const f = this.flight,
      m = Math.max(0, f.m),
      d = this.drawn,
      z = this.cam.z,
      k = unit * z;
    gl.viewport(0, 0, W, H);

    // The sky, and in the drawing the whole way up in one.
    const now = look.sky(m),
      all = look.whole(Math.max(this.top, this.rival?.m ?? 0));
    const sky = now.map((c, i) => mix(c, all[i], d)) as [Lab, Lab, Lab, Lab];
    this.words.dark = light(sky[2]) < 0.36;
    const deep = lerp(m, this.top * 0.8, d);
    // The sun goes down as the kite goes up; the moon stays and watches.
    const sun = { x: W * 0.72, y: H * (0.44 + 0.17 * smooth(m, 0, 700) + 0.46 * smooth(m, 640, 1500)), r: unit * 56 * z };
    const moon = { x: W * (0.69 + 0.09 * smooth(m, 0, 800)), y: H * (0.44 - 0.16 * smooth(m, 0, 900)), r: unit * 39 * z };
    const c = look.dark ? moon : sun;
    const disc = {
      x: lerp(c.x, W * 0.77, d),
      y: lerp(c.y, H * 0.62, d),
      r: lerp(c.r, unit * (look.dark ? 25 : 34), d),
      on: 1,
      halo: look.dark ? 0.8 : 0.95,
    };
    const discC = look.dark ? look.disc : mix(look.disc, look.dusk, lerp(smooth(m, 380, 900), 0.35, d));
    const fog = (look.dark ? 0.62 : 0.86) * smooth(m, 560, 735) * (1 - smooth(m, 770, 905)) * (1 - d);
    this.heaven.draw({
      R,
      sky,
      disc,
      discC,
      fog,
      fogC: mix(look.cloud[0], sky[1], look.dark ? 0.35 : 0.12),
      moon: look.dark ? 1 : 0,
      stars: (look.dark ? 0.6 : 0) * (1 - smooth(m, 300, 900)) + smooth(deep, 700, 1250),
      aurora: smooth(deep, 1250, 1750),
      tints: look.aurora,
      t: this.calm ? 0 : this.t,
      rise: m * METRE * unit,
      px: this.dpr,
    });

    this.falling(1 - d);
    ink.flush(R);
    this.cloudsFar(R, d);
    this.ground(R, d);
    this.birds(1 - d);
    if (d < 1) this.wind(1 - d);
    this.rivalLine(d);
    this.myLine(d);
    if (d < 1) this.bowsAhead(1 - d);
    ink.flush(R);

    this.cloudsNear(R, d);
    this.kites(R, d, disc);
    for (const b of this.bits) {
      const x = this.X(b.x),
        y = this.Y(b.y),
        s = b.s * k * Math.min(1, b.life * 3),
        c = Math.cos(b.r) * s,
        q = Math.sin(b.r) * s;
      ink.quad([x + c * 1.5, y + q * 1.5, x - q, y + c, x - c * 1.5, y - q * 1.5, x + q, y - c], b.c, Math.min(1, b.life * 4) * (1 - d));
    }
    ink.flush(R);
  }

  private falling(alpha: number) {
    const s = this.shoot;
    if (s.t > 0.9 || alpha <= 0) return;
    const { W, H, unit } = this,
      go = 1 - (1 - s.t / 0.9) ** 2,
      l = 260 * unit,
      x = W * s.x + Math.cos(s.a) * l * go,
      y = H * s.y + Math.sin(s.a) * l * go;
    const tail = 120 * unit * Math.sin(Math.PI * (s.t / 0.9));
    this.ink.line(
      [
        { x: x - Math.cos(s.a) * tail, y: y - Math.sin(s.a) * tail, w: 0.2 * unit, a: 0 },
        { x, y, w: 1.3 * unit, a: 1 },
      ],
      [1, 1, 1],
      0.9 * (1 - s.t / 0.9) ** 0.6 * alpha,
    );
  }

  /** Two flocks cross the sky, low, where there are still people to see them. */
  private birds(alpha: number) {
    const { ink, look, W, H, unit } = this,
      m = this.flight.m;
    if (m > 640 || alpha <= 0) return;
    const c = labToRgb(mix(look.land[1], look.ink, look.dark ? 0.2 : 0.35));
    for (const [at, dir, n] of [
      [96, 1, 7],
      [372, -1, 5],
    ]) {
      const y0 = H * 0.36 + (m - at) * METRE * unit * 0.62;
      if (y0 < -60 * unit || y0 > H + 60 * unit) continue;
      const go = W * (dir > 0 ? -0.18 : 1.18) + dir * (((this.t * 26 + at * 3) % 560) * unit);
      for (let i = 0; i < n; i++) {
        const side = i % 2 ? 1 : -1,
          rank = Math.ceil(i / 2),
          x = go - dir * rank * 15 * unit,
          y = y0 + side * rank * 8.5 * unit + Math.sin(this.t * 1.3 + i) * 2.4 * unit;
        const flap = Math.sin(this.t * 7.5 - rank * 0.8) * (0.5 + 0.5 * Math.sin(this.t * 0.7 + i)),
          s = (6.2 - rank * 0.35) * unit;
        for (const w of [-1, 1]) {
          const pts: Pt[] = [];
          for (let j = 0; j <= 6; j++) {
            const u = j / 6;
            pts.push({
              x: x + w * s * u,
              y: y - s * (0.55 * Math.sin(u * Math.PI * 0.62) * (0.55 + 0.6 * flap) - 0.1 * u),
              w: 0.95 * unit * (1 - 0.8 * u),
              a: 1,
            });
          }
          ink.line(pts, c, 0.8 * alpha);
        }
      }
    }
  }

  private cloudsFar(R: [number, number], d: number) {
    const { look, W, H, unit } = this,
      m = this.flight.m,
      a = 1 - d;
    const [lit, dim] = look.cloud;
    const low = look.sky(m)[1],
      deepen = smooth(m, 760, 1700) * (look.dark ? 0.5 : 0.62);
    // Each cloud has a place in the sky and passes at its own pace.
    const list = [
      [60, 0.2, 230, 0, 0.16, 0.75],
      [150, 0.86, 200, 1, 0.2, 0.7],
      [330, 0.1, 320, 2, 0.26, 0.85],
      [420, 0.9, 380, 0, 0.32, 0.9],
      [540, 0.34, 420, 3, 0.4, 0.9],
      [640, 0.98, 520, 1, 0.46, 0.95],
      [700, 0.02, 560, 0, 0.5, 1],
      [760, 0.6, 640, 2, 0.55, 1],
      [1010, 0.86, 300, 3, 0.3, 0.55],
      [1240, 0.08, 280, 1, 0.26, 0.4],
    ];
    for (const [at, x, w, n, par, al] of list) {
      const y = H * 0.4 + (m - at) * METRE * unit * par;
      const ww = w * unit,
        drift = Math.sin(at) * 30 + this.t * (2 + par * 5) * (this.calm ? 0 : 1);
      this.heaven.lay(R, this.heaven.clouds, W * x - ww / 2 + drift * this.dpr, y - ww / 4, ww, ww / 2, al * a * (look.dark ? 0.8 : 0.94), {
        n,
        lit: mix(lit, low, deepen),
        dim: mix(dim, low, 0.3 + deepen * 0.5),
        flip: n % 2 === 1,
      });
    }
    // Above it all, the clouds are a sea that stays below for a long while.
    const floor = smooth(m, 690, 900) * a;
    if (floor > 0.01)
      for (const [row, back] of [
        [0, 1],
        [1, 0],
      ]) {
        for (let i = 0; i < 6; i++) {
          const ww = (430 + ((i * 7 + row * 3) % 4) * 60) * unit,
            sink = (m - 900) * METRE * unit * (back ? 0.03 : 0.05),
            y = H * (back ? 0.865 : 0.955) + sink + 60 * unit * (1 - smooth(m, 690, 1000));
          const roll = Math.sin(this.t * 0.12 + i * 1.7 + row) * 9 * unit;
          this.heaven.lay(R, this.heaven.clouds, W * ((i + (back ? 0.5 : 0)) / 5) - ww / 2 + roll, y - ww * 0.27, ww, ww / 2, floor, {
            n: (i + row * 2) % 4,
            lit: mix(mix(lit, look.dusk, look.dark ? 0 : 0.35 * smooth(m, 800, 1100)), look.sky(m)[0], deepen * 0.7 + back * 0.22),
            dim: mix(dim, look.sky(m)[0], 0.35 + deepen * 0.45 + back * 0.15),
            flip: (i + row) % 2 === 0,
          });
        }
      }
  }

  private cloudsNear(R: [number, number], d: number) {
    const { look, H, W, unit } = this,
      m = this.flight.m;
    for (const [at, x, w, n] of [
      [300, 0.98, 620, 1],
      [585, 0.0, 760, 2],
      [676, 0.97, 860, 0],
      [738, 0.12, 980, 3],
      [792, 0.86, 900, 1],
    ]) {
      const y = H * 0.35 + (m - at) * METRE * unit * 1.5,
        ww = w * unit;
      this.heaven.lay(R, this.heaven.clouds, W * x - ww / 2, y - ww / 4, ww, ww / 2, 0.5 * (1 - d) * (look.dark ? 0.62 : 1), {
        n,
        lit: look.cloud[0],
        dim: mix(look.cloud[1], look.cloud[0], 0.4),
      });
    }
  }

  private ground(R: [number, number], d: number) {
    const { heaven, land, W, H, unit, ink, look } = this;
    const z = this.cam.z;
    const put = (roof: number, s: number, alpha: number, live: boolean) => {
      const depth = [0.4, 0.68, 1];
      LAND.forEach((l, i) => {
        const w = land[i].w * unit * s,
          h = (l.h + (i === 2 ? l.sink : 0)) * unit * s;
        // What is far moves less as the camera rises.
        const y = live ? H * ROOF + (roof - H * ROOF) * depth[i] : roof;
        const low = i === 2 ? y + l.sink * unit * s : y + l.sink * unit * s * 0.6;
        heaven.lay(R, land[i].t, W / 2 - w / 2, low - h, w, h, alpha);
      });
      if (roof < H * 1.6) this.girlAt(R, W / 2, roof, s * unit, alpha);
      this.cloths(W / 2, roof, s * unit, alpha);
      // Under the roof there is only roof.
      const y1 = roof + LAND[2].sink * unit * s - 2;
      if (y1 < H) ink.quad([0, y1, W, y1, W, H + 4, 0, H + 4], labToRgb(look.land[2]), alpha);
    };
    const live = this.Y(0);
    if (live < H * 1.9 && d < 1) put(live, z, 1 - d, true);
    if (d > 0) put(H * ROOF + (1 - d) * H * 0.3, 0.78, Math.min(1, d * 1.6), false);
  }

  private girlAt(R: [number, number], x: number, roof: number, s: number, alpha: number) {
    const { girl } = this;
    if (!girl) return;
    const w = 80 * s,
      h = 110 * s;
    this.heaven.lay(R, girl.t, x - w / 2, roof - 108 * s, w, h, alpha);
    const p = this.phase === 'ground' ? this.pull : 0,
      hy = roof - (HAND + 3 - p * 26) * s,
      hx = x + 2 * s;
    for (const side of [-1, 1]) {
      const ax = x + side * 7.4 * s,
        ay = roof - 65 * s,
        ex = x + side * (13.5 + p * 4) * s,
        ey = roof - (84 - p * 16) * s;
      const pts: Pt[] = [];
      for (let i = 0; i <= 8; i++) {
        const t = i / 8,
          u = 1 - t;
        pts.push({
          x: u * u * ax + 2 * u * t * ex + t * t * (hx + side * 1.4 * s),
          y: u * u * ay + 2 * u * t * ey + t * t * (hy + side * 2 * s),
          w: (2.7 - 0.6 * t) * s,
          a: 1,
        });
      }
      this.ink.line(pts, girl.skin, alpha);
    }
  }

  /** Three cloths on the line show which way the wind blows. */
  private cloths(cx: number, roof: number, s: number, alpha: number) {
    const { ink, look } = this;
    const x0 = cx + 93 * s,
      x1 = cx + 179 * s,
      y0 = roof - 91 * s;
    const sag = (u: number) => y0 + 5 * s * 4 * u * (1 - u);
    ink.line(
      Array.from({ length: 13 }, (_, i) => ({ x: lerp(x0, x1, i / 12), y: sag(i / 12), w: 0.55 * s, a: 1 })),
      labToRgb(look.land[2]),
      alpha,
    );
    const cs = [look.paper, look.accent, mix(look.land[1], look.paper, 0.35)].map(labToRgb);
    [
      [0.08, 0.32, 34],
      [0.4, 0.62, 26],
      [0.7, 0.93, 38],
    ].forEach(([a, b, drop], i) => {
      const N = 7;
      for (let j = 0; j < N; j++) {
        const u = lerp(a, b, j / N),
          v = lerp(a, b, (j + 1) / N),
          blow = (q: number) => (this.calm ? 0 : Math.sin(this.t * 3.4 - q * 24 + i) * 3.4 + 4) * s;
        const ax = lerp(x0, x1, u),
          bx = lerp(x0, x1, v),
          ay = sag(u),
          by = sag(v);
        const shade = 0.86 + 0.14 * Math.cos(this.t * 3.4 - u * 24 + i);
        ink.quad(
          [
            ax,
            ay,
            bx,
            by,
            bx + blow(v),
            by + (drop + Math.sin(this.t * 3.4 - v * 24) * 1.2) * s,
            ax + blow(u),
            ay + (drop + Math.sin(this.t * 3.4 - u * 24) * 1.2) * s,
          ],
          cs[i].map((c) => c * shade) as Rgb,
          alpha,
        );
      }
    });
  }

  private wind(alpha: number) {
    const { ink, look, H, unit } = this,
      f = this.flight,
      w = f.wind,
      k = unit * this.cam.z;
    const on = this.phase === 'ground' ? 0.55 : 1;
    const span = H / k / METRE,
      low = f.m - span * 0.42,
      c = labToRgb(look.wind);
    const mid = (m: number) => (m < 0 ? WIDE / 2 : w.middle(m)),
      half = (m: number) => w.half(Math.max(0, m));
    // Its body: a soft light that says where it blows.
    const body: Pt[] = [],
      core: Pt[] = [];
    for (let m = low; m < f.m + span * 0.75; m += 5) {
      const y = this.Y(START + m * METRE),
        x = this.X(mid(m)),
        a = smooth(m, -34, 10);
      body.push({ x, y, w: half(m) * k * 1.18, a });
      core.push({ x, y, w: half(m) * k * 0.55, a });
    }
    const pale = look.dark ? 0.15 : 0.3 - 0.12 * smooth(f.m, 300, 1000);
    ink.line(body, c, pale * alpha * on, true);
    ink.line(core, c, pale * 0.6 * alpha * on, true);
    // And its strokes, that run ahead of the kite.
    const t = this.calm ? this.t * 0.4 : this.t,
      range = span * 1.5;
    const run = (at: number, v: number) => {
      const speed = (0.62 + 0.4 * smooth(f.m, 0, 1500)) * v * (this.phase === 'ground' ? 0.45 : 1);
      return (((at + (t * speed * 20 + f.m * 0.35) / range) % 1) + 1) % 1;
    };
    for (const s of this.strokes) {
      const go = run(s.k, s.v),
        head = low - s.l + go * (range + s.l),
        show = smooth(go, 0, 0.12) * (1 - smooth(go, 0.8, 1));
      if (show <= 0) continue;
      const pts: Pt[] = [],
        N = 16;
      for (let i = 0; i <= N; i++) {
        const q = i / N,
          m = head - s.l * (1 - q);
        pts.push({
          x: this.X(mid(m) + (s.u + 0.05 * Math.sin(m * 0.09 + s.k * 40)) * half(m)),
          y: this.Y(START + m * METRE),
          w: s.w * k * (s.curl ? 0.2 + 0.8 * Math.sin((Math.PI / 2) * q) : 0.25 + 0.75 * Math.sin(Math.PI * q)),
          a: (s.curl ? Math.sin((Math.PI / 2) * q) : Math.sin(Math.PI * q)) * smooth(m, -26, 0),
        });
      }
      if (s.curl) {
        // The end of some of them turns in on itself, the way a hand draws the wind.
        const e = pts[N],
          b = pts[N - 1],
          base = smooth(head, -26, 0),
          M = 30;
        let x = e.x,
          y = e.y,
          an = Math.atan2(e.y - b.y, e.x - b.x);
        for (let i = 1; i <= M; i++) {
          const q = i / M;
          an += s.curl * (0.055 + 0.36 * q * q);
          const st = (6.4 - 4.2 * q) * k;
          x += Math.cos(an) * st;
          y += Math.sin(an) * st;
          pts.push({ x, y, w: s.w * k * (1 - 0.82 * q), a: base * (1 - 0.55 * q) });
        }
      }
      ink.line(pts, c, s.a * show * alpha * on * (look.dark ? 0.5 : 0.82));
    }
    // Petals near the ground; higher up there is only light in the wind.
    const tint = labToRgb(mix(look.petal, look.wind, smooth(f.m, 300, 700)));
    for (const p of this.petals) {
      const go = run(p.k, p.v),
        m = low + go * range,
        show = smooth(go, 0, 0.1) * (1 - smooth(go, 0.8, 1)) * smooth(m, -20, 6);
      if (show <= 0) continue;
      const x = this.X(mid(m) + (p.u + 0.13 * Math.sin(m * 0.12 + p.r)) * half(m)),
        y = this.Y(START + m * METRE),
        a = t * 2.2 * p.v + p.r,
        thin = 0.25 + 0.75 * Math.abs(Math.cos(t * 3.1 * p.v + p.r)),
        q = p.s * k * lerp(1, 0.5, smooth(f.m, 300, 700));
      const ca = Math.cos(a) * q,
        sa = Math.sin(a) * q;
      ink.quad(
        [x + ca * 1.7, y + sa * 1.7, x - sa * thin, y + ca * thin, x - ca * 1.7, y - sa * 1.7, x + sa * thin, y - ca * thin],
        tint,
        0.9 * show * alpha,
      );
    }
  }

  private bowShape(x: number, y: number, a: number, flip: number, s: number, c: Rgb, back: Rgb, alpha: number) {
    const q = Math.cos(flip),
      col = q > 0 ? c : back,
      w = Math.max(0.16, Math.abs(q)),
      ca = Math.cos(a),
      sa = Math.sin(a);
    const P = (u: number, v: number): [number, number] => [x + (u * ca - v * sa) * s, y + (u * sa + v * ca) * s];
    for (const side of [-1, 1]) {
      const o = P(0, 0),
        p = P(side * 9.5 * w, -5.4),
        r = P(side * 8 * w, 0.4),
        t = P(side * 9.5 * w, 5.4);
      this.ink.tri(o[0], o[1], p[0], p[1], r[0], r[1], col, alpha);
      this.ink.tri(o[0], o[1], r[0], r[1], t[0], t[1], col.map((v) => v * 0.88) as Rgb, alpha);
    }
    const n = [P(-1.7, 0), P(0, -2.3), P(1.7, 0), P(0, 2.3)].flat();
    this.ink.quad(n, col.map((v) => v * 0.7) as Rgb, alpha);
  }

  private bowsAhead(alpha: number) {
    const f = this.flight,
      k = this.unit * this.cam.z,
      c = labToRgb(this.look.accent),
      p = labToRgb(this.look.paper);
    if (this.phase === 'ground') return;
    for (let n = f.next; n < f.next + 14; n++) {
      const b: Bow = f.wind.bow(n),
        y = this.Y(START + b.m * METRE);
      if (y < -30 || y > this.H + 30) continue;
      const x = this.X(b.x + Math.sin(this.t * 2.2 + n) * 3),
        beat = 1 + 0.08 * Math.sin(this.t * 5 + n);
      this.ink.glow(x, y, 31 * k * beat, c, 0.44 * alpha);
      this.bowShape(x, y, Math.sin(this.t * 1.6 + n) * 0.5, Math.sin(this.t * 1.9 + n) * 0.95, 1.4 * k * beat, c, p, alpha);
    }
  }

  private wave(from: number, d: number) {
    return this.flight.loose * 17 * Math.sin(from * 0.043 - this.t * 8) * smooth(from, 0, 90) * (1 - d);
  }

  private myLine(d: number) {
    if (this.asCard) return;
    const { ink, look, H, unit } = this,
      f = this.flight,
      s = this.spot(),
      k = unit * this.cam.z;
    const c = labToRgb(mix(light(look.sky(f.m)[1]) > 0.5 ? look.ink : look.paper, look.paper, d));
    const pts: Pt[] = [],
      w = lerp(1.0 * k, 1.5 * unit, d);
    if (this.phase === 'ground') {
      const hx = WIDE / 2 + 2,
        hy = HAND + 3 - this.pull * 26,
        tight = 1 - this.pull;
      for (let i = 0; i <= 22; i++) {
        const u = i / 22;
        pts.push({
          x: this.X(lerp(hx, s.x, u) + Math.sin(u * Math.PI) * 12 * tight),
          y: this.Y(lerp(hy, s.y, u) - Math.sin(u * Math.PI) * 9 * tight),
          w: 0.75 * k,
          a: 1,
        });
      }
    } else {
      const top = START + f.m * METRE,
        lowM = f.m - H / k / METRE;
      const soft = d > 0 ? calmed(this.trail, Math.max(this.top, 220)) : this.trail;
      const every = d > 0 ? Math.max(1, Math.floor(this.trail.length / 260)) : 1;
      if (lowM < 0 && d < 1) pts.push({ x: this.X(WIDE / 2 + 2), y: this.Y(HAND + 3), w, a: 1 - d });
      // Close to the kite the line leaves by itself, out of the cross of the canes.
      const near = 11;
      for (let i = 0; i < soft.length; i += every) {
        const q = soft[i],
          from = (f.m - q.m) * METRE;
        if (d === 0 && q.m < lowM) continue;
        if (q.m > f.m - near && d < 1) break;
        const [ax, ay] = d > 0 ? this.at(q.x, q.m) : [0, 0];
        pts.push({ x: lerp(this.X(q.x + this.wave(from, d)), ax, d), y: lerp(this.Y(START + q.m * METRE), ay, d), w, a: 1 });
      }
      const [ax, ay] = this.at(soft[soft.length - 1].x, f.m),
        ex = lerp(this.X(s.x), ax, d),
        ey = lerp(this.Y(s.y), ay, d);
      const a = pts[pts.length - 1],
        b = pts[pts.length - 2];
      if (a && b && d < 1) {
        const l = Math.hypot(ex - a.x, ey - a.y),
          t = Math.hypot(a.x - b.x, a.y - b.y) || 1,
          r = -this.roll;
        const p1 = [a.x + ((a.x - b.x) / t) * l * 0.4, a.y + ((a.y - b.y) / t) * l * 0.4],
          p2 = [ex + Math.sin(r) * l * 0.42, ey + Math.cos(r) * l * 0.42];
        for (let i = 1; i <= 14; i++) {
          const u = i / 14,
            v = 1 - u;
          pts.push({
            x: v * v * v * a.x + 3 * v * v * u * p1[0] + 3 * v * u * u * p2[0] + u * u * u * ex,
            y: v * v * v * a.y + 3 * v * v * u * p1[1] + 3 * v * u * u * p2[1] + u * u * u * ey,
            w,
            a: 1,
          });
        }
      } else pts.push({ x: ex, y: ey, w, a: 1 });
      void top;
    }
    ink.line(pts, c, 1);
    // A caught bow sends a light down the line to the hand; so does the end of a flight, upwards.
    const run = this.flash.map((v) => ({ at: 1 - v, a: (1 - v) * (1 - d), len: 7, w: 2.6 * k }));
    if (this.phase === 'drawing' && this.since > 1.2 && this.since < 2.6)
      run.push({ at: (this.since - 1.2) / 1.4, a: 1, len: Math.round(pts.length * 0.16), w: 3.1 * unit });
    for (const v of run) {
      const i = Math.floor(v.at * (pts.length - 1)),
        part = pts.slice(Math.max(0, i - v.len), i + 1);
      if (part.length > 2)
        ink.line(
          part.map((p, j) => ({ ...p, w: v.w * (0.4 + 0.6 * (j / part.length)), a: j / part.length })),
          labToRgb(look.accent),
          v.a,
        );
    }
  }

  private rivalLine(d: number) {
    const r = this.rival;
    if (!r) return;
    const { ink, look, W } = this,
      k = this.unit * this.cam.z,
      white = labToRgb(look.paper);
    if (d > 0) {
      const soft = calmed(
        r.path.map((x, i) => ({ x, m: Math.min(i * EVERY, r.m) })),
        Math.max(r.m, 220),
      );
      const pts = soft.map((q) => {
        const [ax, ay] = this.at(q.x, q.m);
        return { x: ax, y: ay, w: 0.95 * this.unit, a: 1 };
      });
      // Dashes, so that the two lines are told apart without colour.
      let gone = 0,
        dash: Pt[] = [];
      for (let i = 0; i + 1 < pts.length; i++) {
        const a = pts[i],
          b = pts[i + 1],
          l = Math.hypot(b.x - a.x, b.y - a.y),
          n = Math.max(1, Math.ceil(l / (1.6 * this.unit)));
        for (let j = 0; j < n; j++) {
          const u = j / n,
            on = (gone / this.unit) % 9 < 5;
          if (on) dash.push({ x: lerp(a.x, b.x, u), y: lerp(a.y, b.y, u), w: a.w, a: 1 });
          else if (dash.length) {
            ink.line(dash, white, d * 0.85);
            dash = [];
          }
          gone += l / n;
        }
      }
    }
    if (d < 1 && this.phase !== 'ground') {
      const y = this.Y(START + r.m * METRE);
      if (y > -20 && y < this.H + 20)
        for (let x = 14 * this.dpr; x < W - 14 * this.dpr; x += 15 * this.dpr)
          ink.line(
            [
              { x, y, w: 0.9 * this.dpr, a: 1 },
              { x: x + 8 * this.dpr, y, w: 0.9 * this.dpr, a: 1 },
            ],
            white,
            0.85 * (1 - d) * (this.passed ? 0.3 : 1),
          );
      const pts: Pt[] = [],
        low = this.ghostM - 60;
      for (let m = Math.max(0, low); m <= this.ghostM; m += 3) {
        const i = m / EVERY,
          a = r.path[Math.floor(i)] ?? 0,
          b = r.path[Math.min(r.path.length - 1, Math.floor(i) + 1)] ?? a;
        pts.push({ x: this.X(lerp(a, b, i % 1)), y: this.Y(START + m * METRE), w: 0.8 * k, a: smooth(m, low, this.ghostM) });
      }
      if (pts.length > 1 && this.ghostM < r.m) ink.line(pts, white, 0.7 * (1 - d));
    }
  }

  private kites(R: [number, number], d: number, disc: { x: number; y: number }) {
    const { look, ink, unit } = this,
      f = this.flight,
      s = this.spot(),
      k = unit * this.cam.z,
      size = this.size();
    const road = this.phase === 'drawing' ? calmed(this.trail, Math.max(this.top, 220)) : this.trail;
    const [ax, ay] = this.asCard ? [this.W * KITE_AT[0], this.H * KITE_AT[1]] : this.at(road[road.length - 1].x, f.m),
      small = unit * (this.asCard ? 0.92 : 0.46);
    const lamp = look.dark ? 0.35 + 0.65 * smooth(f.m, 500, 1300) : smooth(f.m, 980, 1600);
    const own = this.shape();
    const pose: Pose = {
      ...own,
      x: lerp(this.X(s.x), ax, d),
      y: lerp(this.Y(s.y), ay, d),
      scale: lerp(k * size, small, d),
      roll: lerp(own.roll, 0.12, d),
      yaw: lerp(own.yaw, 0.12, d),
      lamp,
      sun: disc,
    };
    const r = this.rival;
    if (r) {
      const i = this.ghostM / EVERY,
        a = r.path[Math.floor(i)] ?? WIDE / 2,
        b = r.path[Math.min(r.path.length - 1, Math.floor(i) + 1)] ?? a,
        gx = lerp(a, b, i % 1);
      const flying = this.phase !== 'ground' && this.ghostM < r.m;
      if (d < 1 && flying)
        this.kite.draw(
          R,
          {
            ...own,
            x: this.X(gx),
            y: this.Y(START + this.ghostM * METRE),
            scale: k * 0.74,
            roll: clamp((a - b) * 0.012, -0.4, 0.4),
            yaw: 0.1,
            pitch: 0.12,
            flutter: 0.2,
            lamp: 0,
            alpha: 0.85 * (1 - d),
            ghost: 1,
            sun: disc,
          },
          look,
        );
      if (d > 0) {
        const c = calmed(
            r.path.map((x, j) => ({ x, m: Math.min(j * EVERY, r.m) })),
            Math.max(r.m, 220),
          ),
          [px, py] = this.at(c[c.length - 1].x, r.m);
        this.kite.draw(
          R,
          { ...pose, x: px, y: py, scale: unit * 0.36, roll: -0.12, yaw: 0, pitch: 0.1, flutter: 0.1, lamp: 0, alpha: d, ghost: 1 },
          look,
        );
      }
    }
    if (lamp > 0) {
      const q = pose.scale;
      ink.glow(pose.x, pose.y + 12 * q, 150 * q, labToRgb(look.accent), 0.3 * lamp);
      ink.glow(pose.x, pose.y + 8 * q, 74 * q, labToRgb(look.dusk), 0.26 * lamp);
    }
    // The tail first, so that the kite covers where it is tied.
    const tk = pose.scale,
      one = tk / size,
      cx = (x: number) => pose.x + (x - s.x) * one,
      cy = (y: number) => pose.y - y * one;
    ink.line(
      this.chain.map((c, i) => ({ x: cx(c.x), y: cy(c.y), w: 0.62 * tk, a: 1 - 0.4 * (i / NODES) })),
      labToRgb(light(look.sky(f.m)[1]) > 0.5 && d < 0.5 ? look.ink : look.paper),
      0.9,
    );
    const many = Math.min(13, 4 + f.bows),
      every = (NODES - 4) / Math.max(many, 6),
      col = [look.paper, look.accent].map(labToRgb),
      back = [mix(look.paper, look.land[1], 0.3), look.deep].map(labToRgb);
    for (let i = 0; i < many; i++) {
      const at = Math.min(NODES - 2, 3 + i * every),
        j = Math.floor(at),
        u = at - j,
        a = this.chain[j],
        b = this.chain[j + 1];
      const x = cx(lerp(a.x, b.x, u)),
        y = cy(lerp(a.y, b.y, u)),
        an = Math.atan2(cy(b.y) - cy(a.y), cx(b.x) - cx(a.x)) - Math.PI / 2;
      if (lamp > 0.05) ink.glow(x, y, 15 * tk, col[1], 0.4 * lamp);
      this.bowShape(x, y, an, Math.sin(this.t * 3.1 - i * 0.8) * 1.05, tk * (1.06 - i * 0.018), col[i % 2], back[i % 2], 1);
    }
    ink.flush(R);
    this.kite.draw(R, pose, look);
    // A bow on its way to the end of the tail.
    const end = this.chain[NODES - 2];
    for (const c of this.caught) {
      const u = smooth(c.t, 0, 1),
        x = lerp(this.X(c.x), cx(end.x), u),
        y = lerp(this.Y(c.y), cy(end.y), u);
      this.bowShape(x, y, u * 7, 0, k * lerp(1.5, 0.8, u), labToRgb(look.accent), col[0], 1 - d);
    }
  }
}
