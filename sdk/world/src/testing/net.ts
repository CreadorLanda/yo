import type { Room } from '@zwosocial/games';
import { join, type Op } from '../../../games/src/ops.ts';
import { roomOf } from '../../../games/src/room.ts';

/**
 * A table where phones play, with no server and no time of its own. It does what the app does (sections 6.2 to 6.4 of
 * the contract of rooms): packets twenty times a second, the last one written wins, whoever sits first decides, and a phone
 * that falls gets what it missed. On the other side is the very room of `@zwosocial/games`.
 */
export type Network = {
  /** How long news takes, in ms, and how uneven that is. */
  delay?: number;
  jitter?: number;
  /** How many of a hundred packets have to be sent again. */
  loss?: number;
};
type Written = { value: unknown; n: number; by: string };
type Mail = { at: number; to: Seat; events: unknown[][]; stamp: number };
const PACE = 50;
/** What is lost is asked for again, and everything after it waits. */
const AGAIN = 260;

/** @internal */
export class Seat {
  room: Room | null = null;
  hear: (events: unknown[][]) => void = () => {};
  network: Network = {};
  readonly state = new Map<string, Written>();
  readonly mine = new Map<string, unknown>();
  box: Op[] = [];
  sent = -1e9;
  /** Until when its network is down. */
  down = 0;
  gone = false;
  /** What cannot reach it now. */
  readonly missed: { from: Seat; ops: [Op, number][] }[] = [];
  /** News from each phone comes in its order. */
  readonly after = new Map<Seat, number>();
  constructor(
    readonly id: string,
    readonly name: string,
    readonly seat: number | null,
  ) {}
}

/** @internal */
export class Table {
  readonly seats: Seat[] = [];
  private mail: Mail[] = [];
  private written = 0;
  /** `now`: ms. `luck`: from 0 to 1. */
  constructor(
    private readonly now: () => number,
    private readonly luck: () => number,
    private readonly seed = 7,
  ) {}
  private time() {
    return this.now();
  }
  private get host(): string | null {
    const all = this.seats.filter((s) => !s.gone && s.seat !== null && this.up(s)).sort((a, b) => a.seat! - b.seat!);
    return all[0]?.id ?? null;
  }
  private up(s: Seat) {
    return s.down <= this.now();
  }
  private someone(s: Seat) {
    return { id: s.id, name: s.name, seat: s.seat };
  }

  /** Somebody sits down, or only watches. */
  enter(name: string, watch = false): Seat {
    const taken = new Set(this.seats.filter((s) => !s.gone).map((s) => s.seat));
    let seat = 0;
    while (taken.has(seat)) seat++;
    const it = new Seat(watch ? `watcher${this.seats.length}` : `p${this.seats.length + 1}`, name, watch ? null : seat);
    const first = this.seats.find((s) => !s.gone && this.up(s));
    this.seats.push(it);
    if (first) for (const [key, w] of first.state) it.state.set(key, w);
    const mine = Object.fromEntries(this.seats.filter((s) => !s.gone && s !== it).map((s) => [s.id, Object.fromEntries(s.mine)]));
    const here = {
      me: it.id,
      people: this.seats.filter((s) => !s.gone).map((s) => this.someone(s)),
      host: this.host,
      state: Object.fromEntries([...it.state].filter(([, w]) => w.value !== undefined).map(([key, w]) => [key, w.value])),
      mine,
      seed: this.seed,
      clock: this.time(),
    };
    const table = roomOf(copy(here), (ops) => this.do(it, copy(ops)), () => this.leave(it));
    it.room = table.room;
    it.hear = (events) => table.hear(copy(this.settle(it, events)));
    this.others(it).forEach((s) => this.post(s, [['in', this.someone(it)]], it));
    return it;
  }
  private others(it: Seat) {
    return this.seats.filter((s) => s !== it && !s.gone);
  }
  leave(it: Seat) {
    if (it.gone) return;
    const was = this.host;
    it.gone = true;
    this.others(it).forEach((s) => this.post(s, [['out', it.id], ...(this.host === was ? [] : [['host', this.host]])], it));
  }
  /** Its network falls, for so many seconds. */
  falls(it: Seat, seconds: number) {
    const was = this.host;
    it.down = this.now() + seconds * 1000;
    this.others(it).forEach((s) => this.post(s, [['out', it.id, true], ...(this.host === was ? [] : [['host', this.host]])], it));
    // Whoever fell knows of nobody who decides, but alone: there is nobody else then.
    if (it.seat !== null && this.others(it).some((s) => s.seat !== null)) it.hear([['host', null]]);
  }

