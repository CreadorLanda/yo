import type { Person, Rounds, RoundsHow } from './api.ts';
import { hasSea, inFull, RULE_NAMES, type Rules, type RulesInFull } from './format.ts';
import { clockOf, countOf, type Game } from './game.ts';
import type { Both } from './piece.ts';
import type { Somebody } from './somebody.ts';

/**
 * Rounds: people gather, there is a count, they play, somebody wins, and it begins again. One phone says when each part
 * begins, and all of it is in the room, so that whoever comes in the middle is in the middle, and if that phone leaves
 * another one goes on from there.
 *
 * With the rules of a game (`Rules` in format.ts) the round does the rest of it too: it puts everybody at the starts, holds
 * them while it counts, takes lives, knows who won, says so and calls the podium. Without them it only counts, and a script does
 * what is left.
 */
type State = {
  s: 'waiting' | 'counting' | 'playing' | 'over';
  n: number;
  at: number;
  end: number;
  /** Who is in it, while it is played, and who won, when it is over. */
  p?: string[];
  /** When it is over, the place of each one of them: two who have as much share it. */
  r?: number[];
  /** The two teams. */
  t?: [string[], string[]];
  /** What was given to each team by those who left it. */
  k?: [number[], number[]];
  /** The team that won. */
  w?: 0 | 1;
};
const STATES = new Set(['waiting', 'counting', 'playing', 'over']);
const MOST = 16;
/** Seconds that somebody went without falling, their lives, and when they went out: what is theirs is where all phones see it. */
export const LONGEST = '_longest';
const LIVES = 'vidas';
const WENT = '_went';
/** What somebody took in the last moment is still on its way to the phone that counts. */
const LATE = 0.35;

const NAMES: Record<string, Both> = {
  clay: { pt: 'Barro', en: 'Clay' }, sand: { pt: 'Areia', en: 'Sand' }, sun: { pt: 'Sol', en: 'Sun' }, coral: { pt: 'Coral', en: 'Coral' }, rose: { pt: 'Rosa', en: 'Rose' },
  plum: { pt: 'Ameixa', en: 'Plum' }, night: { pt: 'Noite', en: 'Night' }, sea: { pt: 'Mar', en: 'Sea' }, sky: { pt: 'Céu', en: 'Sky' }, mint: { pt: 'Menta', en: 'Mint' },
  leaf: { pt: 'Folha', en: 'Leaf' }, olive: { pt: 'Azeitona', en: 'Olive' }, wood: { pt: 'Madeira', en: 'Wood' }, stone: { pt: 'Pedra', en: 'Stone' }, bone: { pt: 'Osso', en: 'Bone' },
  snow: { pt: 'Neve', en: 'Snow' }, ink: { pt: 'Tinta', en: 'Ink' },
};

/** Whether these are the rules of a game, and not only the measures of a count. */
export const isRules = (how: unknown): how is Rules => typeof how === 'object' && how !== null && RULE_NAMES.some((k) => k in how);
/** The same measures, for whoever only wants them counted. */
const measures = ({ wins, round }: RulesInFull): RoundsHow => ({
  ...round,
  by: wins.who === 'most' || wins.who === 'fewest' ? wins.of : wins.who === 'longest' ? LONGEST : undefined,
  order: wins.who === 'fewest' ? 'less' : 'more',
});

export class WorldRounds implements Rounds {
  private now: State = { s: 'waiting', n: 0, at: 0, end: 0 };
  private readonly counts = new Set<() => void>();
  private readonly starts = new Set<() => void>();
  private readonly ends = new Set<(places: Person[]) => void>();
  private said = 0;
  private showing = '';
  private arrived = 0;
  private how: RoundsHow = {};
  /** The rules of the game, when it has some. */
  rules: RulesInFull | null = null;
  /** The round that whoever plays here is ready for, and since when they did not fall. */
  private ready = 0;
  /** With how many it is played: alone, nobody is beaten. */
  private many = 0;
  private since = 0;

