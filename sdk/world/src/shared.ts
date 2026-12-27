import type { Player, Room } from '@zwosocial/games';

/**
 * What is the same for everybody. Alone it is kept here, and in a room by the room, and whoever uses it does not know which:
 * a world that began alone goes on when friends come.
 */
type Hear = (key: string, value: unknown, by: string | null) => void;
export type Told = { from: string; what: unknown };

const ME = 'me';

export class Shared {
  room: Room | null = null;
  private readonly alone = new Map<string, unknown>();
  private readonly own = new Map<string, unknown>();
  private readonly out: { what: unknown; to?: string }[] = [];
  /** Added to the clock of this phone: seconds. */
  private zero: number;
  private stops: (() => void)[] = [];

  /** Something changed, by anybody, this phone included. */
  heard: Hear = () => {};
  /** Somebody else changed something of their own. */
  theirs: (who: string, key: string, value: unknown) => void = () => {};
  told: (from: string, what: unknown) => void = () => {};
  /** Who is there may have changed. */
  people: () => void = () => {};
  ended: () => void = () => {};

  constructor(private readonly clock: () => number) {
    this.zero = -clock();
  }

  /** Seconds. */
  time(): number {
    return this.room ? this.room.time() / 1000 : this.clock() + this.zero;
  }
  get me() {
    return this.room?.me.id ?? ME;
  }
  /** One phone decides what nobody does. Whoever is alone decides everything. */
  get isHost() {
    return this.room ? this.room.isHost : true;
  }
  get watching() {
    return this.room?.me.watching ?? false;
  }
  get players(): readonly Player[] {
    return this.room?.players ?? [];
  }

  get<T>(key: string): T | undefined {
    return (this.room ? this.room.get<T>(key) : (this.alone.get(key) as T | undefined)) ?? undefined;
  }
  set(key: string, value: unknown) {
    if (this.room) return this.room.set(key, value);
    const was = this.alone.get(key);
    if (value === undefined || value === null) this.alone.delete(key);
    else this.alone.set(key, value);
    if (was !== value || typeof value === 'object') queueMicrotask(() => this.room || this.heard(key, this.alone.get(key), ME));
  }
  all(): Record<string, unknown> {
    return this.room ? this.room.all() : Object.fromEntries(this.alone);
  }
  /** Something of the person of this phone. */
  mine(key: string, value: unknown) {
    this.own.set(key, value);
    if (!this.watching) this.room?.me.set(key, value);
  }
  of(who: string, key: string): unknown {
    if (who === this.me) return this.own.get(key);
    return this.room?.players.find((p) => p.id === who)?.get(key);
  }

  /** To everybody else, or to one. All that is said in a step goes together. */
  tell(what: unknown, to?: string) {
    if (this.room && to !== this.me) this.out.push({ what, to });
  }
  flush() {
    if (!this.out.length || !this.room) return;
    const all = this.out.splice(0);
    const everybody = all.filter((m) => m.to === undefined).map((m) => m.what);
    if (everybody.length) this.room.send(everybody);
    for (const to of new Set(all.map((m) => m.to))) {
      const who = this.room.players.find((p) => p.id === to);
      if (to !== undefined && who) this.room.send(all.filter((m) => m.to === to).map((m) => m.what), { to: who });
    }
  }

  /** From now on it is a room. Whoever is first in it brings what they had; whoever comes later finds what is there. */
  join(room: Room) {
    const had = Object.fromEntries(this.alone);
    this.room = room;
    const there = room.all();
    const first = room.isHost && !Object.keys(there).length;
    this.alone.clear();
    if (first) for (const [key, value] of Object.entries(had)) room.set(key, value);
    if (!this.watching) for (const [key, value] of this.own) room.me.set(key, value);
    if (!first) {
      for (const key of Object.keys(had)) if (!(key in there)) this.heard(key, undefined, null);
      for (const [key, value] of Object.entries(there)) this.heard(key, value, null);
    }
    this.stops = [
      room.on('state', (key, value, by) => this.heard(key, value ?? undefined, by?.id ?? null)),
      room.on('player', (who, key, value) => who.isMe || this.theirs(who.id, key, value)),
      room.on('message', (from, what) => {
        if (Array.isArray(what)) for (const it of what.slice(0, 64)) this.told(from.id, it);
      }),
      ...(['join', 'leave', 'away', 'seat', 'host'] as const).map((event) => room.on(event, () => this.people())),
      room.on('end', () => this.part()),
    ];
    this.people();
    for (const who of room.players) if (!who.isMe) for (const key of ['p', 'm', 'b', 'd']) if (who.get(key) !== undefined) this.theirs(who.id, key, who.get(key));
  }
  /** Alone again, with things as they were. */
  private part() {
    const { room } = this;
    if (!room) return;
    for (const stop of this.stops) stop();
    const now = this.time();
    for (const [key, value] of Object.entries(room.all())) this.alone.set(key, value);
    this.room = null;
    this.zero = now - this.clock();
    this.people();
    this.ended();
  }
  leave() {
    const { room } = this;
    this.part();
    room?.leave();
  }
}
