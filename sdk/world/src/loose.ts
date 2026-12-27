import type { Game } from './game.ts';
import type { Item } from './item.ts';
import { LOOSE, STEP, type Going, type Three } from './physics/index.ts';

/**
 * What falls and rolls, with friends. Every phone works all of it out by itself, so a ball answers at once to whoever kicks it.
 * It belongs to the phone that touched it last, and that one says how it goes; the others bring theirs to the same place
 * little by little. At rest, where it is stays in the room, for whoever comes later.
 */

type Said = number[];
/** Where the middle of it is, and not its foot: that goes round and round when it rolls. */
const say = (t: number, g: Going, c: Three): Said => [
  Math.round(t * 1000),
  ...[c.x, c.y, c.z].map((v) => Math.round(v * 200)),
  ...[g.q.x, g.q.y, g.q.z, g.q.w].map((v) => Math.round(v * 1000)),
  ...[g.v.x, g.v.y, g.v.z, g.w.x, g.w.y, g.w.z].map((v) => Math.round(v * 50)),
];
export function heard(v: unknown): (Going & { t: number }) | null {
  if (!Array.isArray(v) || v.length !== 14 || !v.every((n) => typeof n === 'number' && isFinite(n) && Math.abs(n) < 1e13)) return null;
  const n = v as number[];
  const long = Math.hypot(n[4], n[5], n[6], n[7]) || 1;
  if (Math.abs(n[1]) > 1e6 || Math.abs(n[2]) > 1e6 || Math.abs(n[3]) > 1e6) return null;
  const slow = (x: number) => Math.min(60, Math.max(-60, x / 50));
  return {
    t: n[0] / 1000,
    x: n[1] / 200,
    y: n[2] / 200,
    z: n[3] / 200,
    q: { x: n[4] / long, y: n[5] / long, z: n[6] / long, w: n[7] / long },
    v: { x: slow(n[8]), y: slow(n[9]), z: slow(n[10]) },
    w: { x: slow(n[11]), y: slow(n[12]), z: slow(n[13]) },
    rests: false,
  };
}

/** Nobody takes something that somebody else moved this little ago, only because it touched theirs. */
const THEIRS = 0.6;
const MOST = 40;

export class Loose {
  readonly all = new Set<Item>();
  /** Those that this phone tells of, and since when they rest. */
  private readonly mine = new Map<Item, number>();
  private readonly told = new Map<Item, Going & { t: number }>();
  constructor(private readonly game: Game) {}

  /** It is this phone's from now on. */
  claim(item: Item) {
    const { game } = this;
    if (item.kind !== 'loose' || item.held) return;
    if (item.owner !== game.shared.me) {
      item.owner = game.shared.me;
      this.told.delete(item);
    }
    item.since = game.time;
    if (!this.mine.has(item)) this.mine.set(item, -1);
  }
  /** Somebody else's phone says how these go. */
  hear(who: string, v: unknown) {
    if (typeof v !== 'object' || v === null) return;
    const { game } = this;
    for (const [id, raw] of Object.entries(v).slice(0, MOST)) {
      const item = game.byId(id);
      const how = heard(raw);
      if (!item || item.kind !== 'loose' || !how || how.t > game.clockNow + 2) continue;
      // Two who touched it at the same moment: the last one has it, and between equals the same one on every phone.
      if (item.owner === game.shared.me && this.mine.has(item) && (item.since > how.t || (Math.abs(item.since - how.t) < 0.05 && game.shared.me > who))) continue;
      this.mine.delete(item);
      item.owner = who;
      item.since = how.t;
      this.told.set(item, how);
    }
  }
  /** Where it was left. */
  rest(item: Item, v: unknown) {
    const how = heard(v);
    if (!how || item.kind !== 'loose') return;
    if (this.mine.has(item) && item.since > how.t) return;
    this.told.delete(item);
    const foot = footOf(item, how);
    Object.assign(item.going, how, foot, { v: { x: 0, y: 0, z: 0 }, w: { x: 0, y: 0, z: 0 }, rests: true });
    if (Math.hypot(item.is.x - foot.x, item.is.y - foot.y, item.is.z - foot.z) < 0.01) return;
    const { physics } = this.game;
    physics.put(item.body, foot, how.q);
    physics.drive(item.body, ZERO, ZERO);
    physics.rest(item.body);
    Object.assign(item.is, { ...foot, q: how.q });
  }

  /** Before each step: water holds them up, wind takes them, and what others say pulls them there. */
  before() {
    const { game } = this;
    const { physics } = game;
    for (const item of this.all) {
      if (item.held || !item.solid) continue;
      const g = item.going;
      const said = this.told.get(item);
      const c = item.middle(g);
      if (said) {
        // Where it would be by now, on its phone.
        const age = Math.min(0.25, Math.max(0, game.time - said.t));
        const [x, y, z] = [said.x + said.v.x * age, said.y + said.v.y * age, said.z + said.v.z * age];
        const [dx, dy, dz] = [x - c.x, y - c.y, z - c.z];
        const far = Math.hypot(dx, dy, dz);
        if (game.time - said.t > 0.5 || (far < 0.004 && Math.hypot(said.v.x, said.v.y, said.v.z) < 0.05)) {
          this.told.delete(item);
        } else if (far > 2.5) physics.put(item.body, footOf(item, { x, y, z, q: said.q }), said.q);
        else {
          const pull = 9;
          const by = twist(g.q, said.q);
          physics.drive(item.body, { x: said.v.x + dx * pull, y: said.v.y + dy * pull, z: said.v.z + dz * pull }, { x: said.w.x + by.x * 7, y: said.w.y + by.y * 7, z: said.w.z + by.z * 7 });
        }
        continue;
      }
      if (g.rests) continue;
      const water = game.waterAt(c);
      if (water !== null) {
        const r = Math.max(0.12, item.model.size[1] * item.size[1] * 0.5);
        const deep = Math.min(1, Math.max(0, (water - c.y + r) / (2 * r)));
        if (deep > 0) {
          // Lighter than water, it comes up and stays with its head out; what is as heavy as a stone goes down slowly.
          const light = item.density < 700 ? 34 : 14;
          const drag = 1 - 2.2 * STEP * deep;
          physics.drive(item.body, { x: g.v.x * drag, y: (g.v.y + light * deep * STEP) * (1 - 3.4 * STEP * deep), z: g.v.z * drag }, { x: g.w.x * drag, y: g.w.y * drag, z: g.w.z * drag });
        }
      }
      const wind = game.windOn(item);
      if (wind) physics.drive(item.body, { x: g.v.x + (wind.x - g.v.x) * 3 * STEP, y: g.v.y + (wind.y > 0 ? wind.y * 5 * STEP : 0), z: g.v.z + (wind.z - g.v.z) * 3 * STEP }, g.w);
    }
  }

