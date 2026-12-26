import { roomCore, type RoomCore, type RoomEnd, type RoomEvent, type RoomLook, type RoomPerson } from '@/data/web-games/room';
import type { RoomSeen } from '../../src/play/driver.ts';
import { store } from '../store.ts';
import { skewOf } from './clocks.ts';
import { Net, NETS, realClock, type Clock, type NetId } from './net.ts';

/** How somebody is at the table: they play, they watch, or the network left them. */
export type Seat = 'sits' | 'watches' | 'fell';
/** What one phone sends and receives, for each second of the last ones. */
export type Rate = { out: { packets: number; letters: number }; in: { packets: number; letters: number }; said: number };
/** Something that a game said to the others. */
export type Word = { n: number; at: number; from: number; to: readonly number[] | null; fast: boolean; text: string };

/** When a phone finds out that it has no network, and when the others are told, as with the real one, in ms. */
const NOTICES = 900;
const TOLD = 4000;
/** A seat is kept this long for somebody who fell (contract, 6.4). */
const KEPT = 45_000;
const TICK = 50;
const WORDS_MOST = 300;
/** Rates are of this many seconds. */
const OVER = 4;

type Place = {
  id: number;
  who: string;
  person: RoomPerson;
  core: RoomCore;
  tell: (events: readonly RoomEvent[]) => void;
  net: NetId;
  up: boolean;
  /** Something of the app is over its game. */
  asleep: boolean;
  /** It would play, if there were a seat. */
  waits: boolean;
  /** How many times it fell: what is noticed of one fall is not of the next. */
  falls: number;
  /** It was away for too long, and does not know yet that its seat is gone. */
  lost: boolean;
  /** Who decides, as this phone sees it. For a moment two may think that they do. */
  host: string | null;
  seed: number;
  counts: Rate;
  before: Rate[];
  ends: (() => void)[];
};

const zero = (): Rate => ({ out: { packets: 0, letters: 0 }, in: { packets: 0, letters: 0 }, said: 0 });

/**
 * The room that the phones on the table are in. Each has the app's own room
 * (mobile/data/web-games/room.ts), and what is here is what lies between them:
 * the seats, which the server gives, and the wire, with its delays and falls.
 */
export class Table {
  readonly now = store<{ seated: ReadonlyMap<number, Seat>; decides: ReadonlySet<number>; turn: number }>({
    seated: new Map(),
    decides: new Set(),
    turn: 0,
  });
  readonly rates = store<{ all: ReadonlyMap<number, Rate> }>({ all: new Map() });
  readonly words = store<{ rows: readonly Word[] }>({ rows: [] });
  readonly net: Net;
  private readonly places = new Map<number, Place>();
  private readonly ears = new Set<(from: number) => void>();
  private counting: (() => void) | null = null;
  private n = 0;

  constructor(
    /** How many may sit. */
    private readonly seats: () => number,
    private readonly clock: Clock = realClock,
    /** Read each time it is used: a test starts it again from the beginning. */
    public random: () => number = Math.random,
  ) {
    this.net = new Net(clock, () => this.random());
  }

  // ---- the seats

  private free(liked?: number): number | null {
    const taken = new Set([...this.places.values()].map((p) => p.person.seat));
    if (liked !== undefined && liked < this.seats() && !taken.has(liked)) return liked;
    for (let seat = 0; seat < this.seats(); seat++) if (!taken.has(seat)) return seat;
    return null;
  }
  private seat(place: Place, seat: number | null): void {
    if (place.person.seat === seat) return;
    place.person = { ...place.person, seat };
    for (const p of this.places.values()) if (p.up) this.soon(p, 60, () => p.core.seated(place.who, seat));
    this.changed();
  }
  /** Whoever was waiting for a seat gets the one that is free. */
  private giveSeat(): void {
    const next = [...this.places.values()].find((p) => p.waits && p.up);
    const seat = next && this.free();
    if (!next || seat === null || seat === undefined) return;
    next.waits = false;
    this.seat(next, seat);
  }

