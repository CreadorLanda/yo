import type { Person, Rounds, RoundsHow } from './api.ts';
import { countOf, type Game } from './game.ts';
import type { Somebody } from './somebody.ts';

/**
 * Rounds: people gather, there is a count, they play, somebody wins, and it begins again. One phone says when each part
 * begins, and all of it is in the room, so that whoever comes in the middle is in the middle, and if that phone leaves
 * another one goes on from there.
 */
/** `p`: who is in it, while it is played, and who won, when it is over. */
type State = { s: 'waiting' | 'counting' | 'playing' | 'over'; n: number; at: number; end: number; p?: string[] };
const STATES = new Set(['waiting', 'counting', 'playing', 'over']);

export class WorldRounds implements Rounds {
  private now: State = { s: 'waiting', n: 0, at: 0, end: 0 };
  private readonly starts = new Set<() => void>();
  private readonly ends = new Set<(places: Person[]) => void>();
  private readonly key: string;
  private said = 0;
  private showing = '';
  private arrived = 0;

  constructor(
    private readonly game: Game,
    n: number,
    private readonly how: RoundsHow,
  ) {
    this.key = `r.${n}`;
    const known = game.shared.get(this.key);
    if (known) this.hear(known);
  }
  get state() {
    return this.now.s;
  }
  get number() {
    return this.now.n;
  }
  get left() {
    const { s, end } = this.now;
    return end && (s === 'playing' || s === 'counting') ? Math.max(0, end - this.game.time) : 0;
  }
  private get list(): { id: string; at: number }[] {
    const out: { id: string; at: number }[] = [];
    for (const p of this.game.everybody) {
      const v = this.game.shared.get<[number, number]>(`${this.key}.${p.id}`);
      if (Array.isArray(v) && v[0] === this.now.n && typeof v[1] === 'number') out.push({ id: p.id, at: v[1] });
    }
    return out.sort((a, b) => a.at - b.at || (a.id < b.id ? -1 : 1));
  }
  private who(ids: readonly string[]): Person[] {
    return ids.map((id) => this.game.person(id)).filter((p): p is Somebody => !!p);
  }
  get places(): readonly Person[] {
    return this.now.s === 'over' && this.now.p ? this.who(this.now.p) : this.who(this.list.map((a) => a.id));
  }
  on(event: 'start' | 'end', hear: (places: Person[]) => void) {
    const all = event === 'start' ? this.starts : this.ends;
    all.add(hear as () => void);
    return () => {
      all.delete(hear as () => void);
    };
  }
  gather() {
    for (const p of this.game.everybody) {
      if (p.isBot) continue;
      if (p.isOut) p.back();
      p.set('_again', null);
      p.again();
    }
  }
  arrive(who: Person) {
    if (this.now.s !== 'playing' || this.list.some((a) => a.id === who.id)) return;
    this.game.shared.set(`${this.key}.${who.id}`, [this.now.n, Math.round(this.game.time * 1000) / 1000]);
  }
  end(places?: readonly Person[]) {
    if (this.now.s !== 'playing') return;
    this.finish(places?.map((p) => p.id));
  }
  again() {
    this.go({ s: 'waiting', n: this.now.n, at: this.game.time, end: 0 });
  }

  // ---- by the phone that decides

  private go(next: State) {
    this.game.shared.set(this.key, next);
    this.hear(next);
  }
  private finish(places?: string[]) {
    const { by, order } = this.how;
    let all = places ?? this.list.map((a) => a.id);
    if (!places && by) {
      const way = order === 'less' ? 1 : -1;
      const rest = [...this.game.everybody].filter((p) => !p.isBot && !all.includes(p.id)).sort((a, b) => (countOf(a.get(by)) - countOf(b.get(by))) * way);
      all = [...all, ...rest.map((p) => p.id)];
    } else if (!places && !all.length) {
      // Nobody arrived. Whoever is still in it won.
      all = [...this.game.everybody].filter((p) => !p.isBot && !p.isOut && this.outs).map((p) => p.id);
    }
    this.go({ s: 'over', n: this.now.n, at: this.game.time, end: 0, p: all });
    const who = this.who(all);
    for (const hear of [...this.ends]) this.game.heardBy(() => hear(who));
  }
  /** Somebody went out in this round: then the last one who is in it wins. Whoever came later to watch was never in it. */
  private get outs() {
    return [...this.game.everybody].some((p) => p.isOut && this.now.p?.includes(p.id));
  }

  step() {
    const { game, how, now } = this;
    const { time } = game;
    this.show();
    if (!game.isHost) return;
    const people = [...game.everybody].filter((p) => !p.isBot && !p.away);
    if (now.s === 'waiting' && people.length >= (how.least ?? 1)) this.go({ s: 'counting', n: now.n + 1, at: time, end: time + (how.count ?? 3) });
    else if (now.s === 'counting') {
      if (people.length < (how.least ?? 1)) this.go({ s: 'waiting', n: now.n - 1, at: time, end: 0 });
      else if (time >= now.end) {
        this.go({ s: 'playing', n: now.n, at: time, end: how.lasts ? time + how.lasts : 0, p: people.map((p) => p.id) });
        game.renew();
        for (const p of people) if (p.isOut) p.back();
        for (const hear of [...this.starts]) game.heardBy(hear);
      }
    } else if (now.s === 'playing') {
      const done = new Set(this.list.map((a) => a.id));
      const left = people.filter((p) => !done.has(p.id) && !p.isOut);
      const outs = this.outs;
      // Alone, one goes on until the end. With others, whoever is left when all the rest is out has won.
      const over = !people.length || (done.size > 0 && !left.length) || (outs && (left.length === 0 || (left.length === 1 && (now.p?.length ?? 0) > 1 && !done.size)));
      if ((now.end && time >= now.end) || (over && time - now.at > 1)) this.finish();
    } else if (now.s === 'over' && how.rest !== null && time - now.at > (how.rest ?? 7)) this.again();
  }
  /** What everybody sees of it. */
  private show() {
    const { game, how, now } = this;
    const { face, time } = game;
    if (now.s === 'waiting' && (how.least ?? 1) > 1 && time - this.said > 2) {
      this.said = time;
      const lack = (how.least ?? 1) - game.people.length;
      if (lack > 0) face.message(game.pt ? (lack === 1 ? 'Falta uma pessoa' : `Faltam ${lack} pessoas`) : lack === 1 ? 'One more person' : `${lack} more people`, 2.4);
    }
    if (now.s === 'playing') {
      const mine = this.list.findIndex((a) => a.id === game.me.id);
      if (mine >= 0 && this.arrived !== now.n) {
        this.arrived = now.n;
        face.title(game.pt ? `${mine + 1}.º` : ['1st', '2nd', '3rd'][mine] ?? `${mine + 1}th`, '', 2);
      }
    }
  }

  /** Where it is now, as the phone that decides says it. */
  hear(v: unknown) {
    const it = v as State | undefined;
    if (typeof it !== 'object' || it === null || !STATES.has(it.s) || ![it.n, it.at, it.end].every((n) => typeof n === 'number' && isFinite(n))) return;
    const was = this.showing;
    this.now = { ...it, p: Array.isArray(it.p) ? it.p.filter((id) => typeof id === 'string').slice(0, 16) : undefined };
    this.showing = `${it.s} ${it.n}`;
    if (this.showing === was) return;
    const { game } = this;
    if (it.s === 'counting' || it.s === 'playing') game.podiumOver();
    if (it.s === 'counting' && it.end > game.time) game.countTo(it.end);
    game.clockTo(it.s === 'playing' && it.end ? it.end : null);
  }
}
