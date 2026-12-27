// Friends on the same road. Each phone drives its own car and tells the others where it is; nobody else works anything out.
import type { Player, Room } from '@zwosocial/games';
import type { Car } from './drive';
import { MAKES, RALLY, type Make } from './shape';
import { clamp, type Course } from './way';

/** The most that fit on the road. */
export const TOGETHER = 5;
/** Ten times a second is enough: between one and the next each phone knows how fast the car goes. In ms. */
const PACE = 100;
/** From the word of the host to the start, so that everybody hears it before. */
const NOTICE = 4600;
/** How long the others wait for the last ones once somebody has arrived. */
export const PATIENCE = { bends: 60_000, whole: 180_000 };

/** A race that was called: which one, when it starts on the clock of the room, and who is in it, from the first place of the grid on. */
export type Go = { round: number; at: number; ids: string[]; course: Course['id'] };
const course = (v: unknown): Course['id'] => (v === 'whole' ? 'whole' : 'bends');
/** Somebody in a race, also after they left the room: when they arrived, or 0. */
export type Result = { id: string; name: string; color: string; isMe: boolean; ms: number; make: Make };
/** Nobody calls a race for much later. */
const SOON = 15_000;

const number = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

export class Friends {
  go: Go | null = null;
  private said = 0;
  private last = '';
  /** Who was called, and when each arrived. It stays when they go. */
  private called = new Map<string, Result>();
  private ends = new Map<string, number>();

  constructor(
    readonly room: Room,
    hear: { change(): void; go(g: Go): void; course(id: Course['id']): void; car(p: Player): void; gone(p: Player): void; over(): void },
  ) {
    const called = (value: unknown) => {
      const g = this.read(value);
      if (!g || (this.go && g.round <= this.go.round) || g.at - room.time() > SOON) return;
      this.take(g);
      if (this.racing) hear.go(g);
      hear.change();
    };
    room.on('state', (key, value) => {
      if (key === 'go') called(value);
      if (key === 'course') hear.course(course(value));
    });
    room.on('join', (p) => (hear.car(p), hear.change()));
    room.on('leave', (p) => (hear.gone(p), hear.change()));
    for (const e of ['away', 'seat', 'person', 'host'] as const) room.on(e, () => hear.change());
    room.on('player', (p, key) => {
      if (key === 'end') this.heard(p);
      if (key === 'car') hear.car(p);
      if (key === 'car' || key === 'end') hear.change();
    });
    room.on('end', () => hear.over());
    // Whoever comes in the middle of a race waits for the next one.
    const on = this.read(room.get('go'));
    if (!on) return;
    this.take(on);
    room.players.forEach((p) => this.heard(p));
    // Whoever left in the middle of it and is back did not arrive, and is not waited for.
    if (this.racing && !this.ends.has(room.me.id)) this.end(0);
  }

  private take(g: Go) {
    this.go = g;
    this.last = '';
    this.ends.clear();
    this.called.clear();
    for (const id of g.ids) {
      const p = this.who(id);
      if (p) this.called.set(id, { id, name: p.name, color: p.color, isMe: p.isMe, ms: 0, make: this.makeOf(p) });
    }
  }
  private heard(p: Player) {
    const v = p.get<unknown>('end', null);
    if (Array.isArray(v) && v[0] === this.go?.round && number(v[1]) && v[1] >= 0) this.ends.set(p.id, v[1]);
  }

  private read(v: unknown): Go | null {
    if (!Array.isArray(v) || !number(v[0]) || !number(v[1]) || !Array.isArray(v[2])) return null;
    const ids = v[2].filter((id): id is string => typeof id === 'string').slice(0, TOGETHER);
    return { round: v[0], at: v[1], ids, course: course(v[3]) };
  }

  /** Whoever may race: they sit, and are looking. */
  get ready(): Player[] {
    return this.room.players.filter((p) => !p.away).slice(0, TOGETHER);
  }
  /** This phone is in the race that was called. */
  get racing(): boolean {
    return !!this.go && this.go.ids.includes(this.room.me.id);
  }
  /** The host calls a race. */
  call() {
    if (!this.room.isHost || this.ready.length < 2) return;
    this.room.set('go', [(this.go?.round ?? 0) + 1, Math.round(this.room.time() + NOTICE), this.ready.map((p) => p.id), this.course]);
  }
  /** Where the next race is, as the host chose. */
  get course(): Course['id'] {
    return course(this.room.get<unknown>('course', null));
  }
  choose(id: Course['id']) {
    if (this.room.isHost) this.room.set('course', id);
  }
  who(id: string): Player | undefined {
    return this.room.players.find((p) => p.id === id);
  }
  makeOf(p: Player): Make {
    const id = p.get('car', RALLY.id);
    return MAKES.find((m) => m.id === id) ?? RALLY;
  }

  /** Where this car is, in a few numbers: where on the road, how it looks and goes, and when that was. */
  tell(c: Car) {
    const now = this.room.time();
    if (now - this.said < PACE - 8 || !this.go) return;
    const at = [c.s, c.off, c.yaw, c.fwd, c.steer, c.slide].map((v, i) => +v.toFixed([2, 2, 3, 1, 2, 1][i])),
      text = at.join();
    // A car that stands still has nothing to say.
    if (text === this.last) return;
    this.last = text;
    this.said = now;
    this.room.me.set('at', [...at, c.braking ? 1 : 0, Math.round(now - this.go.at), this.go.round]);
  }
  /** Moves the car of somebody else to where it must be by now: where it was said to be, and what it went since. */
  move(p: Player, c: Car, dt: number) {
    const v = this.room.smooth(p, 'at') as unknown;
    if (!Array.isArray(v) || v.length < 9 || !v.every(number) || !this.go) return;
    // From the race before this one: they have not said anything yet.
    if (v[8] !== this.go.round) return;
    const age = clamp((this.room.time() - this.go.at - v[7]) / 1000, 0, 0.6);
    c.shown(v, p.away ? 0 : age, dt);
  }

  /** `ms` is 0 for whoever did not arrive. */
  end(ms: number) {
    this.ends.set(this.room.me.id, ms);
    this.room.me.set('end', [this.go?.round ?? 0, ms]);
  }
  timeOf(id: string): number {
    return this.ends.get(id) ?? 0;
  }
  /** The first time that somebody made in this race, or 0. */
  get first(): number {
    const all = [...this.ends.values()].filter((ms) => ms > 0);
    return all.length ? Math.min(...all) : 0;
  }
  /** Everybody who is still here has arrived, or gave up. */
  get over(): boolean {
    return (this.go?.ids ?? []).every((id) => {
      const p = this.who(id);
      return !p || p.away || this.ends.has(id);
    });
  }
  /** Whoever arrived, the fastest first, and then whoever has not. */
  get results(): Result[] {
    return [...this.called.values()].map((r) => ({ ...r, ms: this.timeOf(r.id) })).sort((a, b) => (a.ms || 1e12) - (b.ms || 1e12));
  }
}