  constructor(
    private readonly game: Game,
    readonly key: string,
    how: RoundsHow | Rules,
  ) {
    this.plan(how);
    const known = game.shared.get(this.key);
    if (known) this.hear(known);
  }
  /** Other measures from now on. */
  plan(how: RoundsHow | Rules) {
    this.rules = isRules(how) ? inFull(how, hasSea(this.game.file.land)) : null;
    this.how = this.rules ? measures(this.rules) : (how as RoundsHow);
  }
  get state() {
    return this.now.s;
  }
  get number() {
    return this.now.n;
  }
  /** When whoever is out plays again. */
  get later(): Both {
    return this.how.keeps ? AFTER : NEXT;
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
  on(event: 'count' | 'start' | 'end', hear: (places: Person[]) => void) {
    const all = event === 'count' ? this.counts : event === 'start' ? this.starts : this.ends;
    all.add(hear as () => void);
    return () => {
      all.delete(hear as () => void);
    };
  }
  gather() {
    for (const p of this.game.everybody) {
      if (!p.counts || (p.isOut && this.how.keeps)) continue;
      if (p.isOut) p.back();
      p.set('_again', null);
      p.home_();
    }
  }
  /** The round in which time was put on mine: its place is known only at the end. */
  private waits = -1;
  arrive(who: Person, late = 0) {
    if (this.now.s !== 'playing' || this.list.some((a) => a.id === who.id)) return;
    if (late > 0 && who.id === this.game.me.id) this.waits = this.now.n;
    this.game.shared.set(`${this.key}.${who.id}`, [this.now.n, Math.round((this.game.time + Math.max(0, Number.isFinite(late) ? late : 0)) * 1000) / 1000]);
  }
  end(places?: readonly Person[]) {
    if (this.now.s !== 'playing') return;
    this.finish(places?.map((p) => p.id));
  }
  again() {
    this.go({ s: 'waiting', n: this.now.n, at: this.game.time, end: 0, t: this.now.t });
  }

  // ---- teams

  /** 0 or 1, or null when there are none. */
  teamOf(id: string): 0 | 1 | null {
    const { t } = this.now;
    return !this.rules?.teams || !t ? null : t[0].includes(id) ? 0 : t[1].includes(id) ? 1 : null;
  }
  /** Both teams with what their people have together, for the list in the corner. */
  teams(by: string) {
    const { teams } = this.rules ?? {};
    if (!teams || !this.now.t) return null;
    return teams.map((color, i) => ({ name: this.teamName(i as 0 | 1), color, n: this.sum(i as 0 | 1, by), mine: this.teamOf(this.game.me.id) === i }));
  }
  /** What a team has: all that was given to it, also by who left. Of time it is what each one of them has, or the larger team would win. */
  private sum(team: 0 | 1, by: string) {
    const all = [...this.who(this.now.t?.[team] ?? []).map((p) => countOf(p.get(by))), ...(this.now.k?.[team] ?? [])];
    const n = all.reduce((a, b) => a + b, 0);
    return by === LONGEST && all.length ? Math.round((n / all.length) * 10) / 10 : n;
  }
  private teamName(team: 0 | 1) {
    const color = this.rules!.teams![team];
    return this.game.words(NAMES[color] ?? { pt: `Equipa ${team + 1}`, en: `Team ${team + 1}` });
  }
  /** Whoever was in one stays there, and whoever comes goes to the smaller one. */
  private shared(people: readonly Somebody[]): State['t'] {
    if (!this.rules?.teams) return undefined;
    const here = people.map((p) => p.id);
    const [a, b] = [0, 1].map((i) => (this.now.t?.[i] ?? []).filter((id) => here.includes(id)));
    for (const id of here) if (!a.includes(id) && !b.includes(id)) (a.length <= b.length ? a : b).push(id);
    while (Math.abs(a.length - b.length) > 1) a.length > b.length ? b.push(a.pop()!) : a.push(b.pop()!);
    return [a, b];
  }

  // ---- by the phone that decides

  private go(next: State) {
    // Far beyond what is ever played, and another phone may have written it: from there it could not go on.
    if (next.n > 999_000) next = { ...next, n: 1 };
    this.game.shared.set(this.key, next);
    this.hear(next);
  }
  /** Somebody left. What they gave to their team stays there. */
  gave(who: Somebody) {
    const { now } = this;
    const team = this.teamOf(who.id);
    const { by } = this.how;
    if (now.s !== 'playing' || team === null || !now.t || !by) return;
    const k: [number[], number[]] = [[...(now.k?.[0] ?? [])], [...(now.k?.[1] ?? [])]];
    k[team].push(countOf(who.get(by)));
    this.go({ ...now, t: [now.t[0].filter((id) => id !== who.id), now.t[1].filter((id) => id !== who.id)], k });
  }
  /** Another phone may have written what cannot be, and it would hold everybody for ever. */
  private rights(): boolean {
    const { now, how, game } = this;
    const { time } = game;
    const at = Math.min(now.at, time);
    const most = now.s === 'counting' ? time + (how.count ?? 3) : now.s === 'playing' && how.lasts ? at + how.lasts : 0;
    const end = now.s === 'counting' || (now.s === 'playing' && how.lasts) ? (now.end && now.end <= most + 0.5 ? now.end : most) : 0;
    if (Math.abs(at - now.at) < 0.5 && end === now.end) return false;
    this.go({ ...now, at, end });
    return true;
  }
  private finish(places?: string[]) {
    const { by, order } = this.how;
    const { rules } = this;
    let all = places ?? this.list.map((a) => a.id);
    let more: Pick<State, 'r' | 'w'> = {};
    if (!places && rules) [all, more] = this.judge(rules);
    else if (!places && by) {
      const way = order === 'less' ? 1 : -1;
      const rest = [...this.game.everybody].filter((p) => p.counts && !all.includes(p.id)).sort((a, b) => (countOf(a.get(by)) - countOf(b.get(by))) * way);
      all = [...all, ...rest.map((p) => p.id)];
    } else if (!places && !all.length) {
      // Nobody arrived. Whoever is still in it won.
      all = [...this.game.everybody].filter((p) => p.counts && !p.isOut && !p.away && this.outs).map((p) => p.id);
    }
    // Rules that count what nobody ever had are of no use, and only now is it known.
    if (rules && !places && (rules.wins.who === 'most' || rules.wins.who === 'fewest') && !this.warned && !this.game.given.has(rules.wins.of!) && this.game.people.every((p) => !countOf(p.get(rules.wins.of!)))) {
      this.warned = true;
      this.game.wrong({ pt: `A ronda conta "${rules.wins.of}", e ninguém teve nenhuma. Ponha-a em "take.gives" de alguma coisa, ou dê-a num script: who.add('${rules.wins.of}').`, en: `The round counts "${rules.wins.of}", and nobody had any. Put it in "take.gives" of something, or give it in a script: who.add('${rules.wins.of}').` });
    }
    this.go({ s: 'over', n: this.now.n, at: this.game.time, end: 0, p: all, t: this.now.t, k: this.now.k, ...more });
    const who = this.who(all);
    for (const hear of [...this.ends]) this.game.heardBy(() => hear(who));
    if (rules?.podium) {
      const won = this.winners();
      const up = this.now.w === undefined ? who : won;
      if (won.length && !this.tied) this.game.podium(up, this.how.rest ?? 7);
    }
  }
  /** Who won, by the rules: everybody who was in it in their order, and the place of each one. */
  private judge({ wins }: RulesInFull): [string[], Pick<State, 'r' | 'w'>] {
    if (wins.who === 'nobody') return [[], {}];
    const { by, order } = this.how;
    const came = this.list;
    // Whoever came later is in it too, but where they only watched.
    const all = [...this.game.everybody].filter((p) => p.counts && (this.now.p?.includes(p.id) || !this.strict));
    /** What decides, the more the better. */
    const worth = (p: Somebody): number => {
      if (wins.who === 'first') {
        const i = came.findIndex((a) => a.id === p.id);
        return i < 0 ? -Infinity : -i;
      }
      if (wins.who === 'last') return p.isOut ? countOf(p.get(WENT)) : Infinity;
      return countOf(p.get(by!)) * (order === 'less' ? -1 : 1);
    };
    const { t } = this.now;
    const of = new Map(all.map((p) => [p.id, worth(p)]));
    let w: 0 | 1 | undefined;
    if (t) {
      const [a, b] = t.map((ids) => {
        const its = ids.map((id) => of.get(id)).filter((v): v is number => v !== undefined);
        if (wins.who === 'first' || wins.who === 'last') return its.length ? Math.max(...its) : -Infinity;
        return this.sum(ids === t[0] ? 0 : 1, by!) * (order === 'less' ? -1 : 1);
      });
      if (a !== b) w = a > b ? 0 : 1;
    }
    const mine = (id: string) => (w !== undefined && t![w].includes(id) ? 1 : 0);
    all.sort((a, b) => mine(b.id) - mine(a.id) || (of.get(b.id) === of.get(a.id) ? (a.id < b.id ? -1 : 1) : of.get(b.id)! - of.get(a.id)!));
    // Of a race that nobody ended there is no winner.
    const some = wins.who === 'first' ? all.filter((p) => of.get(p.id)! > -Infinity) : all;
    const r: number[] = [];
    some.forEach((p, i) => r.push(i && of.get(p.id) === of.get(some[i - 1].id) ? r[i - 1] : i + 1));
    return [some.map((p) => p.id), { r, ...(w === undefined ? {} : { w }) }];
  }
  /** Those in the first place: one, a team, or whoever has as much. */
  private winners(): Person[] {
    const { p = [], r = [], w, t } = this.now;
    if (w !== undefined && t) return this.who(p.filter((id) => t[w].includes(id)));
    return this.who(p.filter((_, i) => r[i] === 1));
  }
  /** Two teams with as much. */
  private get tied() {
    return !!this.now.t && this.now.w === undefined;
  }
  /** Who comes in the middle would have an advantage, and watches. */
  private get strict() {
    const { rules } = this;
    return !!rules && (rules.lives !== null || rules.wins.who === 'longest');
  }
  /** Somebody went out in this round, or left it: then the last one who is in it wins. Whoever came later to watch was never in it. */
  private get outs() {
    // Whose own room is over sees everybody go, and has beaten nobody.
    return !!this.now.p?.some((id) => this.game.person(id)?.isOut ?? !!this.game.room);
  }
  /** It is over, and has been for as long as news may be on its way: two may have gone out in the same moment. */
  private overs = -1;
  private settled(people: readonly Somebody[]): boolean {
    if (!this.over(people)) {
      this.overs = -1;
      return false;
    }
    if (!this.how.keeps || !this.game.room) return true;
    if (this.overs < 0) this.overs = this.game.time;
    return this.game.time - this.overs >= LATE;
  }
  private over(people: readonly Somebody[]): boolean {
    const { now, rules } = this;
    if (!people.length) return true;
    const done = new Set(this.list.map((a) => a.id));
    const left = people.filter((p) => !done.has(p.id) && !p.isOut);
    if (done.size > 0 && !left.length) return true;
    if (!this.outs) return false;
    if (!left.length) return true;
    const alone = (now.p?.length ?? 0) < 2;
    if (rules) {
      if (rules.wins.who !== 'last' || alone) return false;
      const { t } = now;
      return t ? new Set(left.map((p) => this.teamOf(p.id))).size < 2 : left.length === 1;
    }
    // Alone, one goes on until the end. With others, whoever is left when all the rest is out has won.
    return left.length === 1 && !alone && !done.size;
  }

  step() {
    const { game, how, now } = this;
    const { time } = game;
    this.show();
    if (this.rules) this.mine();
    if (!game.isHost || this.rights()) return;
    const people = [...game.everybody].filter((p) => p.counts && !p.away);
    const least = how.least ?? 1;
    if (now.s === 'waiting' && people.length >= least) {
      this.go({ s: 'counting', n: now.n + 1, at: time, end: time + (how.count ?? 3), t: this.shared(people) });
      // Whoever wants to be at the wheel when it begins gets in while it counts.
      if (this.rules) game.renew();
      for (const hear of [...this.counts]) game.heardBy(hear);
    } else if (now.s === 'counting') {
      if (people.length < least) this.go({ s: 'waiting', n: now.n - 1, at: time, end: 0, t: now.t });
      else if (time >= now.end) {
        this.go({ s: 'playing', n: now.n, at: time, end: how.lasts ? time + how.lasts : 0, p: people.map((p) => p.id), t: this.shared(people) });
        if (!this.rules) {
          game.renew();
          if (!how.keeps) for (const p of people) if (p.isOut) p.back();
        }
        for (const hear of [...this.starts]) game.heardBy(hear);
      } else this.sorts(people);
    } else if (now.s === 'playing') {
      this.sorts(people);
      if (this.strict && !now.end && now.p?.length === 1 && people.length > 1) {
        // One was trying it alone, and friends are here now: it begins again, for all of them.
        this.go({ s: 'waiting', n: now.n, at: time, end: 0, t: now.t });
        return;
      }
      const late = this.rules && game.room ? LATE : 0;
      if ((now.end && time >= now.end + late) || (time - now.at > 1 && this.settled(people))) this.finish();
    } else if (now.s === 'over' && how.rest !== null && time - now.at > (how.rest ?? 7)) this.again();
  }
  /** Somebody came who has no team. */
  private sorts(people: readonly Somebody[]) {
    if (this.rules?.teams && people.some((p) => this.teamOf(p.id) === null)) this.go({ ...this.now, t: this.shared(people) });
  }

  // ---- by each phone, for whoever plays there

  /** The count is still going: nobody runs. A count that is longer than it can be holds nobody. */
  get holds() {
    const { s, end } = this.now;
    return s === 'counting' && end - this.game.time < (this.how.count ?? 3) + 0.6;
  }
  /** What is taken out of a round is of no round. */
  get closed() {
    return !!this.rules && this.now.s !== 'playing';
  }
  /** Back at the starts, with nothing of the last round. */
  private begins() {
    const { game, now, rules } = this;
    const { me } = game;
    this.ready = now.n;
    if (game.shared.watching) return;
    const v = { ...me.kept.v };
    for (const k of [...game.given, LONGEST, LIVES, WENT]) delete v[k];
    if (this.how.by) v[this.how.by] = 0;
    if (rules!.lives !== null) v[LIVES] = rules!.lives;
    me.keep({ v, c: undefined });
    game.riding.home(me);
    if (me.isOut) me.back();
    else game.again(me);
  }
  /** They fell, or were caught. Says whether they are out now. */
  falls(): boolean {
    const { game, now, rules } = this;
    if (!rules || now.s !== 'playing') return false;
    this.since = game.time;
    if (rules.lives === null) return false;
    const left = countOf(game.me.get(LIVES)) - 1;
    game.me.set(LIVES, Math.max(0, left));
    if (left > 0) {
      game.face.message(game.words(left === 1 ? { pt: 'Última vida', en: 'Last life' } : { pt: `Ficam ${left} vidas`, en: `${left} lives left` }), 2);
      return false;
    }
    game.me.out();
    return true;
  }
  /** They got to a `finish`. */
  finished(who: Person) {
    if (this.rules?.wins.who === 'first') this.arrive(who);
  }
  private mine() {
    const { game, now, rules } = this;
    if (now.s === 'playing') this.many = Math.max(this.many, game.people.length + [...game.everybody].filter((p) => p.isBot && p.counts).length);
    const { me, time } = game;
    if (now.s !== 'playing' || game.shared.watching) return;
    if (me.isOut) {
      if (!me.get(WENT)) me.set(WENT, Math.round(time * 1000) / 1000);
      return;
    }
    if (rules!.water === 'fall' && me.state === 'swim') game.comeBack(0.12);
    if (rules!.wins.who === 'longest' && now.p?.includes(me.id)) {
      const long = Math.floor(Math.min(time, now.end || time) - this.since);
      if (long > countOf(me.get(LONGEST))) me.set(LONGEST, long);
    }
  }

  // ---- what everybody sees of it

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
        const took = clockOf(this.list[mine].at - now.at);
        // With time put on it, whoever arrives after may still be before.
        if (this.waits === now.n) face.title(took, game.pt ? 'Tempo com a penalização' : 'Time with the penalty', 2);
        else face.title(placeOf(mine + 1, game.pt), this.rules ? took : '', 2);
      }
    }
  }
  /** What one is there to do, in a few words. */
  private goal(): Both | null {
    const { who } = this.rules!.wins;
    const of = this.rules!.wins.of === undefined ? '' : this.game.called(this.rules!.wins.of);
    const team = !!this.rules!.teams;
    switch (who) {
      case 'first':
        return team ? { pt: 'Ganha a equipa de quem chegar primeiro', en: 'The team of the first to arrive wins' } : { pt: 'Ganha quem chegar primeiro', en: 'First to arrive wins' };
      case 'most':
        return team ? { pt: `Ganha a equipa com mais ${of}`, en: `The team with the most ${of} wins` } : { pt: `Ganha quem tiver mais ${of}`, en: `Whoever has the most ${of} wins` };
      case 'fewest':
        return team ? { pt: `Ganha a equipa com menos ${of}`, en: `The team with the fewest ${of} wins` } : { pt: `Ganha quem tiver menos ${of}`, en: `Whoever has the fewest ${of} wins` };
      case 'last':
        return team ? { pt: 'Ganha a última equipa de pé', en: 'The last team standing wins' } : { pt: 'Ganha quem ficar para o fim', en: 'Last one standing wins' };
      case 'longest':
        return team ? { pt: 'Ganha a equipa que aguentar mais tempo sem cair', en: 'The team that goes longest without falling wins' } : { pt: 'Ganha quem ficar mais tempo sem cair', en: 'Longest without falling wins' };
    }
    return null;
  }
  /** How it ended, for whoever plays here. Null when nobody was to win. */
  verdict(): { big: string; small: string } | null {
    const { game, now, rules } = this;
    if (!rules || now.s !== 'over' || rules.wins.who === 'nobody') return null;
    const { pt, me } = game;
    const won = this.winners();
    const at = (now.p ?? []).indexOf(me.id);
    const mine = at < 0 ? 0 : (now.r?.[at] ?? 0);
    const own = countOf(me.get(this.how.by ?? ''));
    if (this.many < 2) {
      // Alone nobody is beaten: what they did is said, and nothing else.
      const long = { big: pt ? 'Resistiu' : 'You held on', small: rules.wins.who === 'longest' ? `${own} s` : clockOf(Math.max(0, (countOf(me.get(WENT)) || now.at) - this.startedAt)) };
      if (rules.wins.who === 'last' || rules.wins.who === 'longest') return long;
      if (rules.wins.who === 'first') return won.length ? { big: pt ? 'Conseguiu' : 'You did it', small: this.score(undefined) } : { big: pt ? 'Acabou o tempo' : 'Time is up', small: '' };
      return { big: own && rules.wins.who === 'most' ? (pt ? 'Conseguiu' : 'You did it') : pt ? 'Acabou o tempo' : 'Time is up', small: this.score([own]) };
    }
    if (this.tied) return { big: pt ? 'Empate' : 'A tie', small: `${this.teamName(0)} ${pt ? 'e' : 'and'} ${this.teamName(1)}` };
    if (!won.length) return { big: pt ? 'Acabou o tempo' : 'Time is up', small: pt ? 'Ninguém chegou' : 'Nobody arrived' };
    if (now.w !== undefined) {
      const ours = this.teamOf(me.id) === now.w;
      return { big: ours ? (pt ? 'A sua equipa ganhou' : 'Your team won') : pt ? `Ganhou a equipa ${this.teamName(now.w)}` : `Team ${this.teamName(now.w)} won`, small: this.score(this.teams(this.how.by ?? '')?.map((t) => t.n).sort((a, b) => (this.how.order === 'less' ? a - b : b - a))) };
    }
    if (won.length > 1) return { big: pt ? 'Empate' : 'A tie', small: won.slice(0, 4).map((p) => p.name).join(pt ? ' e ' : ' and ') };
    return { big: won[0] === me ? (pt ? 'Vitória' : 'You won') : pt ? `${won[0].name} ganhou` : `${won[0].name} won`, small: mine > 1 ? (pt ? `Ficou em ${placeOf(mine, pt)}` : `You came ${placeOf(mine, pt)}`) : '' };
  }
  /** With how much. */
  private score(all: number[] | undefined): string {
    const { who, of } = this.rules!.wins;
    if (!all || !this.how.by) {
      const mine = this.list.find((a) => a.id === this.game.me.id);
      return who === 'first' && mine ? clockOf(mine.at - this.startedAt) : '';
    }
    return who === 'longest' ? `${all.join(' : ')} s` : all.length > 1 ? all.join(' : ') : this.game.many(all[0], of!);
  }
  private startedAt = 0;
  private warned = false;

  /** The parts of the screen that go with the rules: who has how much, and how many lives. */
  private corner() {
    const { game, rules } = this;
    const by = this.how.by ?? (rules!.lives !== null && rules!.lives > 1 ? LIVES : null);
    game.lists(by, this.how.order);
    if (rules!.lives !== null && rules!.lives > 1) game.points(LIVES, { words: { pt: 'Vidas', en: 'Lives' }, icon: 'heart' });
  }

  /** Where it is now, as the phone that decides says it. */
  hear(v: unknown) {
    const it = readState(v);
    if (!it) {
      // What is there now for whoever comes cannot be read. Whoever decides writes it again.
      if (v !== undefined && this.game.isHost && this.now.n) this.game.shared.set(this.key, this.now);
      return;
    }
    const was = this.showing;
    const teams = JSON.stringify(this.now.t);
    this.now = it;
    this.showing = `${it.s} ${it.n}`;
    const { game, rules } = this;
    if (rules && JSON.stringify(it.t) !== teams) game.teamed();
    if (this.showing === was) return;
    if (it.s === 'playing') this.startedAt = it.at;
    this.many = it.s === 'counting' ? 0 : it.s === 'playing' ? (it.p?.length ?? 0) : this.many;
    if (it.s === 'counting' || it.s === 'playing') game.podiumOver();
    if (it.s === 'counting' && it.end > game.time) game.countTo(it.end);
    game.clockTo(it.s === 'playing' && it.end ? it.end : null);
    if (rules) this.turns(it, rules);
  }
  private turns(it: State, rules: RulesInFull) {
    const { game } = this;
    if (it.s === 'counting') {
      // Those that nobody plays with are put at their places by the phone that moves them.
      if (game.isHost)
        for (const p of game.everybody)
          if (p.isBot && p.counts) {
            p.keep({ c: undefined });
            if (p.isOut) p.back();
            else game.again(p);
          }
      this.begins();
      this.corner();
      const goal = this.goal();
      if (goal) game.face.message(game.words(goal), Math.max(2.5, it.end - game.time + 1));
    } else if (it.s === 'playing') {
      this.since = it.at;
      if (this.ready === it.n) return;
      // In the middle of it.
      this.begins();
      this.corner();
      if (this.strict && !game.shared.watching && !it.p?.includes(game.me.id)) {
        game.me.out();
        game.face.message(game.words(this.later), 4);
      } else {
        const goal = this.goal();
        if (goal) game.face.message(game.words(goal), 4);
      }
    } else if (it.s === 'over') {
      const how = this.verdict();
      if (!how) return;
      if (!rules.podium || !it.p?.length || this.tied) {
        game.face.title(how.big, how.small, 4);
        game.face.sound(it.p?.length ? 'win' : 'lose');
      }
    } else if (game.me.isOut) game.me.back();
  }
}

