/**
 * A bad network with a few phones on it, in a time of its own: seconds of play
 * take milliseconds, and the same seed gives the same story.
 *
 * It carries packets as LiveKit does. What is reliable from one phone to another
 * comes in order and late when something was lost on the way. What is fast comes
 * in any order or not at all. A phone that falls hears nothing until it is back.
 */
import { readPacket } from '@/data/web-games/room-packet';
import { roomCore, type RoomCore, type RoomEvent, type RoomPerson, type RoomWire } from '@/data/web-games/room';

/** mulberry32: small, fast, and the same everywhere. */
export function luck(seed: number) {
  let a = seed >>> 0;
  const next = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    next,
    between: (from: number, to: number) => from + next() * (to - from),
    whole: (from: number, to: number) => Math.floor(from + next() * (to - from + 1)),
    chance: (p: number) => next() < p,
    pick: <T>(list: readonly T[]): T => list[Math.floor(next() * list.length)],
  };
}
export type Luck = ReturnType<typeof luck>;

/** What a game believes, put together as the SDK does it: from what it is told, and from what it did itself. */
export class Game {
  joined = 0;
  host: string | null = null;
  me = '';
  seat: number | null = null;
  seed = 0;
  people = new Map<string, RoomPerson>();
  /** Those of them whose network fell. */
  away = new Set<string>();
  state: Record<string, unknown> = {};
  mine: Record<string, Record<string, unknown>> = {};
  heard: { from: string; data: unknown }[] = [];
  backs: boolean[] = [];
  slow = 0;
  end: string | null = null;
  clock = { is: 0, at: 0 };
  /** Every event, for the tests that look at the order. */
  all: RoomEvent[] = [];
  /** What it was told that makes no sense to a game: words of somebody it does not know, everybody gone at once. */
  odd: string[] = [];
  /** After how many messages it was told that some are missing, and that it is in another room. */
  breaks: number[] = [];
  moves: number[] = [];

  constructor(private now: () => number) {}

  hear = (events: readonly RoomEvent[]) => {
    for (const e of JSON.parse(JSON.stringify(events)) as RoomEvent[]) {
      this.all.push(e);
      if ((e[0] === 'msg' || e[0] === 'mine') && !this.people.has(e[1])) this.odd.push(`${e[0]} of ${e[1]}, whom it does not know`);
      if (e[0] === 'in' && this.people.has(e[1].id) && !this.away.has(e[1].id)) this.odd.push(`${e[1].id} came, and was there`);
      if (e[0] === 'out' && !this.people.has(e[1])) this.odd.push(`${e[1]} went, and was not there`);
      if (e[0] === 'host' && e[1] !== null && !this.people.has(e[1])) this.odd.push(`${e[1]} is the host, and is not there`);
      switch (e[0]) {
        case 'here': {
          const h = e[1];
          this.joined++;
          if (this.seed !== h.seed) this.moves.push(this.heard.length);
          this.me = h.me;
          this.seat = h.seat;
          this.host = h.host;
          this.seed = h.seed;
          this.people = new Map(h.people.map((p) => [p.id, p]));
          this.away.clear();
          this.state = { ...h.state };
          this.mine = Object.fromEntries(Object.entries(h.mine).map(([id, m]) => [id, { ...m }]));
          this.clock = { is: h.clock, at: this.now() };
          this.breaks.push(this.heard.length);
          break;
        }
        case 'in':
          this.people.set(e[1].id, e[1]);
          this.away.delete(e[1].id);
          break;
        case 'out':
          if (e[2]) this.away.add(e[1]);
          else {
            this.people.delete(e[1]);
            this.away.delete(e[1]);
            delete this.mine[e[1]];
          }
          break;
        case 'seat': {
          if (e[1] === this.me) this.seat = e[2];
          const p = this.people.get(e[1]);
          if (p) p.seat = e[2];
          break;
        }
        case 'host':
          this.host = e[1];
          break;
        case 'msg':
          this.heard.push({ from: e[1], data: e[2] });
          break;
        case 'set':
          if (e.length < 3) delete this.state[e[1]];
          else this.state[e[1]] = e[2];
          break;
        case 'mine':
          this.mine[e[1]] ??= {};
          if (e.length < 4) delete this.mine[e[1]][e[2]];
          else this.mine[e[1]][e[2]] = e[3];
          break;
        case 'clock':
          this.clock = { is: e[1], at: this.now() };
          break;
        case 'back':
          this.backs.push(e[1].missed);
          if (e[1].missed) this.breaks.push(this.heard.length);
          break;
        case 'slow':
          this.slow++;
          break;
        case 'end':
          this.end = e[1];
          break;
      }
    }
  };
  did(op: readonly unknown[]) {
    if (op[0] === 'set') {
      if (op.length < 3) delete this.state[op[1] as string];
      else this.state[op[1] as string] = op[2];
    }
    if (op[0] === 'mine') {
      const mine = (this.mine[this.me] ??= {});
      if (op.length < 3) delete mine[op[1] as string];
      else mine[op[1] as string] = op[2];
    }
  }
  time = () => this.clock.is + this.now() - this.clock.at;
}