  has(id: number): boolean {
    return this.places.has(id);
  }
  /** Comes to the table: to play if there is a seat, or to watch. `liked`: the seat it would have, if it is free. */
  sit(
    id: number,
    { person, net, watches, reached, liked }: { person: Omit<RoomPerson, 'seat'>; net: NetId; watches: boolean; reached: boolean; liked?: number },
    tell: Place['tell'],
  ): void {
    if (this.places.has(id)) return;
    const seat = watches ? null : this.free(liked);
    const who = `phone-${id}-${++this.n}`;
    const place: Place = {
      ...{ id, who, tell, net, up: false, asleep: false, waits: !watches && seat === null, falls: 0, lost: false, host: null, seed: 0 },
      ...{ person: { ...person, seat }, counts: zero(), before: [], ends: [] },
    } as Omit<Place, 'core'> as Place;
    place.core = roomCore({
      me: { who, person: { ...place.person } },
      now: this.clockOf(id),
      random: () => this.random(),
      tell: (events) => this.told(place, events),
      wire: {
        send: (data, how) => this.carry(place, data, how),
        again: () => {
          this.down(place);
          this.soon(place, 300, () => !place.up && !place.lost && this.connect(place));
        },
      },
    });
    this.places.set(id, place);
    this.tick(place);
    this.count();
    this.changed();
    if (reached) this.connect(place);
  }
  /** Nobody looks at the game of a phone. The room goes on without it, as with the app. */
  sleep(id: number, yes: boolean): void {
    const place = this.places.get(id);
    if (!place || place.asleep === yes) return;
    place.asleep = yes;
    this.changed();
  }
  /** Gets up, or is taken from the table. */
  leave(id: number, why: RoomEnd = 'left'): void {
    const place = this.places.get(id);
    if (!place) return;
    this.places.delete(id);
    place.ends.forEach((end) => end());
    this.net.drop(id);
    place.core.close(why);
    for (const p of this.places.values()) if (p.up) this.soon(p, 110, () => p.core.left(place.who, true));
    this.giveSeat();
    this.changed();
  }
  watch(id: number, yes: boolean): void {
    const place = this.places.get(id);
    if (!place) return;
    place.waits = false;
    if (yes) this.seat(place, null);
    else if (place.person.seat === null) {
      const seat = this.free();
      place.waits = seat === null;
      this.seat(place, seat);
    }
    this.giveSeat();
  }

  // ---- the wire

