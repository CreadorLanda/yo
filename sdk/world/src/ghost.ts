import type { Game } from './game.ts';
import { Somebody } from './somebody.ts';
import { between, DOINGS, type Moment } from './track.ts';

/**
 * A run that is kept, and seen again beside whoever plays. It is a text of a few kilobytes, so that it fits in what a game may
 * keep: nine numbers for each fifth of a second, and the curve between two of them is worked out.
 */
const EVERY = 0.2;
/** Nobody keeps more than this many seconds. */
const LONG = 420;
const FIELDS = 9;
const pack = (m: Moment, from: number) => [(m.t - from) * 100, m.x * 100, m.y * 100, m.z * 100, m.turn, m.vx * 50, m.vy * 50, m.vz * 50, DOINGS.indexOf(m.doing)];

export class Recorder {
  private readonly all: number[] = [];
  private readonly from: number;
  private next = 0;
  private stopped = false;
  constructor(private readonly game: Game) {
    this.from = game.time;
  }
  step() {
    const { time, me } = this.game;
    const w = me.walker;
    if (this.stopped || !w || time - this.from < this.next || time - this.from > LONG) return;
    this.next = time - this.from + EVERY - 1e-6;
    const { x, y, z } = w.at;
    this.all.push(...pack({ t: time, x, y, z, turn: ((w.turn % 360) + 360) % 360, vx: w.v.x + w.carried.x, vy: w.ground ? w.carried.y : w.v.y, vz: w.v.z + w.carried.z, doing: me.state, on: -1, put: 0, floor: 0 }, this.from));
  }
  /** What was kept of it. Nothing more is written down after this. */
  stop(): string {
    this.stopped = true;
    const bytes = new Uint8Array(this.all.length * 2);
    const view = new DataView(bytes.buffer);
    this.all.forEach((v, i) => view.setInt16(i * 2, Math.max(-32768, Math.min(32767, Math.round(i % FIELDS ? v : v - 32768))), true));
    let text = '';
    for (const b of bytes) text += String.fromCharCode(b);
    return btoa(text);
  }
}

/** Everything that a text says of a run. It may be anybody's, so what cannot be is nothing. */
export function readRun(text: unknown): Moment[] {
  if (typeof text !== 'string' || text.length > 160_000) return [];
  let raw: string;
  try {
    raw = atob(text);
  } catch {
    return [];
  }
  const view = new DataView(Uint8Array.from(raw, (l) => l.charCodeAt(0)).buffer);
  const out: Moment[] = [];
  for (let i = 0; (i + FIELDS) * 2 <= raw.length; i += FIELDS) {
    const n = (k: number) => view.getInt16((i + k) * 2, true);
    const t = (n(0) + 32768) / 100;
    if (out.length && t <= out[out.length - 1].t) return [];
    out.push({ t, x: n(1) / 100, y: n(2) / 100, z: n(3) / 100, turn: n(4), vx: n(5) / 50, vy: n(6) / 50, vz: n(7) / 50, doing: DOINGS[n(8)] ?? 'stand', on: -1, put: 0, floor: 0 });
  }
  return out;
}

/** Whoever ran it, seen through. They are in nobody's way, and nobody else sees them. */
export class Ghost extends Somebody {
  private i = 0;
  over = false;
  constructor(
    game: Game,
    n: number,
    private readonly run: readonly Moment[],
    private readonly from: number,
  ) {
    super(game, `ghost${n}`, '', '#FFFFFF', true);
    this.look_ = game.me.look_;
    this.seen.gone = 0.62;
  }
  override see(now: number) {
    const { run } = this;
    const t = now - this.from;
    while (this.i + 2 < run.length && run[this.i + 1].t <= t) this.i++;
    const [a, b] = [run[this.i], run[this.i + 1]];
    if (!a || !b) return;
    this.over = t > run[run.length - 1].t;
    // Two that are far apart are not joined by a flight: somebody was put somewhere else there.
    const far = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z) > 14;
    const m = t <= a.t ? a : t >= b.t ? b : far ? a : between(a, b, t);
    Object.assign(this.seen, m, { floor: Math.max(0, m.y - this.game.floorUnder(m)) });
  }
}