export type Phone = {
  who: string;
  person: RoomPerson;
  core: RoomCore;
  game: Game;
  /** The wire of this phone carries. */
  up: boolean;
  /** It was never on, or left for good. */
  off: boolean;
  /** Its app is in the background: it neither ticks nor hears, and does not know that it does not. */
  asleep: boolean;
  skew: number;
  sent: { packets: number; letters: number; fast: number };
  /** Whom its wire said is there. */
  sees: Set<string>;
  /** How many times it fell: what is noticed of one fall is not of the next. */
  falls: number;
  did(...ops: unknown[][]): void;
};

export type Net = { delay: number; jitter: number; loss: number };

type Job = { at: number; n: number; run: () => void };

export class World {
  t = 1_000_000;
  phones: Phone[] = [];
  net: Net = { delay: 60, jitter: 30, loss: 0.02 };
  /** Pairs that hear nothing from each other, though each believes that all is well. */
  private cut = new Set<string>();
  private jobs: Job[] = [];
  private n = 0;
  private busy = new Map<string, number>();
  /** Reliable packets that wait for a phone to be back, when its connection goes on where it was. */
  private kept = new Map<string, { from: string; data: string }[]>();
  /** The one whose program means harm, if there is one, and who has only watched since. */
  stranger?: Phone;
  watched = new Set<Phone>();
  /** Called for each packet as it leaves. */
  onPacket: (from: Phone, data: string, how: { to?: string[]; fast?: boolean }) => void = () => {};

  constructor(readonly luck: Luck) {}

  at(ms: number, run: () => void) {
    const job = { at: this.t + ms, n: this.n++, run };
    const h = this.jobs;
    let i = h.push(job) - 1;
    while (i > 0) {
      const up = (i - 1) >> 1;
      if (before(h[up], job)) break;
      h[i] = h[up];
      i = up;
    }
    h[i] = job;
  }
  private take(): Job | undefined {
    const h = this.jobs;
    const top = h[0];
    const last = h.pop();
    if (!top || !last || top === last) return top;
    let i = 0;
    for (;;) {
      let c = 2 * i + 1;
      if (c >= h.length) break;
      if (c + 1 < h.length && before(h[c + 1], h[c])) c++;
      if (before(last, h[c])) break;
      h[i] = h[c];
      i = c;
    }
    h[i] = last;
    return top;
  }
  run(ms: number) {
    const end = this.t + ms;
    while (this.jobs.length && this.jobs[0].at <= end) {
      const job = this.take()!;
      this.t = Math.max(this.t, job.at);
      job.run();
    }
    this.t = end;
  }