  /** A phone is reached by the network, or not any more. */
  reach(id: number, yes: boolean): void {
    const place = this.places.get(id);
    if (!place || place.up === yes) return;
    if (!yes) this.down(place);
    // It hears that its seat is gone when it can hear anything at all.
    else if (place.lost) this.leave(id, 'lost');
    else this.connect(place);
  }
  link(id: number, net: NetId): void {
    const place = this.places.get(id);
    if (!place || net === 'none') return;
    place.net = net;
    if (place.up) this.net.put(id, NETS[net]);
  }
  private connect(place: Place): void {
    place.up = true;
    this.net.put(place.id, NETS[place.net]);
    const others = [...this.places.values()].filter((p) => p !== place);
    const here = others.filter((p) => p.up);
    // The table says who has a seat, also when their network does not answer.
    for (const p of others) if (!p.up && p.person.seat !== null) place.core.awaited(p.who, { ...p.person });
    for (const other of here) {
      place.core.arrived(other.who, { ...other.person });
      // The others hear of it a moment later, from the server.
      this.soon(other, 90, () => place.up && this.places.has(place.id) && other.core.arrived(place.who, { ...place.person }));
    }
    // Those it knew, and who left meanwhile.
    for (const { who } of place.core.look().people)
      if (!here.some((p) => p.who === who)) place.core.left(who, !others.some((p) => p.who === who && !p.lost));
    place.core.open();
    this.changed();
  }
  private down(place: Place): void {
    if (!place.up) return;
    place.up = false;
    this.net.put(place.id, null);
    const fall = ++place.falls;
    const still = (run: () => void) => () => {
      if (!place.up && place.falls === fall && this.places.get(place.id) === place) run();
    };
    place.ends.push(
      this.clock.after(
        NOTICES,
        still(() => place.core.fell()),
      ),
      this.clock.after(
        TOLD,
        still(() => {
          for (const p of this.places.values()) if (p !== place && p.up) p.core.left(place.who);
        }),
      ),
      this.clock.after(
        KEPT,
        still(() => {
          place.lost = true;
          place.waits = false;
          place.person = { ...place.person, seat: null };
          for (const p of this.places.values()) if (p !== place && p.up) p.core.left(place.who, true);
          this.giveSeat();
          this.changed();
        }),
      ),
    );
    this.changed();
  }
  private carry(from: Place, data: string, { to, fast }: { to?: string[]; fast?: boolean }): void {
    if (!from.up) return;
    // The server lets whoever watches receive, and not send.
    if (from.person.seat === null) return;
    from.counts.out.packets++;
    from.counts.out.letters += data.length;
    for (const other of this.places.values()) {
      if (other === from || !other.up || (to && !to.includes(other.who))) continue;
      this.net.send(from.id, other.id, !!fast, () => {
        if (!other.up || other.asleep || this.places.get(other.id) !== other) return;
        other.counts.in.packets++;
        other.counts.in.letters += data.length;
        other.core.hear(from.who, data);
      });
    }
  }
  /** Something the server tells a phone, which takes about this long to get there. */
  private soon(place: Place, about: number, run: () => void): void {
    place.ends.push(this.clock.after(about * (0.4 + this.random()), () => this.places.get(place.id) === place && run()));
    if (place.ends.length > 64) place.ends.splice(0, 32);
  }

  /** How long a word takes from one phone to another. */
  delay = (a: number, b: number): number => this.net.between(a, b);

  // ---- the game

  private told(place: Place, events: readonly RoomEvent[]): void {
    let anew = false;
    for (const e of events) {
      if (e[0] === 'here') [place.host, place.seed, anew] = [e[1].host, e[1].seed, true];
      else if (e[0] === 'host') [place.host, anew] = [e[1], true];
    }
    place.tell(events);
    if (anew) this.changed();
  }
  /** What the game of one phone asked for (6.2). */
  do(id: number, ops: unknown): void {
    const place = this.places.get(id);
    if (!place) return;
    place.core.do(ops);
    if (Array.isArray(ops)) this.note(place, ops as unknown[]);
  }
  /** All of the room as it is now, for a page that was opened anew while its phone stayed at the table. Null while there is none. */
  here(id: number): RoomEvent | null {
    const place = this.places.get(id);
    if (!place) return null;
    const { stage, host, people, state, mine, time } = place.core.look();
    if (stage === 'coming' || stage === 'over') return null;
    const all = [place.person, ...people.filter((p) => p.here).map(({ who: _who, here: _here, ...p }) => p)];
    return [
      'here',
      { seat: place.person.seat, me: place.person.id, people: all.map((p) => ({ ...p })), host, state, mine, seed: place.seed, clock: time },
    ];
  }

  // ---- for whoever looks