  /** What is awake after a step. */
  moved(item: Item, now: Going) {
    const { game } = this;
    const { going } = item;
    const hit = Math.hypot(now.v.x - going.v.x, now.v.y - going.v.y + 22 * STEP, now.v.z - going.v.z);
    Object.assign(item.was, item.is);
    Object.assign(going, now, { rests: false });
    Object.assign(item.is, { x: now.x, y: now.y, z: now.z, q: now.q });
    if (hit > 2.2 && game.time - item.heard > 0.12) {
      item.heard = game.time;
      game.bump(item, hit);
    }
    if (now.y < game.below) return game.lost(item);
    if (this.mine.has(item) || this.told.has(item)) return;
    // It began to move by itself: fell when the world began, or was knocked by something that this phone moves.
    const free = item.owner === null || game.time - item.since > THEIRS;
    if (!free) return;
    if (this.touchesMine(item) || (item.owner === null && game.shared.isHost) || item.owner === game.shared.me || (game.shared.isHost && !game.hasPerson(item.owner))) this.claim(item);
  }
  private touchesMine(item: Item) {
    const r = Math.max(...item.model.size) * Math.max(...item.size) * 0.5 + 0.1;
    for (const m of this.game.physics.near(item.is, r, 0, 0.05, LOOSE, item.body)) {
      const other = this.game.bodies.get(m.body);
      if (other && this.mine.has(other)) return true;
    }
    return false;
  }

  /** Twenty times a second: how those of this phone go, in one breath. */
  tell(): Record<string, Said> | null {
    const { game } = this;
    if (!this.mine.size) return null;
    const out: Record<string, Said> = {};
    let many = 0;
    for (const [item, rest] of this.mine) {
      if (item.gone || item.held) {
        this.mine.delete(item);
        continue;
      }
      const asleep = game.physics.read(item.body, item.going).rests;
      if (asleep) {
        if (rest < 0) {
          // It stopped: where it is is written once, and then nobody speaks of it any more.
          game.shared.set(`l.${item.id}`, say(game.time, item.going, item.middle(item.going)));
          this.mine.set(item, game.time);
        } else if (game.time - rest > 0.5) {
          this.mine.delete(item);
          continue;
        }
      } else if (rest >= 0) this.mine.set(item, -1);
      if (many++ < MOST) out[item.id] = say(game.time, item.going, item.middle(item.going));
    }
    return out;
  }
  /** It was put somewhere, and is this phone's to tell. */
  thrown(item: Item, at: Three, v: Three) {
    const { physics } = this.game;
    physics.put(item.body, at, item.is.q);
    physics.drive(item.body, v, { x: v.z * 0.8, y: 0, z: -v.x * 0.8 });
    Object.assign(item.is, { x: at.x, y: at.y, z: at.z });
    Object.assign(item.was, item.is);
    Object.assign(item.going, { x: at.x, y: at.y, z: at.z, v: { ...v }, rests: false });
    this.claim(item);
  }
  forget(item: Item) {
    this.all.delete(item);
    this.mine.delete(item);
    this.told.delete(item);
  }
  /** Those of somebody who left go on being told of by whoever decides. */
  inherit(who: string) {
    for (const item of this.all) if (item.owner === who) [item.owner, item.since] = [null, -1e9];
  }
}
const ZERO = { x: 0, y: 0, z: 0 };
/** Where its foot is, when its middle is there. */
function footOf(item: Item, c: Three & { q: Going['q'] }): Three {
  const m = item.middle({ x: 0, y: 0, z: 0, q: c.q });
  return { x: c.x - m.x, y: c.y - m.y, z: c.z - m.z };
}

/** The turn between two, as a way to turn. */
function twist(a: Going['q'], b: Going['q']): Three {
  // b times a, backwards.
  let [x, y, z, w] = [-b.w * a.x + b.x * a.w - b.y * a.z + b.z * a.y, -b.w * a.y + b.x * a.z + b.y * a.w - b.z * a.x, -b.w * a.z - b.x * a.y + b.y * a.x + b.z * a.w, b.w * a.w + b.x * a.x + b.y * a.y + b.z * a.z];
  if (w < 0) [x, y, z, w] = [-x, -y, -z, -w];
  const s = Math.hypot(x, y, z);
  if (s < 1e-5) return ZERO;
  const k = (2 * Math.atan2(s, w)) / s;
  return { x: x * k, y: y * k, z: z * k };
}