/** For whoever watches until then. */
/** Of several rounds, whoever is out is out of all of them. */
const AFTER: Both = { pt: 'Entra na próxima partida', en: 'You are in the next match' };
const NEXT: Both = { pt: 'Entra na próxima ronda', en: 'You are in the next round' };

/** What another phone says of a round, as far as it can be read. */
function readState(v: unknown): State | null {
  const it = v as State | undefined;
  if (typeof it !== 'object' || it === null || !STATES.has(it.s) || ![it.n, it.at, it.end].every((n) => typeof n === 'number' && isFinite(n))) return null;
  const ids = (a: unknown) => (Array.isArray(a) ? a.filter((id) => typeof id === 'string').slice(0, MOST) : undefined);
  const [p, a, b] = [ids(it.p), ids(it.t?.[0]), ids(it.t?.[1])];
  const r = Array.isArray(it.r) ? it.r.slice(0, MOST).map((n) => (Number.isInteger(n) && n > 0 ? n : MOST)) : undefined;
  const [c, d] = [0, 1].map((i) => (Array.isArray(it.k?.[i]) ? it.k[i].filter((n) => typeof n === 'number' && isFinite(n)).slice(0, MOST) : undefined));
  if (!Number.isInteger(it.n) || it.n < 0 || it.n > 1e6) return null;
  return { s: it.s, n: it.n, at: it.at, end: it.end, p, r, t: a && b ? [a, b] : undefined, k: c && d ? [c, d] : undefined, w: it.w === 0 || it.w === 1 ? it.w : undefined };
}
const placeOf = (n: number, pt: boolean) => (pt ? `${n}.º` : (['1st', '2nd', '3rd'][n - 1] ?? `${n}th`));