  private do(it: Seat, ops: Op[]) {
    for (const op of ops) {
      if (op[0] === 'set') {
        const [key, value] = [op[1] as string, op[2]];
        this.written = Math.max(this.time(), this.written + 0.001);
        it.state.set(key, { value, n: this.written, by: it.id });
      } else if (op[0] === 'mine') it.mine.set(op[1] as string, op[2]);
      join(it.box, op);
    }
  }
  private post(to: Seat, events: unknown[][], from: Seat, stamp = 0) {
    const { delay = 0, jitter = 0, loss = 0 } = { ...from.network, ...to.network };
    const late = Math.max(from.network.delay ?? 0, delay) + this.luck() * Math.max(from.network.jitter ?? 0, jitter) + (this.luck() * 100 < loss ? AGAIN : 0);
    // In a line: what comes after waits for what was before it.
    const at = Math.max(this.now() + late, to.after.get(from) ?? 0);
    to.after.set(from, at);
    this.mail.push({ at, to, events, stamp });
  }

  /** Whatever is due happens. Called as time goes on. */
  tick() {
    const now = this.now();
    for (const it of this.seats) {
      if (it.gone || !it.box.length || now - it.sent < PACE - 1e-6 || !this.up(it)) continue;
      it.sent = now;
      const ops = it.box.splice(0).map((op): [Op, number] => [op, op[0] === 'set' ? (it.state.get(op[1] as string)?.n ?? 0) : 0]);
      for (const to of this.others(it)) {
        if (this.up(to)) this.carry(it, to, ops);
        else to.missed.push({ from: it, ops });
      }
    }
    // Somebody is back: they get what they missed, and the others see them again.
    for (const it of this.seats)
      if (it.down && this.up(it) && !it.gone) {
        it.down = 0;
        for (const m of it.missed.splice(0)) this.carry(m.from, it, m.ops);
        this.post(it, [['back', { missed: false }], ['host', this.host]], it);
        this.others(it).forEach((s) => this.post(s, [['in', this.someone(it)], ['host', this.host]], it));
      }
    this.mail.sort((a, b) => a.at - b.at);
    while (this.mail.length && this.mail[0].at <= now) {
      const { to, events } = this.mail.shift()!;
      if (!to.gone) to.hear(events);
    }
  }
  private carry(from: Seat, to: Seat, ops: [Op, number][]) {
    const events: unknown[][] = [];
    for (const [op, n] of ops) {
      if (op[0] === 'msg') {
        const only = (op[2] as { to?: string[] } | undefined)?.to;
        if (!only || only.includes(to.id)) events.push(['msg', from.id, op[1]]);
      } else if (op[0] === 'mine') events.push(op.length > 2 && op[2] !== undefined ? ['mine', from.id, op[1], op[2]] : ['mine', from.id, op[1]]);
      else events.push(['~set', op[1], op[2], n, from.id]);
    }
    this.post(to, events, from);
  }
  /** The last one written wins, on every phone. */
  private settle(to: Seat, events: unknown[][]): unknown[][] {
    const out: unknown[][] = [];
    for (const e of events) {
      if (e[0] !== '~set') {
        out.push(e);
        continue;
      }
      const [, key, value, n, by] = e as [string, string, unknown, number, string];
      const was = to.state.get(key);
      if (was && (was.n > n || (was.n === n && was.by > by))) continue;
      to.state.set(key, { value, n, by });
      out.push(value === undefined ? ['set', key, undefined, by] : ['set', key, value, by]);
    }
    return out;
  }
}
const copy = <T>(v: T): T => (v === undefined ? v : (JSON.parse(JSON.stringify(v)) as T));