  phone(name: string, seat: number | null, skew = this.luck.between(-5000, 5000)): Phone {
    const who = `user-${name}`;
    const person = { id: `id-${name}`, name, seat };
    const phone = { who, person, up: false, off: true, asleep: false, skew, sent: { packets: 0, letters: 0, fast: 0 }, sees: new Set(), falls: 0 } as unknown as Phone;
    this.phones.push(phone);
    this.fresh(phone);
    phone.did = (...ops) => {
      if (phone.game.joined) for (const op of ops) phone.game.did(op);
      phone.core.do(JSON.parse(JSON.stringify(ops)));
    };
    const beat = () => {
      if (!phone.off && !phone.asleep) phone.core.tick();
      this.at(50 + this.luck.between(-3, 3), beat);
    };
    this.at(this.luck.between(0, 50), beat);
    return phone;
  }
  /** A game that is opened, or opened anew: it remembers nothing. */
  fresh(phone: Phone) {
    const now = () => this.t + phone.skew;
    const game = new Game(now);
    phone.game = game;
    const wire: RoomWire = {
      send: (data, how) => this.carry(phone, data, how),
      again: () => {
        this.drop(phone, 0);
        this.at(300, () => !phone.off && !phone.up && this.connect(phone));
      },
    };
    phone.core = roomCore({ me: { who: phone.who, person: { ...phone.person } }, wire, tell: game.hear, now, random: this.luck.next });
  }

  private carry(from: Phone, data: string, how: { to?: string[]; fast?: boolean }) {
    if (!from.up) return;
    // Whatever others made it believe, what a phone says has to be understood.
    if (!readPacket(data)) throw new Error(`${from.person.name} said what nobody can read: ${data.slice(0, 2000)}`);
    from.sent.packets++;
    from.sent.letters += data.length;
    if (how.fast) from.sent.fast++;
    this.onPacket(from, data, how);
    for (const to of this.phones) {
      if (to === from || to.off || (how.to && !how.to.includes(to.who))) continue;
      this.deliver(from, to, data, !!how.fast);
    }
  }
  /** Anybody may put anything on the wire. */
  deliver(from: Phone, to: Phone, data: string, fast: boolean) {
    const { delay, jitter, loss } = this.net;
    const { next, chance } = this.luck;
    const pair = `${from.who}>${to.who}`;
    if (fast) {
      if (chance(loss) || this.cut.has(pair)) return;
      this.at(delay + next() * jitter, () => to.up && !to.asleep && to.core.hear(from.who, data));
      return;
    }
    const wait = this.kept.get(to.who);
    if (!to.up) {
      wait?.push({ from: from.who, data });
      return;
    }
    if (this.cut.has(pair)) return;
    // Lost on the way, it is sent again, and whatever comes after it waits.
    const late = chance(loss) ? delay * 2 + 200 * next() : 0;
    const at = Math.max(this.busy.get(pair) ?? 0, this.t + delay + next() * jitter + late);
    this.busy.set(pair, at);
    this.at(at - this.t, () => {
      if (to.up && !to.asleep) to.core.hear(from.who, data);
      else if (!to.up) this.kept.get(to.who)?.push({ from: from.who, data });
    });
  }

  /** The wire of a phone says that somebody came, or that they are gone. */
  private came(at: Phone, who: Phone) {
    at.sees.add(who.who);
    at.core.arrived(who.who, { ...who.person });
  }
  private went(at: Phone, who: Phone, forGood = who.off) {
    at.sees.delete(who.who);
    at.core.left(who.who, forGood);
  }

