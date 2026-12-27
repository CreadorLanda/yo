// The road, as numbers: where it is at any metre of it. Nothing here draws.
export type WayFile = {
  step: number;
  wide: number;
  sun: [number, number, number];
  points: number;
  triangles: number;
  lo: number[];
  hi: number[];
  chunks: [number, number][];
  x: number[];
  y: number[];
  z: number[];
  bank: number[];
  turn: number[];
  sky: number[];
  lit: string[];
  /** On which sides there is a fall, sample by sample: 0 none, 1 left, 2 right, 3 both. */
  fall: string;
  things: string[];
};
/** A piece of the road to race on, from one metre of it to another. */
export type Course = { id: 'bends' | 'whole'; from: number; to: number };
export type Place = { x: number; y: number; z: number; tx: number; ty: number; tz: number; bank: number; turn: number };

const mod = (a: number, b: number, t: number) => a + (b - a) * t;
export const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const lerp = mod;
export const smooth = (a: number, b: number, v: number) => {
  const t = clamp((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};
/** Goes towards `to`, the same whatever the frames are. */
export const damp = (v: number, to: number, k: number, dt: number) => to + (v - to) * Math.exp(-k * dt);

export class Way {
  readonly n: number;
  readonly long: number;
  constructor(readonly f: WayFile) {
    this.n = f.x.length;
    this.long = (this.n - 1) * f.step;
  }

  /** The bends that everybody knows from the photographs, and the mountain from the plateau to the plain. */
  get courses(): Course[] {
    return [
      { id: 'bends', from: 800, to: 4900 },
      { id: 'whole', from: 0, to: this.long - 130 },
    ];
  }

  /** At so many metres from the beginning. */
  at(s: number, out: Place = {} as Place): Place {
    const f = this.f,
      u = clamp(s / f.step, 0, this.n - 1.001),
      i = Math.floor(u),
      t = u - i,
      j = i + 1;
    // A smooth line between points two metres apart, or the camera would feel every one of them.
    const h = Math.max(i - 1, 0),
      k = Math.min(j + 1, this.n - 1);
    const c = (a: number[]) => {
      const m0 = (a[j] - a[h]) / 2,
        m1 = (a[k] - a[i]) / 2,
        t2 = t * t,
        t3 = t2 * t;
      return (2 * t3 - 3 * t2 + 1) * a[i] + (t3 - 2 * t2 + t) * m0 + (3 * t2 - 2 * t3) * a[j] + (t3 - t2) * m1;
    };
    const d = (a: number[]) => {
      const m0 = (a[j] - a[h]) / 2,
        m1 = (a[k] - a[i]) / 2,
        t2 = t * t;
      return (6 * t2 - 6 * t) * a[i] + (3 * t2 - 4 * t + 1) * m0 + (6 * t - 6 * t2) * a[j] + (3 * t2 - 2 * t) * m1;
    };
    out.x = c(f.x);
    out.y = c(f.y);
    out.z = c(f.z);
    const tx = d(f.x),
      ty = d(f.y),
      tz = d(f.z),
      l = Math.hypot(tx, ty, tz) || 1;
    out.tx = tx / l;
    out.ty = ty / l;
    out.tz = tz / l;
    out.bank = mod(f.bank[i], f.bank[j], t);
    out.turn = mod(f.turn[i], f.turn[j], t);
    return out;
  }

  /** The metre of the road nearest to a point, looked for around where it was. */
  near(x: number, z: number, from: number, reach = 14): number {
    const f = this.f,
      a = clamp(Math.floor((from - reach) / f.step), 0, this.n - 2),
      b = clamp(Math.ceil((from + reach) / f.step), 1, this.n - 1);
    let best = a,
      d = Infinity;
    for (let i = a; i <= b; i++) {
      const q = (f.x[i] - x) ** 2 + (f.z[i] - z) ** 2;
      if (q < d) {
        d = q;
        best = i;
      }
    }
    // Between the points: along the direction of the road there.
    const i = clamp(best, 1, this.n - 2),
      tx = f.x[i + 1] - f.x[i - 1],
      tz = f.z[i + 1] - f.z[i - 1],
      l = tx * tx + tz * tz || 1;
    return clamp((best + ((x - f.x[best]) * tx + (z - f.z[best]) * tz) / l * 2) * f.step, 0, this.long);
  }

  /** How sharp it gets in the metres ahead: the fastest that a car with this grip may be here to still slow down in time. */
  pace(s: number, grip: number, brakes: number, most: number): number {
    let v = most;
    for (let d = 0; d < 110; d += 5) {
      const i = clamp(Math.round((s + d) / this.f.step), 0, this.n - 1),
        k = Math.abs(this.f.turn[i]),
        c = Math.sqrt(grip / Math.max(k, 1e-4));
      v = Math.min(v, Math.sqrt(c * c + 2 * brakes * d));
    }
    return v;
  }
}