  look(id: number): RoomLook | null {
    return this.places.get(id)?.core.look() ?? null;
  }
  /** Somebody is shown in another way now. The others hear of it from their phone, a moment later. */
  named(id: number, { name, avatar, look }: Pick<RoomPerson, 'name' | 'avatar' | 'look'>): void {
    const place = this.places.get(id);
    if (!place) return;
    place.person = { ...place.person, name, avatar, look };
    place.core.named(place.who, place.person);
    for (const other of this.places.values()) if (other !== place) this.soon(other, 90, () => this.places.get(id) === place && other.core.named(place.who, place.person));
  }
  personOf(id: number): RoomPerson | null {
    return this.places.get(id)?.person ?? null;
  }
  seenBy(id: number): RoomSeen | null {
    const place = this.places.get(id);
    if (!place) return null;
    const { stage, host, people, state, mine } = place.core.look();
    if (stage === 'over' || stage === 'coming') return null;
    return {
      me: place.person.id,
      host,
      people: [place.person, ...people.filter((p) => p.here)].map(({ id: who, name, seat }) => ({ id: who, name, seat })),
      state,
      mine,
    };
  }
  /** Called with the phone that said something, for the light that runs along the thread. */
  hearWords = (ear: (from: number) => void): (() => void) => {
    this.ears.add(ear);
    return () => void this.ears.delete(ear);
  };
  private note(place: Place, ops: unknown[]): void {
    const rows: Word[] = [];
    let spoke = false;
    for (const op of ops) {
      if (!Array.isArray(op) || (op[0] !== 'msg' && op[0] !== 'set')) continue;
      spoke = true;
      if (op[0] !== 'msg') continue;
      place.counts.said++;
      const { to, fast } = (op[2] ?? {}) as { to?: unknown; fast?: unknown };
      const ids = Array.isArray(to) ? [...this.places.values()].filter((p) => to.includes(p.person.id)).map((p) => p.id) : null;
      rows.push({ n: ++this.n, at: this.clock.now(), from: place.id, to: ids, fast: !!fast, text: JSON.stringify(op[1] ?? null) });
    }
    if (rows.length) this.words.set({ rows: [...this.words.get().rows, ...rows].slice(-WORDS_MOST) });
    if (spoke && place.person.seat !== null) for (const ear of this.ears) ear(place.id);
  }
  clearWords(): void {
    this.words.set({ rows: [] });
  }

  private changed(): void {
    const seated = new Map<number, Seat>();
    const decides = new Set<number>();
    for (const p of [...this.places.values()].sort((a, b) => a.id - b.id)) {
      seated.set(p.id, !p.up ? 'fell' : p.person.seat === null ? 'watches' : 'sits');
      if (p.up && !p.asleep && p.person.seat !== null && p.host === p.person.id) decides.add(p.id);
    }
    this.now.set({ seated, decides, turn: this.now.get().turn + 1 });
  }

  // ---- time

  private clockOf(id: number): () => number {
    // The time of day, off by as much as this phone's clock is, and that nobody sets while a room is on.
    const from = Date.now() - this.clock.now() + skewOf(id);
    return () => from + this.clock.now();
  }
  private tick(place: Place): void {
    let end: () => void;
    const beat = () => {
      if (!place.asleep) place.core.tick();
      end = this.clock.after(TICK, beat);
    };
    // Not all at the same moment, as phones are not.
    end = this.clock.after(this.random() * TICK, beat);
    place.ends.push(() => end());
  }
  /** Once a second, while there is somebody. */
  private count(): void {
    if (this.counting) return;
    const beat = () => {
      if (!this.places.size) {
        this.counting = null;
        this.rates.set({ all: new Map() });
        return;
      }
      const all = new Map<number, Rate>();
      for (const p of this.places.values()) {
        p.before = [...p.before, p.counts].slice(-OVER);
        p.counts = zero();
        const sum = (of: (r: Rate) => number) => p.before.reduce((n, r) => n + of(r), 0) / p.before.length;
        all.set(p.id, {
          out: { packets: sum((r) => r.out.packets), letters: sum((r) => r.out.letters) },
          in: { packets: sum((r) => r.in.packets), letters: sum((r) => r.in.letters) },
          said: sum((r) => r.said),
        });
      }
      this.rates.set({ all });
      this.counting = this.clock.after(1000, beat);
    };
    this.counting = this.clock.after(1000, beat);
  }
}