  /** On the wire, for the first time or again. The others hear of it a moment later. */
  connect(phone: Phone) {
    phone.up = true;
    phone.off = false;
    phone.sees.clear();
    for (const other of this.phones) {
      if (other === phone) continue;
      if (!other.up) {
        if (!other.off && other.person.seat !== null) phone.core.awaited(other.who, { ...other.person });
        continue;
      }
      this.came(phone, other);
      this.at(this.luck.between(5, 120), () => {
        if (phone.up && other.up) this.came(other, phone);
      });
    }
    // Those it knew and who left meanwhile.
    for (const { who } of phone.core.look().people) if (!this.phones.some((p) => p.who === who && p.up)) phone.core.left(who, this.phones.some((p) => p.who === who && p.off));
    phone.core.open();
  }
  /** Falls. It notices after a while, and so do the others. */
  drop(phone: Phone, notices = this.luck.between(200, 2500)) {
    if (!phone.up) return;
    phone.up = false;
    const fall = ++phone.falls;
    this.at(notices, () => phone.falls === fall && !phone.up && !phone.off && phone.core.fell());
    this.at(this.luck.between(500, 15_000), () => {
      if (phone.falls === fall && !phone.up) for (const other of this.phones) if (other !== phone && other.up) this.went(other, phone);
    });
  }
  /** Falls and is back `ms` later. `smooth`: the connection goes on, and what waited for it is delivered. */
  fall(phone: Phone, ms: number, smooth = false) {
    if (!phone.up) return;
    if (smooth) this.kept.set(phone.who, []);
    this.drop(phone, smooth ? Infinity : undefined);
    const fall = phone.falls;
    this.at(ms, () => {
      if (phone.off || phone.up || phone.falls !== fall) return;
      const wait = this.kept.get(phone.who);
      this.kept.delete(phone.who);
      if (!smooth) {
        this.connect(phone);
        return;
      }
      phone.up = true;
      // It is told now of those who came and went meanwhile.
      for (const other of this.phones) {
        if (other === phone) continue;
        if (other.up && !phone.sees.has(other.who)) this.came(phone, other);
        if (other.off || (!other.up && phone.sees.has(other.who))) this.went(phone, other);
      }
      for (const { from, data } of wait ?? []) phone.core.hear(from, data);
      for (const other of this.phones) if (other !== phone && other.up) this.came(other, phone);
    });
  }
  /** Fell for so long that nobody waits any more: whoever is there is told that they are gone. */
  giveUp(phone: Phone) {
    if (phone.up || phone.off) return;
    phone.off = true;
    for (const other of this.phones) if (other !== phone && other.up) this.at(this.luck.between(20, 200), () => other.up && !phone.up && this.went(other, phone, true));
  }
  /** Gets up from the table. The server says so to the others, also when the network of this phone was down. */
  leave(phone: Phone) {
    phone.up = false;
    phone.off = true;
    phone.core.close('left');
    this.at(this.luck.between(20, 200), () => this.phones.forEach((other) => other !== phone && other.up && !phone.up && this.went(other, phone, true)));
  }
  seat(phone: Phone, seat: number | null) {
    phone.person.seat = seat;
    for (const p of this.phones) if (!p.off) this.at(this.luck.between(5, 250), () => p.core.seated(phone.who, phone.person.seat));
  }
  part(a: Phone, b: Phone, yes: boolean) {
    for (const pair of [`${a.who}>${b.who}`, `${b.who}>${a.who}`])
      if (yes) this.cut.add(pair);
      else this.cut.delete(pair);
  }
  get here() {
    return this.phones.filter((p) => p.up && !p.off);
  }
}
const before = (a: Job, b: Job) => a.at < b.at || (a.at === b.at && a.n < b.n);

/** Phones on a good network, already playing together. */
export function table(names: string[], { watchers = 0, ...net }: { watchers?: number } & Partial<Net> = {}) {
  const world = new World(luck(7));
  Object.assign(world.net, { delay: 40, jitter: 10, loss: 0 }, net);
  const phones = names.map((name, i) => world.phone(name, i < names.length - watchers ? i : null));
  for (const p of phones) {
    world.connect(p);
    world.run(300);
  }
  world.run(2000);
  return { world, phones };
}
export const events = (p: Phone, kind: string) => p.game.all.filter((e) => e[0] === kind);
export const said = (p: Phone) => p.game.heard.map((m) => m.data);
