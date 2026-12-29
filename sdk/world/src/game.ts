import type { Room } from '@zwosocial/games';
import type { PerspectiveCamera, Scene, WebGLRenderer } from 'three';
import type { Bot, Button, Camera, KitSound, ModelHow, NewThing, Laid, Person, Playing, Rounds, RoundsHow, SoundHow, Stop, Thing, Value, Where, Which, Words, World, WorldEvents } from './api.ts';
import { Robot } from './bot.ts';
import { NOBODY, type Face } from './face.ts';
import type { Finding, Ground, Land, Sky, Thing as ThingFile, WorldFile } from './format.ts';
import { closest, readRulesOf, readWorld, type Rules } from './format.ts';
import { countOfWords, countWords } from './counts.ts';
import { v3, Item, blows, readChanged, type Changed, type Door } from './item.ts';
import { groundOf, heightOf, resurface, surface, type Surface3 } from './land.ts';
import { Ghost, readRun, Recorder } from './ghost.ts';
import { laid } from './lay.ts';
import { Loose } from './loose.ts';
import { lookFor, readLook, writeLook, type PersonLook } from './look.ts';
import { GHOST, LAND, PERSON, SOLID, STEP, spin, times, type Physics, type Three } from './physics/index.ts';
import type { Both, Chosen, Made, Piece, V3 } from './piece.ts';
import { Riding } from './ride.ts';
import { isRules, LONGEST, WorldRounds } from './rounds.ts';
import { hexOf } from './seen/color.ts';
import type { Cast, Mood, Move, Puff } from './seen.ts';
import { Shared } from './shared.ts';
import { NOWHERE, Somebody, type Kept } from './somebody.ts';
import { PACE, Walker, type Around, type News, type Wish } from './walk.ts';

/**
 * The part of a world that decides. It knows nothing of screens: it is told what the finger wants, goes on step by step, and
 * tells its face what happened. The same code runs on a phone and in a test.
 */

/** Of the steps: things are looked for near people, and people are told of, so many steps apart. */
const LOOKS = 6;
const TELLS = 3;
/** After it was away, a phone does not live through what it missed: it goes to where the others are. */
const MISSED = 0.35;
/** Whoever decides says at once whose a thing is. If nothing is heard for this long, it was not theirs. */
const UNHEARD = 8;
/** How far away something is that is pressed, sat on or got into. */
const REACH = 1.15;
/** Things that are laid have their numbers after all others, so many for each place. */
const LAID = 4096;
const SLOT = 256;

type Hearing = { line?: Error; event: string; which: Which | null; hear: (...given: never[]) => void };
type Timer = { every: number; from: number; last: number; does: () => void; host: boolean };
/** Something that this person touched, and that the room did not give them yet. */
type Claim = { at: number; asked: number; gives: Record<string, number> };
/** What is about a thing, and only heard when somebody gets to it. */
const ABOUT = new Set(['touch', 'enter', 'exit', 'take', 'press', 'finish', 'check']);
const PHRASES: readonly Both[] = [
  { pt: 'Olá!', en: 'Hi!' },
  { pt: 'Vamos juntos', en: 'Come with me' },
  { pt: 'Esperem por mim', en: 'Wait for me' },
  { pt: 'Boa!', en: 'Nice!' },
  { pt: 'Ajuda', en: 'Help' },
  { pt: 'Outra vez?', en: 'Again?' },
];
export type GameHow = { pt?: boolean; face?: Face; pieces: Readonly<Record<string, Piece>>; clock: () => number; below?: number; me: { id: string; name: string; look?: string }; findings?: Finding[]; bare?: boolean; hands?: boolean; tumbles?: boolean; cast?: Cast };

export class Game implements World {
  readonly shared: Shared;
  face: Face;
  readonly items: Item[] = [];
  private readonly named = new Map<string, Item>();
  readonly bodies = new Map<number, Item>();
  /** Those that are looked at in every step. */
  private readonly live = new Set<Item>();
  /** Those that something happens beside: doors, benches, what speaks. */
  private readonly beside = new Set<Item>();
  private readonly pools = new Set<Item>();
  /** Those that somebody listens to: whoever goes into what is seen of them is noticed. */
  private readonly felt = new Set<Item>();
  readonly loose: Loose;
  readonly riding: Riding;
  private readonly all_ = new Map<string, Somebody>();
  readonly bots = new Map<string, Robot>();
  me: Somebody;
  land: Surface3 | null = null;
  below = -50;
  /** The time of the last step, and the time now. */
  time = 0;
  clockNow = 0;
  private steps = 0;
  /** What is said before the world begins is how it begins, and every phone says it. */
  begun = false;
  /** Something that happened is being heard now. */
  hearing = 0;
  private readonly ears = new Set<Hearing>();
  private readonly timers = new Set<Timer>();
  private readonly later: { at: number; does: () => void }[] = [];
  private readonly claims = new Map<Item, Claim>();
  /** Who decides now. */
  private decides: string | null = null;
  /** What things give here, by name. */
  readonly given = new Set<string>();
  private readonly showing = new Map<string, { words?: Words; of?: number; icon?: string; show: boolean }>();
  private readonly buttons = new Map<string, { words: string; icon?: string; key?: string; wait: number; until: number; press: (who: Person) => void; ready: boolean; shown: boolean }>();
  private allPhrases: string[];
  private rounds_: WorldRounds[] = [];
  /** The round that plays the rules of this game, when it has some. */
  ruled: WorldRounds | null = null;
  private counter = 0;
  private added = 0;
  /** Things by their number, and those whose model did not come yet. */
  private readonly numbered: (Item | undefined)[] = [];
  private waiting: { file: ThingFile; number: number }[] = [];
  private botCount = 0;
  private act: { item: Item | null; bot: Robot | null; friend: Somebody | null; does: string } | null = null;
  private readonly parts = new Map<number, Item[]>();
  /** The way that the water goes: from where, to where, since when, and for how long. */
  private tide: [from: number, to: number, at: number, long: number] | null = null;
  private readonly recorders = new Set<Recorder>();
  private readonly ghosts = new Map<number, Ghost>();
  private ghostCount = 0;
  private returning = -1;
  private listed: { by: string; order: 'more' | 'less' } | null = null;
  /** Who added to each value of the world, the values that may have changed, and what was last said of them. */
  private readonly adders = new Map<string, Set<string>>();
  private readonly turned_ = new Set<string>();
  private readonly toldOf = new Map<string, string>();
  private podiumUntil = 0;
  private champions: string[] = [];
  private readonly pedestals: Item[] = [];
  /** One for everybody, and one that is only of this person. */
  private readonly arrows = new Map<'all' | 'mine', { to: Where; words: Words }>();
  private clockUntil: number | null = null;
  private closed = false;
  /** Put by whoever shows it. */
  camera: Camera = STILL_CAMERA;
  scene = null as unknown as Scene;
  camera3 = null as unknown as PerspectiveCamera;
  renderer: WebGLRenderer | null = null;
  modelOf: (file: string, how?: ModelHow) => Promise<Piece> = () => Promise.reject(new Error('There are no models here.'));
  findings: Finding[];
  readonly pieces: Record<string, Piece>;
  private readonly madeOf = new Map<string, Made>();
  sky_: Sky;
  readonly pt: boolean;

  /** The body of the land, in the physics. */
  private earth = -1;

  constructor(
    public file: WorldFile,
    readonly physics: Physics,
    readonly how: GameHow,
  ) {
    this.pt = how.pt ?? false;
    this.face = how.face ?? NOBODY;
    this.findings = how.findings ?? [];
    this.pieces = { ...how.pieces };
    this.shared = new Shared(how.clock);
    this.loose = new Loose(this);
    this.riding = new Riding(this);
    this.sky_ = { ...file.sky };
    this.allPhrases = PHRASES.map((p) => this.words(p));
    if (file.land) {
      this.land = surface(file.land);
      this.earth = physics.land(this.land.side, this.land.cells, this.land.heights);
    }
    const lowest = Math.min(this.land ? this.land.heights.reduce((a, b) => Math.min(a, b), 0) : Infinity, ...file.things.map((t) => t.at[1]), 0);
    this.below = how.below ?? lowest - 12;
    const { shared } = this;
    shared.heard = (key, value) => this.stateOf(key, value);
    shared.theirs = (who, key, value) => this.theirs(who, key, value);
    shared.told = (from, what) => this.told_(from, what);
    shared.people = () => this.crowd();
    this.me = this.enter(new Somebody(this, shared.me, how.me.name, '#7856E5'));
    // The others are told what they look like, and nobody has to guess it: here they are known by another name.
    this.me.look_ = how.me.look ? readLook(how.me.look) : lookFor(how.me.id);
    this.me.kept.l = writeLook(this.me.look_);
    shared.mine('p', this.me.kept);
    this.stand(this.me);
    file.things.forEach((t, i) => this.place(t, i));
    this.ruleBy(file.rules);
    physics.step();
    this.again(this.me);
    this.me.walker!.turn = this.me.was.turn = this.startOf(this.me).turn;
  }

  // ---- the world, as things and people

  /** What a piece is made of, with these options: once for each. */
  made(piece: Piece, chosen: Chosen = {}): Made {
    const key = `${piece.id}|${JSON.stringify(chosen)}`;
    let it = this.madeOf.get(key);
    if (!it) this.madeOf.set(key, (it = piece.make(chosen, 0)));
    return it;
  }
  /** `number`: the same on every phone, for what is in the file and what every script adds. Below 0 for what one phone puts there. */
  private place(file: ThingFile, number: number, laid = false): Item | null {
    if (file.guide) return null;
    const piece = this.pieces[file.piece];
    if (!piece && file.piece.startsWith('my.')) {
      // Its model may still be on the way.
      this.waiting.push({ file, number });
      return null;
    }
    if (!piece) {
      console.warn(`[world] There is no piece "${file.piece}".`);
      return null;
    }
    if (this.named.has(file.id)) return this.named.get(file.id)!;
    const item = new Item(this, file, piece);
    item.number = number;
    item.laid = laid;
    if (number >= 0) this.numbered[number] = item;
    this.items.push(item);
    this.named.set(item.id, item);
    item.build();
    this.face.add(item);
    const known = readChanged(this.shared.get(`x.${item.id}`));
    if (known?.u) {
      this.lose(item);
      return item;
    }
    if (known) item.apply(known);
    for (const k of ['t', 'c', 'o', 'l', 'd']) {
      const v = this.shared.get(`${k}.${item.id}`);
      if (v !== undefined) this.stateOf(`${k}.${item.id}`, v);
    }
    if (item.what.take && this.bitOf(item)) item.taken = { by: '', at: -1e9 };
    return item;
  }
  /** What a thing does decides where it is looked for. */
  watch(item: Item) {
    const w = item.what;
    const has = (set: Set<Item>, yes: boolean) => (yes ? set.add(item) : set.delete(item));
    has(this.live, item.lives);
    has(this.loose.all, item.kind === 'loose');
    has(this.pools, !!w.swims);
    has(this.felt, this.isListened(item, 'touch', 'enter', 'exit'));
    has(this.beside, !!(w.says || w.sits || w.rides || w.button || (w.opens && w.opens.when !== 'button') || this.isPressed(item)));
    for (const k of Object.keys(w.take?.gives ?? {})) this.given.add(k);
  }
  /** Somebody waits to hear that it was pressed. */
  private isPressed(item: Item) {
    for (const e of this.ears) if (e.event === 'press' && e.which !== null && this.matches(item, e.which)) return true;
    return false;
  }
  private isListened(item: Item, ...events: string[]) {
    for (const e of this.ears) if (events.includes(e.event) && (e.which === null || this.matches(item, e.which))) return true;
    return false;
  }
  /** Those whose picture is another one each time. */
  get living(): Iterable<Item> {
    return this.live;
  }
  byId(id: string | undefined) {
    return id === undefined ? undefined : this.named.get(id);
  }
  carrier(on: number) {
    return this.numbered[on]?.is ?? null;
  }
  get things(): readonly Thing[] {
    return this.items.filter((i) => !i.gone);
  }
  matches(item: Item, which: Which): boolean {
    return typeof which === 'string' ? item.name === which || item.piece === which || item.id === which || item.tags.includes(which) : item === which;
  }
  item(which: string): Item | undefined {
    return this.named.get(which) ?? this.items.find((i) => !i.gone && this.matches(i, which));
  }
  find(which: string): Thing | undefined {
    return this.items.find((i) => !i.gone && i.name === which) ?? this.item(which);
  }
  all(which: string): Thing[] {
    return this.items.filter((i) => !i.gone && this.matches(i, which));
  }
  where(at: Where): V3 {
    if (typeof at === 'string') {
      const it = this.find(at);
      if (it) return it.at;
      console.warn(`[world] There is nothing with the name "${at}".`);
      return this.me.at;
    }
    if (Array.isArray(at)) return [num(at[0]), num(at[1]), num(at[2])];
    return (at as Thing | Person).at;
  }
  /** Where somebody can be put: on the ground, when what was said is under it. */
  above([x, y, z]: V3): V3 {
    const ground = this.land ? heightOf(this.land, x, z) : -Infinity;
    // Far below it is what was meant: a fall, or a cave of somebody's own.
    return [x, y < ground && y > ground - 8 ? ground : y, z];
  }
  /** What a script got wrong, on the line where it is: whoever makes the game reads it, and the world goes on. */
  wrong(words: Both) {
    console.warn(`[world] ${this.words(words)}`);
  }
  found(findings: readonly Finding[]) {
    for (const f of findings) if (f.rule !== 'name.nobody') this.wrong({ pt: `${f.message.pt} ${f.fix.pt}`, en: `${f.message.en} ${f.fix.en}` });
  }
  /** Whether what a script gave are numbers that somebody can be put at, or pushed by. A sum that came out wrong moves nobody. */
  can(what: string, ...given: unknown[]): boolean {
    const odd = given.find((v) => (Array.isArray(v) ? v.length !== 3 || !v.every((n) => typeof n === 'number' && isFinite(n)) : typeof v === 'number' && !isFinite(v)));
    if (odd === undefined) return true;
    const is = Array.isArray(odd) ? `[${odd.join(', ')}]` : String(odd);
    this.wrong({ pt: `${what}(${is}): isso não são números que sirvam, e nada mudou.`, en: `${what}(${is}): those are not numbers that will do, and nothing changed.` });
    return false;
  }
  /** What something that is counted is called: by the script, by the file, by the kit, or as it is written. */
  called(name: string): string {
    const said = this.showing.get(name)?.words ?? this.file.words?.[name] ?? countWords(name);
    if (said === undefined) this.unsaid(name);
    return said === undefined ? name : this.words(said);
  }
  many(n: number, name: string): string {
    const said = this.showing.get(name)?.words ?? this.file.words?.[name];
    return countOfWords(n, name, typeof said === 'string' ? { pt: said, en: said } : said, this.pt);
  }
  /** Somebody reads a name that has no words, and in the other language it is only a name. Said once, to whoever makes the game. */
  private unsaid(name: string) {
    if (this.nameless.has(name)) return;
    this.nameless.add(name);
    this.wrong({ pt: `Quem joga lê "${name}", nas duas línguas. Diga como se chama no ficheiro do mundo: "words": { "${name}": { "pt": "…", "en": "…" } }.`, en: `People read "${name}", in both languages. Say what it is called in the world file: "words": { "${name}": { "pt": "…", "en": "…" } }.` });
  }
  private readonly nameless = new Set<string>();
  words(w: Words): string {
    return typeof w === 'string' ? w : this.pt ? w.pt : w.en;
  }

  get people(): readonly Person[] {
    return this.players;
  }
  /** Whoever only watches is not one of them. */
  private get players(): Somebody[] {
    const { watching } = this.shared;
    return [...this.all_.values()].filter((p) => !p.isBot && !(watching && p.isMe));
  }
  get everybody(): Iterable<Somebody> {
    return this.all_.values();
  }
  person(id: string) {
    return this.all_.get(id);
  }
  hasPerson(id: string | null) {
    return id !== null && this.all_.has(id);
  }
  get isHost() {
    return this.shared.isHost;
  }
  get room(): Room | null {
    return this.shared.room;
  }
  private enter<T extends Somebody>(who: T): T {
    this.all_.set(who.id, who);
    this.face.join(who);
    return who;
  }
  /** Somebody who is not a person goes away. */
  dismiss(bot: Robot) {
    this.bots.delete(bot.id);
    // One of that name may come back, and begins as they did the first time.
    if (this.isHost) for (const k of ['b', 'g', 'm']) this.shared.set(`${k}.${bot.id}`, undefined);
    this.depart(bot);
  }
  private depart(who: Somebody) {
    this.letGo(who, false);
    who.stop();
    this.all_.delete(who.id);
    this.loose.inherit(who.id);
    this.riding.left(who);
    this.face.leave(who);
  }
  /** Gives somebody legs: this phone moves them from now on. */
  stand(who: Somebody) {
    if (who.walker) return;
    const walker = new Walker(this.around(who), (news) => this.news(who, news));
    walker.hands = !!this.how.hands;
    walker.tumbles = !!this.how.tumbles;
    walker.body = this.physics.body('moved', { x: 0, y: -900, z: 0 });
    this.physics.part(walker.body, PERSON, { kind: 'post', r: PACE.wide * 0.9, high: PACE.high - 0.1, at: [0, 0.1, 0] }, [1, 1, 1], { hold: 0.2 });
    who.begin(walker);
    if (who.seen.t || who.seen.x || who.seen.z) walker.put(who.seen, who.seen.turn);
  }
  /** Others are bodies too, so that a ball bounces off them. */
  private readonly shells = new Map<Somebody, number>();

  private around(who: Somebody): Around {
    return {
      physics: this.physics,
      gone: (body, at) => this.wentTo(body, at),
      turned: (body) => {
        const it = this.bodies.get(body);
        if (!it || it.kind !== 'moved' || it.leapt || it.is.q === it.was.q) return 0;
        const by = times(it.is.q, { x: -it.was.q.x, y: -it.was.q.y, z: -it.was.q.z, w: it.was.q.w });
        return (Math.atan2(by.y, by.w) * 360) / Math.PI;
      },
      feel: (body) => this.bodies.get(body)?.feel(),
      water: (at) => this.waterAt(at),
      wind: (at) => this.windAt(who, at),
    };
  }
  /** Where a place of a body went in the last step. */
  wentTo(body: number, at: Three): Three | null {
    const it = this.bodies.get(body);
    if (!it) return null;
    if (it.kind === 'loose') {
      const { v, w, rests } = it.going;
      if (rests) return null;
      const [rx, ry, rz] = [at.x - it.going.x, at.y - it.going.y, at.z - it.going.z];
      return { x: at.x + (v.x + w.y * rz - w.z * ry) * STEP, y: at.y + (v.y + w.z * rx - w.x * rz) * STEP, z: at.z + (v.z + w.x * ry - w.y * rx) * STEP };
    }
    if (it.kind !== 'moved' || it.leapt) return null;
    const { was, is } = it;
    if (was.x === is.x && was.y === is.y && was.z === is.z && was.q === is.q) return null;
    const on = spin({ x: -was.q.x, y: -was.q.y, z: -was.q.z, w: was.q.w }, { x: at.x - was.x, y: at.y - was.y, z: at.z - was.z });
    const to = spin(is.q, on);
    return { x: is.x + to.x, y: is.y + to.y, z: is.z + to.z };
  }
  waterAt(at: Three): number | null {
    let high = this.sea;
    for (const it of this.pools) {
      const [w, h, d] = it.model.size;
      if (Math.hypot((at.x - it.is.x) / (w * it.size[0]), (at.z - it.is.z) / (d * it.size[2])) > 0.47) continue;
      const top = (it.spot('water') ?? [0, it.is.y + h * it.size[1] * 0.85, 0])[1];
      if (at.y > it.is.y - 0.3 && at.y < top && (high === null || top > high)) high = top;
    }
    return high;
  }
  /** How high the water of the land is now. */
  get sea(): number | null {
    const { tide } = this;
    if (!tide) return this.file.land?.water ?? null;
    const [from, to, at, long] = tide;
    return from + (to - from) * (long ? Math.min(1, Math.max(0, (this.time - at) / long)) : 1);
  }
  water(): number | null;
  water(high: number, seconds?: number): void;
  water(high?: number, seconds = 0): number | null | void {
    if (high === undefined) return this.sea;
    const way = [this.sea ?? high, num(high), Math.round(this.time * 1000) / 1000, Math.max(0, num(seconds))];
    this.shared.set('sea', way);
    this.tideIs(way);
  }
  private tideIs(v: unknown) {
    this.tide = Array.isArray(v) && v.length === 4 && v.every((n) => typeof n === 'number' && Math.abs(n) < 1e9) ? (v as [number, number, number, number]) : null;
  }
  private windAt(who: Somebody, at: Three): Three | null {
    let out: Three | null = null;
    for (const [it, reaches] of who.inside) {
      const { push } = it.what;
      if (!push || !reaches || !it.solid || (it.kind !== 'ghost' && !blows(push.by))) continue;
      const by = spin(it.is.q, { x: push.by[0], y: push.by[1], z: push.by[2] });
      // Further from where it blows it is weaker, so that whoever goes up stays up there and is not thrown out.
      if (it.kind !== 'ghost') {
        const far = (at.y - it.is.y) / Math.max(0.1, push.by[1] * 0.62 * it.size[1]);
        by.y *= Math.max(0, 1.05 - far);
      }
      out = out ? { x: out.x + by.x, y: out.y + by.y, z: out.z + by.z } : by;
    }
    return out;
  }
  windOn(item: Item): Three | null {
    for (const m of this.physics.near(item.is, 0.2, 0, 0, GHOST)) {
      const it = this.bodies.get(m.body);
      if (it?.what.push && it.solid) return spin(it.is.q, { x: it.what.push.by[0], y: it.what.push.by[1], z: it.what.push.by[2] });
    }
    return null;
  }
  floorUnder(at: Three, but = NOWHERE): number {
    const hit = this.physics.ray({ x: at.x, y: at.y + 0.3, z: at.z }, DOWN, 40, SOLID, but);
    const water = this.waterAt(at);
    const y = hit ? hit.y : at.y - 30;
    return water !== null && water > y && water < at.y + 0.5 ? water : y;
  }

  // ---- time

  /** Everything is in place, and nothing more is said for the beginning. */
  begin() {
    if (this.begun) return;
    this.begun = true;
    this.time = this.clockNow = this.shared.time();
    for (const it of this.live) it.step(this.time, true);
    this.known();
    this.points_();
    this.face.phrases(this.allPhrases);
    this.fire('join', null, this.me);
    this.after(5, () => this.deaf());
    this.after(12, () => {
      for (const name of new Set(this.waiting.map((w) => w.file.piece))) console.warn(`[world] There are things that are "${name}", and it never came. Its line is: await world.model('${name.slice(3)}.glb');`);
    });
  }

  /**
   * What was there before this phone is no news on it: a script reads it with `get`. A value that it had already, and that is
   * another one in the room, is.
   */
  private known(before?: ReadonlyMap<string, string>) {
    for (const key of Object.keys(this.shared.all())) {
      const name = key.startsWith('w.') ? key.slice(2) : key.startsWith('a.') ? key.slice(2, key.lastIndexOf(' ')) : null;
      if (name === null || before?.has(name)) continue;
      this.toldOf.set(name, JSON.stringify(this.get(name, null as Value)));
    }
  }
  /** Somebody listens to what can never happen. Said once, with the line where it was written and what to do. */
  private deaf() {
    const there = this.items.filter((i) => !i.gone);
    for (const { event, which, line } of this.ears) {
      if (!line || typeof which !== 'string' || this.waiting.length) continue;
      const all = there.filter((i) => this.matches(i, which));
      const say = (pt: string, en: string) => console.warn(`[world] ${this.words({ pt, en })}`, line);
      if (!all.length) {
        // A script may still put it there. A name that is almost another one is a mistake.
        const near = closest(which, new Set(there.flatMap((i) => [i.name, i.piece, ...i.tags]).filter((n): n is string => !!n)));
        if (near) say(`Nada aqui se chama "${which}". Quis dizer "${near}"?`, `Nothing here is called "${which}". Did you mean "${near}"?`);
      } else if (all.every((i) => i.hidden)) say(`"${which}" está escondido, e não se sente. Mostre-o com show().`, `"${which}" is hidden, and is not felt. Show it with show().`);
      else if ((event === 'enter' || event === 'exit') && all.every((i) => i.full)) say(`"${which}" é maciço, e ninguém entra nele. Use on('touch', …), ou "ghost": true para se passar por ele.`, `"${which}" is solid, and nobody goes into it. Use on('touch', …), or "ghost": true to go through it.`);
    }
  }
  /** Goes on to now, in steps. Answers how far now is between the last step and the next one, 0 to 1. */
  advance(): number {
    this.clockNow = this.shared.time();
    if (!this.begun) return 1;
    const behind = this.clockNow - this.time;
    if (behind > MISSED || behind < -0.05) this.leap(this.clockNow - STEP);
    for (let i = 0; i < 24 && this.clockNow - this.time >= STEP - 1e-9; i++) this.step();
    return Math.min(1, Math.max(0, (this.clockNow - this.time) / STEP));
  }
  /** Time went on without this phone, or another clock is the right one now. */
  private leap(to: number) {
    const w = this.me.walker;
    const under = w?.ground ? this.bodies.get(w.ground.body) : undefined;
    const on = under?.kind === 'moved' ? spin({ x: -under.is.q.x, y: -under.is.q.y, z: -under.is.q.z, w: under.is.q.w }, { x: w!.at.x - under.is.x, y: w!.at.y - under.is.y, z: w!.at.z - under.is.z }) : null;
    this.time = to;
    for (const it of this.live) it.step(to, true);
    this.physics.step();
    if (on && under) {
      // Whoever stood on something that moves is still on it.
      const at = spin(under.is.q, on);
      this.me.walker!.put({ x: under.is.x + at.x, y: under.is.y + at.y + 0.01, z: under.is.z + at.z });
      this.me.puts++;
      this.me.settle();
    }
    for (const t of this.timers) t.last = Math.floor((to - t.from) / t.every);
  }

  private step() {
    this.time += STEP;
    this.steps++;
    if (this.turned_.size) this.values();
    const { time, physics } = this;
    for (const it of this.live) {
      it.step(time);
      // A few steps more, so that the last of what it did is seen too.
      if (it.lives) it.lingers = 8;
      else if (--it.lingers <= 0) this.live.delete(it);
    }
    this.riding.step();
    this.loose.before();
    physics.step((body, how) => {
      const it = this.bodies.get(body);
      if (it) this.loose.moved(it, how);
    });
    for (const it of this.loose.all) if (!it.going.rests && !it.held && physics.awake === 0) this.settled(it);
    for (const who of this.all_.values()) this.move(who);
    this.meet(this.me);
    // Those who play as people do arrive, reach places and break what they step on, too.
    for (const bot of this.bots.values()) if (bot.plays) this.meet(bot);
    for (const it of this.recorders) it.step();
    if (this.steps % LOOKS === 0) this.lookAround();
    this.clocks();
    if (this.steps % TELLS === 0) this.tellOthers();
    if (this.steps % 60 === 0 && this.isHost) this.tidy();
    this.shared.flush();
  }
  private settled(it: Item) {
    this.physics.read(it.body, it.going);
    Object.assign(it.was, it.is);
  }

  private move(who: Somebody) {
    const w = who.walker;
    if (!w) return this.shell(who);
    Object.assign(who.was, { x: w.at.x, y: w.at.y + w.lift, z: w.at.z, turn: w.turn });
    const wish = who instanceof Robot ? who.thinks() : this.returning > 0 || this.holds || (who.isOut && this.rounds_.some((r) => r.state === 'playing')) ? STILL : this.champions.includes(who.id) ? { ...STILL, jump: who.wish.jump } : who.wish;
    if (this.sitsAt(who, wish)) {
      w.step(wish);
    } else if (!this.riding.takes(who, wish)) {
      if (!who.isBot || this.how.tumbles) this.besideOthers(who, wish);
      w.step(wish);
      if (w.doing === 'dive') this.bumps(who);
      this.fence(who);
    }
    const { x, y, z } = w.at;
    this.physics.go(w.body, w.held ? { x, y: y - 900, z } : { x, y, z }, STRAIGHT);
    if (y < this.below) this.fell(who);
  }
  /** Friends are in the way a little: they are pushed aside softly, and nobody is held by anybody. */
  private besideOthers(who: Somebody, wish: Wish) {
    const w = who.walker!;
    for (const other of this.all_.values()) {
      if (other === who || other.isOut || other.away || other.kept.r) continue;
      const at = other.walker ? other.walker.at : other.seen;
      const [dx, dz] = [w.at.x - at.x, w.at.z - at.z];
      const far = Math.hypot(dx, dz);
      const room = (w.size + other.size) * PACE.wide * 0.95;
      if (far > room || Math.abs(w.at.y - at.y) > 1.3) continue;
      const [ux, uz] = far > 0.01 ? [dx / far, dz / far] : who.id < other.id ? [1, 0] : [-1, 0];
      const wants = ((room - far) / room) * 3.2 + 0.3;
      const goes = w.v.x * ux + w.v.z * uz;
      if (goes >= wants) continue;
      const much = Math.min(wants - goes, (wish.x || wish.z ? 60 : 90) * STEP);
      w.v.x += ux * much;
      w.v.z += uz * much;
    }
  }
  /** Since when each one was last thrown over by somebody, so that one dive is one knock. */
  private readonly bumped = new Map<string, number>();
  /** Whoever dives into somebody throws them over. It is so when the one who dives sees it, on their phone. */
  private bumps(who: Somebody) {
    const { at, v } = who.walker!;
    const fast = Math.hypot(v.x, v.z);
    if (fast < 2.5) return;
    for (const other of this.all_.values()) {
      if (other === who || other.isOut || other.away || other.kept.r || (this.bumped.get(other.id) ?? -9) > this.time - 1.6) continue;
      const to = other.walker ? other.walker.at : other.seen;
      const [dx, dy, dz] = [to.x - at.x, to.y - at.y, to.z - at.z];
      const far = Math.hypot(dx, dz);
      if (far > (who.size + other.size) * PACE.wide * 1.5 || Math.abs(dy) > 1.1 || dx * v.x + dz * v.z < 0) continue;
      this.bumped.set(other.id, this.time);
      const k = Math.min(1.1, 8 / fast);
      other.push([v.x * k * 0.85, 3.4, v.z * k * 0.85]);
      other.tumble(0.55);
      v.x *= 0.45;
      v.z *= 0.45;
      const on: V3 = [(at.x + to.x) / 2, at.y + 0.7, (at.z + to.z) / 2];
      this.puff('hit', on);
      this.face.sound('hit', { at: on });
      if (who === this.me) this.face.haptic('firm');
      this.fire('bump', null, who, other);
    }
  }
  private shell(who: Somebody) {
    let body = this.shells.get(who);
    const { x, y, z } = who.seen;
    const there = !who.isOut && !who.kept.r && !who.away;
    if (body === undefined) {
      body = this.physics.body('moved', { x, y, z });
      this.physics.part(body, PERSON, { kind: 'post', r: PACE.wide * 0.9, high: PACE.high - 0.1, at: [0, 0.1, 0] }, [1, 1, 1], { hold: 0.2 });
      this.shells.set(who, body);
    }
    this.physics.go(body, { x, y: there ? y : -900, z }, STRAIGHT);
  }
  /** The land goes on for a while around its square, and then there is nothing: nobody gets that far. */
  private fence(who: Somebody) {
    const { land } = this.file;
    if (!land || !this.land || land.beyond === 'nothing') return;
    const w = who.walker!;
    const most = this.land.side / 2 - 2.5;
    for (const k of ['x', 'z'] as const)
      if (Math.abs(w.at[k]) > most) {
        w.at[k] = Math.sign(w.at[k]) * most;
        if (w.v[k] * w.at[k] > 0) w.v[k] = 0;
      }
  }

  /** Who left, until the phone that decides says it. It may be that the one who left was the one that decided. */
  private readonly gone_: Somebody[] = [];
  private clocks() {
    const { time } = this;
    for (const who of this.gone_.splice(0))
      if (this.isHost) {
        this.ruled?.gave(who);
        this.fire('leave', null, who);
      }
    for (const t of [...this.timers]) {
      const n = Math.floor((time - t.from) / t.every);
      if (n <= t.last) continue;
      t.last = n;
      if (!t.host || this.isHost) this.heardBy(t.does);
    }
    for (let i = this.later.length - 1; i >= 0; i--) if (this.later[i].at <= time) this.heardBy(this.later.splice(i, 1)[0].does);
    if (this.returning > 0 && time >= this.returning) {
      this.returning = -1;
      this.again(this.me, true);
    }
    for (const [item, claim] of this.claims)
      if (time - claim.asked > UNHEARD && this.shared.room?.host) {
        // Somebody else had it, and by now it is there again.
        this.claims.delete(item);
        this.takenIs(item, this.shared.get(`t.${item.id}`));
      }
    for (const r of this.rounds_) r.step();
    if (this.clockUntil !== null) this.face.clock(Math.max(0, this.clockUntil - time));
    if (this.podiumUntil && time > this.podiumUntil) this.podiumOver();
  }
  private tellOthers() {
    const { shared, me } = this;
    if (!shared.room) return;
    if (!shared.watching && me.walker) shared.mine('m', me.moment());
    const drives = this.riding.tell();
    if (drives) shared.mine('d', drives);
    const loose = this.loose.tell();
    if (loose || this.hadLoose) shared.mine('b', loose ?? {});
    this.hadLoose = !!loose;
    if (this.isHost) for (const [id, bot] of this.bots) if (bot.walker) shared.set(`m.${id}`, bot.moment());
  }
  private hadLoose = false;

  /** Once a second, by one phone: what is over is no longer kept, so that the room never fills up. */
  private tidy() {
    const { shared, time } = this;
    const all = shared.all();
    let gone: Uint8Array | null = null;
    for (const key of Object.keys(all)) {
      const item = this.named.get(key.slice(2));
      if (!item && this.waiting.some((w) => w.file.id === key.slice(2))) continue;
      // Of a world that was laid here and is no longer, nothing is kept.
      if (!item && /^[tcoldx]\..*~/.test(key)) {
        shared.set(key, undefined);
        continue;
      }
      if (key.startsWith('t.')) {
        const at = num((all[key] as unknown[] | null)?.[1]);
        const back = item?.what.take?.back;
        if (!item || (back !== undefined && time > at + back + 2)) shared.set(key, undefined);
        else if (back === undefined && time > at + 3) {
          // Gone for good: one bit in a list of all of them, and not a line of its own.
          if (item.laid) continue;
          if (item.number >= 0) {
            gone ??= bitsOf(shared.get<string>('gone'), this.counted);
            gone[item.number >> 3] |= 1 << (item.number & 7);
          } else shared.set(`s.${item.id}`, undefined);
          shared.set(key, undefined);
        }
      } else if (key.startsWith('c.') && item?.what.crumble && time > num(all[key]) + item.what.crumble.after + item.what.crumble.back + 2) shared.set(key, undefined);
    }
    if (gone) shared.set('gone', lettersOf(gone));
  }

  // ---- what people meet

  private news(who: Somebody, news: News) {
    const w = who.walker!;
    const { face } = this;
    const at = v3(w.at);
    const mine = who === this.me;
    switch (news.kind) {
      case 'jump':
        face.sound('jump', { at, loud: mine ? 0.7 : 0.4 });
        break;
      case 'land':
        face.landed(who, news.from);
        if (mine) {
          if (news.from > 3.5) face.shake(Math.min(1, news.from / 12));
          if (news.from > 1) face.haptic('light');
          this.fire('land', this.bodies.get(news.body) ?? null, who, this.bodies.get(news.body) ?? null);
        }
        break;
      case 'bounce': {
        const it = this.bodies.get(news.body);
        if (it) this.shakeItem(it, false);
        face.sound('bounce', { at });
        face.puff('ring', at, { much: 0.8 });
        if (mine) face.haptic('firm');
        break;
      }
      case 'knock':
        face.sound('hit', { at });
        face.puff('hit', [at[0], at[1] + 1, at[2]]);
        this.mood(who, 'wow');
        if (mine) {
          face.shake(0.5);
          face.haptic('firm');
        }
        break;
      case 'splash':
        face.sound('splash', { at, loud: news.much });
        this.puff('splash', at, { much: news.much });
        break;
      case 'push': {
        const it = this.bodies.get(news.body);
        if (it) {
          this.loose.claim(it);
          if (news.much > 1.5) face.sound('hit', { at, loud: 0.35 });
        }
        break;
      }
      case 'dive':
        face.sound('whoosh', { at, loud: mine ? 0.6 : 0.35 });
        break;
      case 'hang':
        face.sound('land', { at, loud: 0.5, pitch: 1.5 });
        this.mood(who, 'wow');
        if (mine) face.haptic('light');
        break;
      case 'up':
        if (!news.helped) break;
        this.mood(who, 'happy');
        face.sound('jump', { at, loud: 0.6 });
        this.puff('sparkle', at, { much: 0.6 });
        if (mine) face.haptic('firm');
        break;
      case 'tight':
        if (mine) this.comeBack();
        else this.again(who);
    }
  }
  /** A ball hits the ground, a crate falls. */
  bump(item: Item, much: number) {
    const ball = item.made.solid[0]?.kind === 'ball';
    this.face.sound(ball ? 'bounce' : 'land', { at: v3(item.is), loud: Math.min(1, much / 12), pitch: ball ? 1.3 : 0.9 });
    if (much > 5) this.face.puff('dust', v3(item.is), { much: Math.min(1, much / 16) });
  }
  /** It fell out of the world, and comes back where it was put. */
  lost(item: Item) {
    if (item.number < 0) return this.dropItem(item);
    if (item.owner !== null && item.owner !== this.shared.me) return;
    const { base } = item;
    this.loose.thrown(item, { x: base.x, y: base.y + 0.5, z: base.z }, { x: 0, y: 0, z: 0 });
  }

  /** What somebody touches, goes into and comes out of. */
  private meet(who: Somebody) {
    const w = who.walker;
    const rides = this.riding.under(who);
    if (!w || who.isOut || (w.held && !rides)) return;
    const { time } = this;
    const { at, size } = w;
    const near = rides ? [] : this.physics.near({ x: at.x, y: at.y + 0.8 * size, z: at.z }, PACE.wide * size, 0.5 * size, 0.03, GHOST);
    /** `true`: what it does reaches them. `false`: they are in what is seen of it, and somebody wants to know. */
    const inside = new Map<Item, boolean>();
    for (const m of near) {
      const it = this.bodies.get(m.body);
      if (it?.solid) inside.set(it, true);
    }
    // Whoever goes in something touches what it goes through, each one who is in it.
    if (rides) for (const it of this.riding.meets(rides.item)) inside.set(it, true);
    for (const it of this.felt) if (!inside.has(it) && it.solid && !it.held && it !== rides?.item && this.isIn(who, it, rides?.item)) inside.set(it, false);
    /** Whether this is a new touch, and not the same one that goes on. */
    const touches = (it: Item) => {
      const was = who.touched.get(it);
      who.touched.set(it, time);
      return was === undefined || time - was > 0.25;
    };
    for (const it of [...who.inside.keys()])
      if (!inside.has(it)) {
        who.inside.delete(it);
        this.fire('exit', it, who, it);
      }
    for (const [it, reaches] of inside) {
      const was = who.inside.get(it);
      who.inside.set(it, reaches);
      if (was === undefined) this.fire('enter', it, who, it);
      if ((reaches || it.through) && touches(it)) this.fire('touch', it, who, it);
      if (reaches && !was) this.first(who, it);
      if (reaches && it.what.hurt && who.spared < time) this.hurt(who, it);
    }
    for (const body of rides ? [] : w.touching) {
      const it = this.bodies.get(body);
      if (!it) continue;
      if (it.what.hurt && who.spared < time) this.hurt(who, it);
      const on = w.ground?.body === body;
      if (on && it.what.crumble && it.fell === undefined) this.shared.set(`c.${it.id}`, Math.round(time * 1000) / 1000);
      if (!touches(it)) continue;
      this.fire('touch', it, who, it);
      this.first(who, it);
    }
    for (const [it, t] of who.touched) if (time - t > 0.25) who.touched.delete(it);
  }
  /** Whether the body of somebody is in what is seen of a thing, or went through it in this step. */
  private isIn(who: Somebody, it: Item, rides?: Item): boolean {
    const { at, size } = who.walker!;
    const { is } = it;
    const { box: [lo, hi] } = it.shell;
    const most = Math.max(Math.hypot(...lo), Math.hypot(...hi)) + 2.4 * size + (rides ? 3 : 0);
    if ((at.x - is.x) ** 2 + (at.y - is.y) ** 2 + (at.z - is.z) ** 2 > most * most) return false;
    // Of what stops people only the middle of them can be in it, and that is when there is a way in.
    const wide = rides ? Math.max(rides.model.size[0] * rides.size[0], rides.model.size[2] * rides.size[2]) * 0.4 : PACE.wide * size;
    const [from, high, more] = it.through ? [wide, Math.max(0.1, 1.6 * size - wide * 2), wide] : [0.14 * size, 1.3 * size, -0.03];
    const { was } = who;
    const went = Math.hypot(at.x - was.x, at.y - was.y, at.z - was.z);
    const n = went > 4 ? 1 : Math.max(1, Math.ceil(went / 0.2));
    for (let i = 1; i <= n; i++) {
      const u = i / n;
      if (it.holds(was.x + (at.x - was.x) * u, was.y + (at.y - was.y) * u + from, was.z + (at.z - was.z) * u, high, more)) return true;
    }
    return false;
  }
  private first(who: Somebody, it: Item) {
    const w = it.what;
    if (w.take && it.there && !who.isBot) this.take(it);
    if (w.check) this.check(who, it);
    if (w.finish) this.finish(who, it);
    if (w.send && who.sent < this.time) this.send(who, it);
    if (w.button && !who.isBot && (who.walker!.ground?.body === it.body || who.inside.has(it))) this.press(who, it);
  }

  private take(it: Item) {
    if (it.taken || this.claims.has(it) || this.ruled?.closed) return;
    const { shared, time } = this;
    it.taken = { by: shared.me, at: time };
    this.live.add(it);
    const at = it.at;
    at[1] += it.model.size[1] * it.size[1] * 0.5;
    this.face.sound('coin', { at });
    this.face.puff('sparkle', at, { color: it.file.color ?? it.model.color });
    this.face.haptic('light');
    // It is gone here at once. Whose it is, one phone says, or two who touch it together would both have it.
    this.claims.set(it, { at: Math.round(time * 1000) / 1000, asked: time, gives: it.what.take?.gives ?? {} });
    this.wants(it);
  }
  /** Asks for what this person touched. Whoever decides answers in the room, for all to know. */
  private wants(it: Item) {
    const { shared } = this;
    const claim = this.claims.get(it)!;
    const { at } = claim;
    claim.asked = this.time;
    if (shared.isHost) this.grant(shared.me, it.id, at);
    else if (shared.room?.host) shared.tell(['t', it.id, at], shared.room.host.id);
  }
  /** By the phone that decides: whoever asks first has it. */
  private grant(to: string, id: string, at: number) {
    const { shared, time } = this;
    const it = this.named.get(id);
    const had = shared.get<unknown[]>(`t.${id}`);
    const back = it?.what.take?.back;
    if (it && this.bitOf(it)) return;
    if (Array.isArray(had) && (back === undefined || time < num(had[1]) + back)) return;
    const now = [to, Math.min(time, Math.max(time - UNHEARD, at))];
    shared.set(`t.${id}`, now);
    if (it) this.takenIs(it, now);
  }
  private gotIt(it: Item, claim: Claim) {
    for (const [name, much] of Object.entries(claim.gives)) this.me.add(name, much);
    this.fire('take', it, this.me, it);
  }
  untake(it: Item) {
    it.taken = null;
    this.claims.delete(it);
    this.shared.set(`t.${it.id}`, undefined);
    this.live.add(it);
  }
  private check(who: Somebody, it: Item) {
    const was = this.byId(who.kept.c);
    const [n, had] = [it.what.check?.n ?? 0, was?.what.check?.n ?? -1];
    if (was === it || n < had) return;
    who.keep({ c: it.id });
    if (who === this.me) {
      this.face.sound('check', { at: it.at });
      this.face.puff('ring', it.at, { color: 'main' });
      this.face.haptic('firm');
      this.shakeItem(it, false);
    }
    this.fire('check', it, who, it);
  }
  private finish(who: Somebody, it: Item) {
    if (who.finished > this.time) return;
    who.finished = this.time + 4;
    this.puff('confetti', [it.is.x, it.is.y + 2, it.is.z]);
    if (who === this.me) {
      this.face.sound('win');
      this.face.haptic('win');
    }
    this.mood(who, 'happy');
    this.fire('finish', it, who, it);
    this.ruled?.finished(who);
    if (this.rounds_.length) return;
    // With no rounds, it is still a feat: everybody is told in how long.
    const long = this.time - who.began;
    this.message(`${who.name}: ${clockOf(long)}`, { seconds: 4 });
    who.began = this.time;
  }
  private send(who: Somebody, it: Item) {
    const to = this.find(it.what.send!.to) as Item | undefined;
    if (!to) return;
    const out = to.spot('out') ?? to.top;
    const rides = this.riding.under(who);
    if (rides && !rides.drives) return;
    this.puff('sparkle', v3(who.walker!.at), { color: 'main', much: 1.4 });
    if (rides) this.riding.place(rides.item, { x: out[0], y: out[1], z: out[2] }, to.turn);
    else who.put([out[0], out[1] + 0.05, out[2]], to.turn);
    who.sent = this.time + 1.2;
    this.puff('sparkle', [out[0], out[1] + 0.8, out[2]], { color: 'main', much: 1.4 });
    this.face.sound('whoosh', { at: out });
  }
  private hurt(who: Somebody, it: Item) {
    const h = it.what.hurt!;
    who.spared = this.time + 1.5;
    const w = who.walker!;
    if (h.push) {
      const [dx, dz] = [w.at.x - it.is.x, w.at.z - it.is.z];
      const far = Math.hypot(dx, dz) || 1;
      w.push({ x: (dx / far) * h.push, y: 3 + h.push * 0.3, z: (dz / far) * h.push });
    }
    this.face.sound('hit', { at: v3(w.at) });
    if (who === this.me) this.face.haptic('firm');
    this.puff('hit', [w.at.x, w.at.y + 1, w.at.z]);
    this.mood(who, 'sad');
    if (h.how === 'out') who.out();
    else if (who === this.me) this.comeBack(h.push ? 0.5 : 0.12);
    else this.after(h.push ? 0.8 : 0.4, () => !who.isOut && who.walker && this.again(who));
  }
  private fell(who: Somebody) {
    if (who !== this.me) return this.again(who);
    if (who.isOut) return this.again(who);
    this.comeBack(0);
  }
  stays() {
    this.returning = -1;
  }
  /** Falling, or being caught: the picture closes for a moment, and they are at the last place that they reached. */
  comeBack(after = 0) {
    if (this.returning > 0 || this.ruled?.falls()) return;
    this.returning = this.time + after + 0.32;
    this.after(after, () => this.face.wipe());
  }
  /** Where somebody begins, or goes on from. */
  /** Where the game begins: its first start, or the middle of the world. */
  private opening(): { at: V3; turn: number } {
    const [start] = this.file.starts;
    if (start) return { at: this.above(start.at), turn: start.turn ?? 180 };
    const ground = this.physics.ray({ x: 0, y: 200, z: 0 }, DOWN, 400, this.land ? LAND : SOLID);
    return { at: [0, ground ? ground.y : this.land ? heightOf(this.land, 0, 0) : 0, 0], turn: 180 };
  }
  private startOf(who: Somebody): { at: V3; turn: number } {
    if (who instanceof Robot && !(who.plays && this.byId(who.kept.c))) return who.home;
    const last = this.ruled?.rules?.back === 'start' ? undefined : this.byId(who.kept.c);
    if (last && !last.gone) {
      const to = last.spot('back');
      const at: V3 = to ? [to[0], to[1], to[2]] : v3(last.is);
      if (!to) {
        const ground = this.physics.ray({ x: at[0], y: at[1] + 1.2, z: at[2] }, DOWN, 6, SOLID);
        if (ground) at[1] = ground.y;
      }
      return { at: this.above(at), turn: last.turn };
    }
    const { starts } = this.file;
    const seat = this.shared.players.find((p) => p.id === who.id)?.seat ?? 0;
    const start = starts[seat % Math.max(1, starts.length)];
    // More people than places: around it, and not on top of each other.
    const [ring, way] = [Math.floor(seat / Math.max(1, starts.length)), seat * 2.4];
    const at = start ? ([...start.at] as V3) : this.opening().at;
    if (ring || !starts.length) {
      at[0] += Math.sin(way) * 0.8 * (ring + (starts.length ? 0 : 1)) * (seat ? 1 : 0);
      at[2] += Math.cos(way) * 0.8 * (ring + (starts.length ? 0 : 1)) * (seat ? 1 : 0);
    }
    return { at: this.above(at), turn: start?.turn ?? 180 };
  }
  /** Puts somebody at the last place that they reached, or at the beginning. `rides`: with what they are in, when it is theirs to drive. */
  again(who: Somebody, rides = false) {
    this.stand(who);
    const it = rides ? this.riding.under(who) : null;
    if (it) {
      if (it.drives) {
        const { at, turn } = this.startOf(who);
        this.riding.place(it.item, { x: at[0], y: at[1], z: at[2] }, turn);
        this.puff('ring', at, { color: 'main', much: 1 });
      }
      who.spared = this.time + 1.5;
      who.touched.clear();
      if (who === this.me) {
        this.returning = -1;
        this.fire('back', null, who);
      }
      return;
    }
    this.riding.out(who);
    if (who.kept.s) who.keep({ s: undefined });
    const { at, turn } = this.startOf(who);
    who.walker!.put({ x: at[0], y: at[1] + 0.02, z: at[2] }, turn);
    who.puts++;
    who.settle();
    who.spared = this.time + 1.5;
    who.touched.clear();
    if (who === this.me) this.returning = -1;
    if (this.begun) {
      this.puff('ring', at, { color: 'main', much: 0.7 });
      if (who === this.me) this.fire('back', null, who);
    }
  }

  // ---- what is beside somebody, and what they can do with it

  private lookAround() {
    const { me, time, shared } = this;
    const w = me.walker;
    if (!w) return;
    let best: { item: Item | null; bot: Robot | null; friend: Somebody | null; does: string; far: number } | null = null;
    const may = (does: string, far: number, item: Item | null, bot: Robot | null = null, friend: Somebody | null = null) => {
      if (!best || far < best.far) best = { item, bot, friend, does, far };
    };
    const busy = me.isOut || shared.watching;
    for (const it of this.beside) {
      if (!it.solid && !it.what.rides) continue;
      const far = it.from(w.at);
      const { says, opens, sits, rides } = it.what;
      if (says) this.face.bubble(it, far < (says.near ?? 3) ? this.words(says.text) : null);
      if (busy) continue;
      if (opens && opens.when !== 'button') {
        const enough = typeof opens.when === 'object' ? Object.entries(opens.when).every(([k, n]) => countOf(me.get(k)) >= n) : true;
        // Beside where it was, or a door that went away would close on whoever is under it.
        const base = Math.hypot(w.at.x - it.base.x, w.at.z - it.base.z);
        const wide = Math.max(it.model.size[0] * it.size[0], it.model.size[2] * it.size[2]) / 2;
        if (enough && base < wide + 1.7 && Math.abs(w.at.y - it.base.y) < 3) this.holdOpen(it, typeof opens.when === 'object' && opens.stays === undefined ? 0 : (opens.stays ?? 1.5));
      }
      if (rides && far < REACH + 0.7 && !w.held && this.riding.room(it)) may('ride', far, it);
      if (far > REACH || w.held || rides) continue;
      if (sits && this.seatOf(it)) may('sit', far, it);
      else if (this.isPressed(it) || (it.what.button && w.ground?.body !== it.body)) may('press', far, it);
    }
    if (!busy)
      for (const bot of this.bots.values()) {
        const { x, y, z } = bot.walker ? bot.walker.at : bot.seen;
        const far = Math.hypot(w.at.x - x, w.at.y - y, w.at.z - z) - 0.8;
        bot.passes(far);
        if (bot.pressed && far < REACH + 0.3) may('talk', far, null, bot);
      }
    if (!busy && this.how.hands && w.ground)
      for (const friend of this.all_.values()) {
        const at = friend.walker ? friend.walker.at : friend.seen;
        const up = w.at.y - at.y;
        // Somebody who hangs is before anything else that could be done here.
        if (friend !== me && friend.state === 'hang' && up > 0.6 && up < 2.3 && Math.hypot(w.at.x - at.x, w.at.z - at.z) < 2.4) may('help', -1, null, null, friend);
      }
    const none = { item: null, bot: null, friend: null };
    const now = me.kept.r ? { ...none, does: 'leave' } : me.kept.s ? { ...none, does: 'stand' } : me.kept.i ? { ...none, does: 'throw' } : (best as { item: Item | null; bot: Robot | null; friend: Somebody | null; does: string } | null);
    if (now?.does !== this.act?.does || now?.item !== this.act?.item || now?.bot !== this.act?.bot || now?.friend !== this.act?.friend) {
      this.act = now;
      const words = now ? ACTS[now.does] : null;
      const kind = now?.does === 'ride' ? now.item?.what.rides?.kind : undefined;
      this.face.act(words ? { words: this.words(words), icon: kind && kind !== 'car' ? kind : now!.does === 'help' ? 'hand' : now!.does } : null);
    }
    for (const [name, a] of this.arrows) {
      const who = a.to instanceof Somebody ? a.to : null;
      // Nobody is shown the way to themselves, or to who is no longer here.
      if (who && (who === me || !this.all_.has(who.id))) {
        this.face.arrow(name, null);
        continue;
      }
      this.face.arrow(name, { at: this.where(a.to), words: this.words(a.words), color: 'main', look: who ? writeLook(who.look) : undefined });
    }
    void time;
  }
  /** The button beside the thumb was pressed. */
  pressAct() {
    const { act, me } = this;
    if (!act) return;
    if (act.does === 'leave') this.riding.out(me);
    else if (act.does === 'stand') me.keep({ s: undefined });
    else if (act.does === 'throw') this.letGo(me, true);
    else if (act.does === 'ride') this.riding.in(me, act.item!);
    else if (act.does === 'sit') {
      const seat = this.seatOf(act.item!);
      if (seat) me.keep({ s: seat });
    }
    else if (act.does === 'press') this.press(me, act.item!);
    else if (act.does === 'talk') act.bot!.press(me);
    else if (act.does === 'help') {
      const friend = act.friend!;
      me.walker!.turn = (Math.atan2(friend.at[0] - me.at[0], friend.at[2] - me.at[2]) * 180) / Math.PI;
      this.play(me, 'bow');
      friend.lifted();
      this.face.haptic('firm');
      this.fire('help', null, me, friend);
    }
    this.act = null;
    this.lookAround();
  }
  /** A finger touched the picture, along this line: what can be pressed there is pressed, if they are beside it. */
  tapped(from: Three, way: Three) {
    const w = this.me.walker;
    if (!w || this.me.isOut) return;
    const hit = this.physics.ray(from, way, 40, SOLID | GHOST);
    const it = hit && this.bodies.get(hit.body);
    if (it && (this.isPressed(it) || it.what.button) && it.from(w.at) < REACH + 0.9) this.press(this.me, it);
  }
  /** The nearest place in it where nobody sits: the thing and the place, as it is kept. Null when all are taken. */
  private seatOf(it: Item): string | null {
    const taken = new Set([...this.all_.values()].map((p) => p.kept.s));
    const all = SEATS.filter((name) => it.made.spots?.[name]).map((name) => `${it.id} ${name}`);
    if (!all.length) all.push(it.id);
    const { at } = this.me.walker!;
    const far = (key: string) => {
      const p = it.spot(key.split(' ')[1] ?? '') ?? it.top;
      return Math.hypot(p[0] - at.x, p[2] - at.z);
    };
    return all.filter((key) => !taken.has(key)).sort((a, b) => far(a) - far(b))[0] ?? null;
  }
  /** On a bench or a chair until they want to go. */
  private sitsAt(who: Somebody, wish: Wish): boolean {
    const w = who.walker!;
    const [id, place = ''] = (who.kept.s ?? '').split(' ');
    const it = this.byId(id);
    if (!it || it.gone) {
      if (who.sat) {
        // Up, and beside it.
        who.sat = 0;
        w.held = false;
        const [x, y, z] = [w.at.x + Math.sin((w.turn * Math.PI) / 180) * 0.55, w.at.y + 0.1, w.at.z + Math.cos((w.turn * Math.PI) / 180) * 0.55];
        w.put({ x, y, z });
        who.settle();
      }
      return false;
    }
    who.sat ||= this.time;
    w.held = true;
    const spot = it.spot(place);
    const at = spot ?? it.top;
    Object.assign(w.at, { x: at[0], y: at[1], z: at[2] });
    w.v.x = w.v.y = w.v.z = 0;
    w.turn = spot?.turn ?? it.turn;
    w.doing = 'sit';
    if ((wish.jump || Math.hypot(wish.x, wish.z) > 0.5) && this.time - who.sat > 0.5) who.keep({ s: undefined });
    return true;
  }

  press(who: Somebody, it: Item) {
    if (it.pressed > this.time) return;
    it.pressed = this.time + 0.45;
    this.face.sound('click', { at: it.at });
    this.face.haptic('light');
    this.shakeItem(it);
    const to = it.what.button?.for;
    for (const other of this.items) {
      const { opens } = other.what;
      if (!opens || other.gone) continue;
      if ((to && other.name === to) || (opens.when === 'button' && opens.button && opens.button === it.name)) this.openDoor(other, !other.isOpen(this.time) || opens.stays !== undefined);
    }
    this.fire('press', it, who, it);
  }
  private doorTo(it: Item, to: 0 | 1, stays: number) {
    const { time } = this;
    const door: Door = [to, Math.round(time * 1000) / 1000, Math.round(it.openness(time) * 1000) / 1000, stays ? Math.round((time + stays) * 1000) / 1000 : 0];
    this.shared.set(`o.${it.id}`, door);
    this.doorIs(it, door);
  }
  openDoor(it: Item, yes: boolean) {
    if (!it.what.opens || yes === it.isOpen(this.time)) return;
    this.doorTo(it, yes ? 1 : 0, yes ? (it.what.opens.stays ?? 0) : 0);
  }
  /** Somebody is beside it: it opens, or stays open for longer. */
  private holdOpen(it: Item, stays: number) {
    const { door } = it;
    if (!it.isOpen(this.time)) this.doorTo(it, 1, stays);
    else if (door && stays && door[3] && door[3] - this.time < stays * 0.6) {
      const next: Door = [door[0], door[1], door[2], Math.round((this.time + stays) * 1000) / 1000];
      this.shared.set(`o.${it.id}`, next);
      it.door = next;
    }
  }
  private doorIs(it: Item, door: Door | undefined) {
    const was = it.isOpen(this.time);
    it.door = door;
    this.live.add(it);
    if (it.isOpen(this.time) !== was) this.face.sound('door', { at: it.at });
  }

  // ---- hands

  hold(who: Somebody, it: Item) {
    if (it.held && it.held !== who.id) return;
    if (who.kept.i && who.kept.i !== it.id) this.letGo(who, false);
    who.keep({ i: it.id });
  }
  /** Out of the hands: put down in front, or thrown. */
  letGo(who: Somebody, far: boolean) {
    const it = this.byId(who.kept.i);
    if (!it) return;
    const w = who.walker;
    who.keep({ i: undefined });
    const at = w ? w.at : who.seen;
    const turn = ((w ? w.turn : who.seen.turn) * Math.PI) / 180;
    const [sx, sz] = [Math.sin(turn), Math.cos(turn)];
    const from: V3 = [at.x + sx * 0.75, at.y + 1.15, at.z + sz * 0.75];
    if (far && w) this.play(who, 'throw');
    if (it.kind === 'loose') {
      const v = w ? w.v : { x: 0, y: 0, z: 0 };
      this.loose.thrown(it, { x: from[0], y: from[1], z: from[2] }, far ? { x: sx * 9 + v.x, y: 4.5, z: sz * 9 + v.z } : { x: sx * 1.2 + v.x, y: 0.6, z: sz * 1.2 + v.z });
      return;
    }
    const ground = this.physics.ray({ x: from[0], y: from[1], z: from[2] }, DOWN, 6, SOLID, w?.body);
    it.put([from[0], ground ? ground.y : at.y, from[2]], (turn * 180) / Math.PI);
  }

  // ---- what is said to all

  /**
   * Whether this phone does it to somebody. If they are moved by another one, that one is told, and does it. Nothing is asked
   * of whoever only watches.
   */
  does(who: Somebody, what: string, ...given: unknown[]): boolean {
    if (who.isMe || (who.isBot && this.isHost) || !this.shared.room) return true;
    const to = who.isBot ? this.shared.room.host?.id : who.id;
    if (to) this.shared.tell(['a', who.id, what, ...given], to);
    if (what === 'set' || what === 'add') {
      // Seen here at once. Their own phone has the last word.
      const [name, v] = given as [string, Value];
      const now = who.kept.v?.[name];
      who.kept = { ...who.kept, v: { ...who.kept.v, [name]: what === 'add' ? (typeof now === 'number' ? now : 0) + (v as number) : v } };
    }
    return false;
  }
  /** Something of somebody of this phone changed. */
  told(who: Somebody) {
    if (who === this.me) this.shared.mine('p', who.kept);
    else if (who.isBot && this.isHost) this.bots.get(who.id)?.save();
  }
  /** What of somebody is another thing now: here, whoever changed it. */
  changed(who: Somebody, was: Kept) {
    const is = who.kept;
    if (is.i !== was.i) {
      const [old, now] = [this.byId(was.i), this.byId(is.i)];
      if (old && old.held === who.id) {
        old.held = null;
        old.owner = who.id;
        old.since = this.time;
        this.live.add(old);
      }
      if (now) {
        now.held = who.id;
        this.live.add(now);
      }
    }
    if (is.r?.[0] !== was.r?.[0] || is.r?.[1] !== was.r?.[1]) this.riding.changed(who, was.r, is.r);
    if (who === this.me && is.v !== was.v) this.points_();
    if ((is.v !== was.v || is.l !== was.l) && (this.listed || this.rulesList)) this.list();
  }

  say(who: Somebody, words: string) {
    const it = words.slice(0, 80);
    if (!it) return;
    this.face.say(who, it);
    this.shared.tell(['s', who.id, it]);
  }
  /** One of the phrases, picked by the person. */
  /** It counts, and nobody goes before the end of it. */
  get holds(): boolean {
    return this.rounds_.some((r) => r.holds);
  }
  /** They are out, and a round goes on without them. */
  get waits(): Both | null {
    return (this.me.isOut && this.rounds_.find((r) => r.state === 'playing')?.later) || null;
  }
  sayPhrase(n: number) {
    const words = this.allPhrases[n];
    if (!words) return;
    this.say(this.me, words);
    this.fire('say', null, this.me, words);
  }
  phrases(all: readonly Words[]) {
    const both = [...all.map((w) => this.words(w).slice(0, 40)), ...PHRASES.map((p) => this.words(p))];
    this.allPhrases = both.filter((w, i) => both.indexOf(w) === i).slice(0, SAID);
    this.face.phrases(this.allPhrases);
  }
  play(who: Somebody, move: Move) {
    this.face.play(who, move);
    this.shared.tell(['m', who.id, move]);
  }
  mood(who: Somebody, mood: Mood) {
    this.face.mood(who, mood);
    this.shared.tell(['o', who.id, mood]);
  }
  /** For all, but for what every phone says by itself before the world begins. */
  private forAll(to: Person | undefined, what: unknown[], here: () => void) {
    if (!to || to === this.me) here();
    if (this.begun && to !== this.me) this.shared.tell(what, to?.id);
  }
  title(words: Words, more: { small?: Words; seconds?: number; to?: Person } = {}) {
    const [big, small, seconds] = [this.words(words).slice(0, 60), more.small ? this.words(more.small).slice(0, 100) : '', more.seconds ?? 2.5];
    this.forAll(more.to, ['w', 'title', words, more.small ?? '', seconds], () => this.face.title(big, small, seconds));
  }
  message(words: Words, more: { seconds?: number; to?: Person } = {}) {
    const [it, seconds] = [this.words(words).slice(0, 140), more.seconds ?? 3];
    this.forAll(more.to, ['w', 'message', words, '', seconds], () => this.face.message(it, seconds));
  }
  async count(from = 3): Promise<void> {
    const until = this.time + from;
    this.shared.tell(['w', 'count', '', '', until]);
    this.countTo(until);
    await this.wait(from);
  }
  /** Three, two, one, at the same moment on every phone. */
  countTo(until: number) {
    let last = -1;
    const look = () => {
      const left = Math.ceil(until - this.time - 1e-6);
      if (left !== last && left >= 0 && left < 60) {
        last = left;
        this.face.count(left);
        this.face.sound(left ? 'tick' : 'go');
        this.face.haptic(left ? 'light' : 'firm');
      }
      if (left > 0) this.later.push({ at: this.time + STEP, does: look });
    };
    look();
  }
  clock(seconds: number | null) {
    const until = seconds === null ? null : Math.round((this.time + seconds) * 1000) / 1000;
    if (this.begun) this.shared.set('clock', until);
    this.clockTo(until);
  }
  clockTo(until: number | null) {
    this.clockUntil = until;
    if (until === null) this.face.clock(null);
  }
  points(name: string, how: { words?: Words; of?: number; icon?: string; show?: boolean } = {}) {
    this.showing.set(name, { words: how.words, of: how.of, icon: how.icon, show: how.show ?? true });
    this.points_();
  }
  /** What the person has, in the corner: what things give, and what the game asked for. */
  private points_() {
    if (this.how.bare) return;
    for (const name of new Set([...this.given, ...this.showing.keys()])) {
      const how = this.showing.get(name);
      const mine = this.me.kept.v?.[name];
      const value = countOf(mine ?? this.get(name));
      // What is in the list beside everybody's name is not said twice.
      const listed = !this.listed && this.rulesList?.by === name && this.players.length > 1 && !this.ruled?.teams(name);
      const show = !listed && (how ? how.show : mine !== undefined);
      this.face.points(name, show ? { value, words: this.called(name), of: how?.of, icon: how?.icon } : null);
    }
  }
  arrow(at: Where | null, words: Words = '', { to }: { to?: Person } = {}) {
    const it = at === null ? null : [at instanceof Somebody ? 'p' : at instanceof Item ? 'i' : 'a', at instanceof Somebody || at instanceof Item ? at.id : at, words];
    if (to) {
      if (to.isMe) this.arrowIs('mine', it);
      else this.shared.tell(['w', 'arrow', it], to.id);
      return;
    }
    if (this.begun) this.shared.set('arrow', it);
    this.arrowIs('all', it);
  }
  private arrowIs(whose: 'all' | 'mine', v: unknown) {
    this.arrows.delete(whose);
    this.face.arrow(whose, null);
    if (!Array.isArray(v)) return;
    const [kind, at, words] = v as unknown[];
    const to = typeof at === 'string' ? (kind === 'p' ? this.all_.get(at) : kind === 'i' ? this.named.get(at) : at.slice(0, 40)) : isPlace(at) ? at : undefined;
    if (to) this.arrows.set(whose, { to, words: typeof words === 'string' ? words.slice(0, 40) : isBoth(words) ? { pt: words.pt.slice(0, 40), en: words.en.slice(0, 40) } : '' });
  }
  places(by: string | null, order: 'more' | 'less' = 'more') {
    const it = by === null ? null : { by, order };
    if (this.begun) this.shared.set('list', it);
    this.listed = it;
    this.list();
  }
  /** What the rules of the game list, where a script lists nothing. */
  lists(by: string | null, order: 'more' | 'less' = 'more') {
    this.rulesList = by === null ? null : { by, order };
    this.list();
    this.points_();
  }
  private rulesList: { by: string; order: 'more' | 'less' } | null = null;
  /** The teams are others: everybody is dressed again. */
  teamed() {
    for (const who of this.all_.values()) this.face.change(who);
    this.list();
  }
  private list() {
    const listed = this.listed ?? this.rulesList;
    if (!listed) return this.face.places(null);
    const way = listed.order === 'less' ? 1 : -1;
    const said = (n: number) => (listed.by === LONGEST ? `${n} s` : String(n));
    const teams = this.ruled?.teams(listed.by);
    if (teams) return this.face.places([...teams].sort((a, b) => (a.n - b.n) * way).map((t) => ({ id: t.name, name: t.name, color: hexOf(t.color), value: said(t.n), me: t.mine, look: '' })));
    const rows = this.players.map((p) => ({ id: p.id, name: p.name, color: p.color, n: countOf(p.get(listed.by)), me: p.isMe, look: writeLook(p.look) }));
    rows.sort((a, b) => (a.n - b.n) * way);
    this.face.places(rows.map(({ n, ...r }) => ({ ...r, value: said(n) })));
  }

  sound(name: KitSound | (string & {}), how: SoundHow = {}): Playing {
    const { to, at, ...rest } = how;
    const [on, place] = [at instanceof Item ? at : undefined, at === undefined ? undefined : this.where(at)];
    const play = () => this.face.sound(name, { ...rest, on, at: place });
    if ((!to || to.isMe) && this.begun) this.shared.tell(['n', name, { ...rest, at: place }]);
    else if (to && !to.isMe) {
      this.shared.tell(['n', name, { ...rest, at: place }], to.id);
      return { stop() {}, loud() {} };
    }
    return play();
  }
  get audio() {
    return this.face.audio;
  }
  music(file: string | null, how: { loud?: number } = {}) {
    if (this.begun) this.shared.set('music', file === null ? null : [file, how.loud ?? 0.5]);
    this.face.music(file, how.loud ?? 0.5);
  }
  puff(kind: Puff, at: Where, how: { color?: string; much?: number; way?: V3 } = {}) {
    const to = this.where(at);
    this.face.puff(kind, to, how);
    if (this.begun) this.shared.tell(['p', kind, to.map((v) => Math.round(v * 100) / 100), how]);
  }
  sky(sky: Partial<Sky>) {
    const { world } = readWorld({ format: 'zwo.world', version: 1, sky: { ...this.sky_, ...sky } });
    if (this.begun) this.shared.set('sky', world.sky);
    this.skyIs(world.sky);
  }
  private skyIs(sky: Sky) {
    if (JSON.stringify(sky) === JSON.stringify(this.sky_)) return;
    this.sky_ = sky;
    this.face.sky(sky);
  }
  button(how: { words: Words; icon?: string; key?: string; wait?: number }, press: (who: Person) => void): Button {
    const id = `b${this.counter++}`;
    const it = { words: this.words(how.words), icon: how.icon, key: how.key, wait: how.wait ?? 0, until: 0, press, ready: true, shown: true };
    if ([...this.buttons.values()].filter((b) => b.shown).length >= 3) console.warn('[world] There is room for three buttons, and this one is not seen.');
    this.buttons.set(id, it);
    const show = () => this.face.button(id, it.shown ? { words: it.words, icon: it.icon, key: it.key, ready: it.ready } : null);
    show();
    return {
      show: (yes) => ((it.shown = yes), show()),
      words: (w) => ((it.words = this.words(w)), show()),
      ready: (yes) => ((it.ready = yes), show()),
      drop: () => (this.buttons.delete(id), this.face.button(id, null)),
    };
  }
  /** One of the buttons of the game was pressed. */
  pressButton(id: string) {
    const it = this.buttons.get(id);
    if (!it || !it.ready || it.until > this.time || this.me.isOut) return;
    it.until = this.time + it.wait;
    if (it.wait) {
      this.face.button(id, { words: it.words, icon: it.icon, key: it.key, ready: false });
      this.after(it.wait, () => it.shown && this.face.button(id, { words: it.words, icon: it.icon, key: it.key, ready: it.ready }));
    }
    this.heardBy(() => it.press(this.me));
  }
  podium(places: readonly Person[], seconds = 7) {
    const who = places.slice(0, 3).map((p) => p.id);
    // Whoever says it more than once, or on more than one phone, still gets one podium.
    if (!who.length || (this.podiumUntil && String(who) === String(this.champions))) return;
    const it = [who, Math.round((this.time + seconds) * 1000) / 1000];
    this.shared.set('podium', it);
    this.podiumIs(it);
  }
  /** Three round steps where the game begins, with whoever won on them and the others behind. Every phone builds the same. */
  private podiumIs(v: unknown) {
    if (!Array.isArray(v) || !Array.isArray(v[0]) || typeof v[1] !== 'number' || v[1] < this.time || this.podiumUntil === v[1]) return;
    const who = (v[0] as string[]).slice(0, 3).map((id) => this.all_.get(id) ?? this.bots.get(id)).filter((p): p is Somebody => !!p);
    if (!who.length) return;
    this.podiumOver();
    this.podiumUntil = Math.min(v[1], this.time + 60);
    this.champions = who.map((p) => p.id);
    const { at, turn } = this.opening();
    const [ahead, across] = [[Math.sin(turn / DEG), Math.cos(turn / DEG)], [Math.cos(turn / DEG), -Math.sin(turn / DEG)]];
    const place = (aside: number, front: number): V3 | null => {
      const [x, z] = [at[0] + across[0] * aside + ahead[0] * front, at[2] + across[1] * aside + ahead[1] * front];
      const ground = this.physics.ray({ x, y: at[1] + 2.5, z }, DOWN, 8, SOLID);
      return ground ? [x, ground.y, z] : null;
    };
    PLACES.forEach(([aside, wide, high, color], i) => {
      const on = place(aside, i ? -0.1 : 0);
      if (!who[i] || !on) return;
      const it = this.place({ id: `podium-${i}`, piece: 'pad.round', at: on, turn, size: [wide, high, wide], color }, -1);
      if (!it) return;
      this.pedestals.push(it);
      if (who[i] === this.me || (who[i] instanceof Robot && this.isHost)) who[i].put(it.top, turn);
    });
    // Whoever is not on it stands behind it in a half circle, and claps.
    const rest = [...this.all_.values()].filter((p) => !p.isBot && !p.isOut && !p.away && !who.includes(p)).sort((a, b) => (a.id < b.id ? -1 : 1));
    const n = rest.indexOf(this.me);
    if (n >= 0 && !this.shared.watching) {
      const a = ((n - (rest.length - 1) / 2) * 26) / DEG;
      const to = place(Math.sin(a) * 3.1, -Math.cos(a) * 3.1);
      if (to) this.me.put(to, turn);
    }
    this.face.podium(who, turn, this.ruled?.verdict());
    this.face.sound('win');
  }
  /** The next round begins, or it was long enough. */
  podiumOver() {
    if (!this.podiumUntil) return;
    this.podiumUntil = 0;
    this.champions = [];
    for (const it of this.pedestals.splice(0)) this.lose(it);
    this.face.podium(null, 0);
    if (this.isHost) this.shared.set('podium', undefined);
  }

  // ---- things that change

  changeItem(it: Item, changed: Changed) {
    const tidy = Object.fromEntries(Object.entries(changed).filter(([, v]) => v !== undefined)) as Changed;
    if (this.begun) this.shared.set(`x.${it.id}`, tidy);
    it.apply(tidy);
    this.live.add(it);
  }
  dropItem(it: Item) {
    if (it.number < 0) this.shared.set(`s.${it.id}`, undefined);
    else if (this.begun) this.shared.set(`x.${it.id}`, { u: 1 });
    this.lose(it);
  }
  private lose(it: Item) {
    if (it.gone) return;
    it.gone = true;
    it.unbuild();
    this.live.delete(it);
    this.beside.delete(it);
    this.felt.delete(it);
    this.pools.delete(it);
    this.loose.forget(it);
    this.named.delete(it.id);
    // Things that every phone counts keep their numbers.
    if (it.number < 0 || it.laid) this.items.splice(this.items.indexOf(it), 1);
    if (it.laid && this.numbered[it.number] === it) delete this.numbered[it.number];
    this.face.drop(it);
  }
  throwItem(it: Item, by: V3) {
    if (it.kind !== 'loose') return;
    this.physics.drive(it.body, { x: it.going.v.x + by[0], y: it.going.v.y + by[1], z: it.going.v.z + by[2] }, it.going.w);
    this.loose.claim(it);
  }
  shakeItem(it: Item, tell = true) {
    it.shakes = 1;
    this.live.add(it);
    if (tell) this.shared.tell(['q', it.id]);
  }
  add(name: string, much?: number): void;
  add(thing: NewThing): Thing;
  add(it: string | NewThing, much = 1): Thing | void {
    if (typeof it === 'string') {
      if (!this.begun) return this.set(it, this.get(it) + much);
      // Each phone keeps what it added, so that of two who add in the same moment none is lost.
      const key = `a.${it} ${this.shared.me}`;
      this.shared.set(key, (this.shared.get<number>(key) ?? 0) + much);
      this.addsTo(it, this.shared.me);
      return;
    }
    // In what somebody does only their phone runs the line.
    if (this.begun && this.hearing) return this.spawn(it);
    const n = this.added++;
    const file = this.asFile(it, `a${n.toString(36)}`);
    return this.named.get(file.id) ?? this.place(file, this.file.things.length + n)!;
  }
  /** How many things have a number. */
  private get counted() {
    return this.file.things.length + this.added;
  }
  lay(file: unknown, how: { slot: number; at: V3; turn?: number; flip?: boolean }): Laid {
    const slot = Math.min(31, Math.max(0, Math.floor(num(how.slot))));
    for (const it of this.parts.get(slot) ?? []) this.lose(it);
    const { world } = readWorld(file, this.pieces);
    const [x, y, z] = how.at;
    // Laid somewhere else it is another part, and what was taken or fell in the one before is nothing to it.
    const of = `${slot}${how.flip ? 'f' : ''}${[x, y, z, how.turn ?? 0, ...world.name.slice(0, 24)].reduce((n: number, v) => (Math.imul(n, 33) ^ (typeof v === 'number' ? Math.round(v * 100) : v.charCodeAt(0))) >>> 0, 5381).toString(36)}`;
    const items: Item[] = [];
    laid(world.things.slice(0, SLOT), { at: [num(x), num(y), num(z)], turn: num(how.turn), flip: !!how.flip }).forEach((t, i) => {
      const it = this.place({ ...t, id: `${of}~${t.id}` }, LAID + slot * SLOT + i, true);
      if (!it) return;
      items.push(it);
      if (this.begun) it.step(this.time, true);
    });
    this.parts.set(slot, items);
    const there = () => items.filter((i) => !i.gone);
    return {
      get things() {
        return there();
      },
      find: (which) => there().find((i) => i.name === which) ?? there().find((i) => this.matches(i, which)),
      drop: () => {
        for (const it of items) this.lose(it);
        if (this.parts.get(slot) === items) this.parts.delete(slot);
      },
    };
  }
  record() {
    const it = new Recorder(this);
    this.recorders.add(it);
    return {
      stop: () => {
        this.recorders.delete(it);
        return it.stop();
      },
    };
  }
  ghost(run: string): Stop {
    const all = readRun(run);
    if (all.length < 2) return () => {};
    const n = ++this.ghostCount;
    const ghost = new Ghost(this, n, all, this.clockNow || this.time);
    ghost.see(this.clockNow);
    this.ghosts.set(n, ghost);
    this.face.join(ghost);
    return () => {
      if (this.ghosts.delete(n)) this.face.leave(ghost);
    };
  }
  spawn(it: NewThing): Thing {
    if (!this.begun) return this.add(it);
    const seat = this.shared.room?.me.seat ?? 0;
    const file = this.asFile(it, `z${seat}${(this.counter++).toString(36)}${Math.floor((this.time * 1000) % 46656).toString(36)}`.slice(0, 12));
    if (this.items.filter((i) => i.number < 0).length >= 300) console.warn('[world] There are 300 things that were put by code. Take some out with drop().');
    this.shared.set(`s.${file.id}`, file);
    return this.place(file, -1)!;
  }
  private asFile(it: NewThing, id: string): ThingFile {
    const at = this.where(it.at);
    const { world, findings } = readWorld({ format: 'zwo.world', version: 1, things: [{ ...it, id: it.id ?? id, at }] }, this.pieces);
    this.found(findings);
    const file = world.things[0];
    if (!file) throw new Error(findings[0] ? findings[0].message.en : 'That is not a thing.');
    if (!this.pieces[file.piece]) throw new Error(`There is no "${file.piece}" yet. A model is there after its line: await world.model('${file.piece.slice(3)}.glb');`);
    // In code, what has a body falls, but if it is said that it does not.
    if (it.still === undefined && this.pieces[file.piece]?.body && !file.does) return { ...file, still: false };
    return file;
  }

  // ---- values of the world

  get(name: string, other?: number): number;
  get(name: string, other: string): string;
  get(name: string, other: boolean): boolean;
  get<T extends Value>(name: string, other: T): T;
  get(name: string, other: Value = 0): Value {
    const is = this.shared.get<Value>(`w.${name}`);
    let more: number | null = null;
    for (const who of this.adders.get(name) ?? []) {
      const n = this.shared.get(`a.${name} ${who}`);
      if (typeof n === 'number') more = (more ?? 0) + n;
    }
    return more === null ? (is ?? other) : more + (typeof is === 'number' ? is : 0);
  }
  private addsTo(name: string, who: string) {
    const all = this.adders.get(name) ?? new Set();
    this.adders.set(name, all.add(who));
    this.turned_.add(name);
  }
  /** Values that may be other ones now are looked at once in a step: what is written in more than one place is told once. */
  private values() {
    for (const name of [...this.turned_]) {
      this.turned_.delete(name);
      const is = this.get(name, null as Value);
      const text = JSON.stringify(is);
      if (this.toldOf.get(name) === text) continue;
      this.toldOf.set(name, text);
      for (const e of [...this.ears]) if (e.event === 'value' && e.which === name) this.heardBy(() => (e.hear as (v: unknown) => void)(is ?? undefined));
      this.points_();
    }
  }
  set(name: string, value: Value | undefined) {
    if (!this.begun && this.get(name, null as Value) !== null) return;
    for (const who of this.adders.get(name) ?? []) if (this.shared.get(`a.${name} ${who}`) !== undefined) this.shared.set(`a.${name} ${who}`, undefined);
    this.shared.set(`w.${name}`, value);
    this.turned_.add(name);
  }

  // ---- what is heard

  on(event: string, a: unknown, b?: unknown): Stop {
    const [which, hear] = typeof a === 'function' ? [null, a] : [a as Which, b];
    const it: Hearing = { event, which, hear: hear as Hearing['hear'] };
    // Where it was written, for the console to say it if nothing can ever come of it.
    if (typeof which === 'string' && ABOUT.has(event)) it.line = new Error(`on('${event}', '${which}')`);
    this.ears.add(it);
    if (['press', 'touch', 'enter', 'exit'].includes(event)) for (const item of this.items) if (!item.gone) this.watch(item);
    return () => {
      this.ears.delete(it);
    };
  }
  fire<E extends keyof WorldEvents>(event: E, about: Item | null, ...given: Parameters<WorldEvents[E]>) {
    for (const e of [...this.ears])
      if (e.event === event && (e.which === null || (about && this.matches(about, e.which)))) this.heardBy(() => (e.hear as (...all: unknown[]) => void)(...given));
  }
  /** Each picture, for whoever draws. */
  frame(seconds: number) {
    for (const it of this.ghosts.values()) it.see(this.clockNow);
    for (const e of this.ears) if (e.event === 'frame') this.heardBy(() => (e.hear as (s: number) => void)(seconds));
  }
  /** Runs what somebody wrote. What breaks in it is told, and holds nothing back here. */
  heardBy(does: () => unknown) {
    this.hearing++;
    try {
      const it = does();
      if (it instanceof Promise) it.catch((e) => broke(e));
    } catch (e) {
      broke(e);
    } finally {
      this.hearing--;
    }
  }
  each(seconds: number, does: () => void): Stop {
    const every = Math.max(STEP, seconds);
    const t: Timer = { every, from: 0, last: Math.floor(this.time / every), does, host: true };
    this.timers.add(t);
    return () => {
      this.timers.delete(t);
    };
  }
  after(seconds: number, does: () => void): Stop {
    const it = { at: this.time + Math.max(0, seconds), does };
    this.later.push(it);
    return () => {
      const i = this.later.indexOf(it);
      if (i >= 0) this.later.splice(i, 1);
    };
  }
  wait(seconds: number): Promise<void> {
    return new Promise((done) => this.after(seconds, done));
  }
  rounds(how: RoundsHow | Rules = {}): Rounds {
    if (isRules(how)) {
      const { rules, findings } = readRulesOf(how, this.given, this.items.some((i) => !!i.what.finish));
      this.found(findings);
      if (rules) this.ruleBy(rules);
    }
    if (this.ruled) {
      if (!isRules(how) && Object.keys(how).length) this.wrong({ pt: 'Este mundo já tem regras, e a ronda é a delas: rounds() sem nada dá a mesma.', en: 'This world has rules already, and the round is theirs: rounds() with nothing in it gives the same one.' });
      return this.ruled;
    }
    const it = new WorldRounds(this, `r.${this.rounds_.length}`, how as RoundsHow);
    this.rounds_.push(it);
    return it;
  }
  /** The rules of this game are these from now on. */
  private ruleBy(rules: Rules | undefined) {
    const { ruled } = this;
    if (!rules) {
      if (!ruled) return;
      this.ruled = null;
      this.rounds_ = this.rounds_.filter((r) => r !== ruled);
      this.lists(null);
      this.clockTo(null);
      if (this.me.isOut) this.me.back();
      if (this.isHost) this.shared.set(ruled.key, undefined);
      this.teamed();
    } else if (ruled) {
      ruled.plan(rules);
      if (this.begun && this.isHost) ruled.again();
    } else {
      this.ruled = new WorldRounds(this, 'r.m', rules);
      this.rounds_.push(this.ruled);
    }
  }
  bot(how: { id?: string; name?: string; at: Where; turn?: number; look?: Partial<PersonLook> | string; says?: Words; plays?: boolean }): Bot {
    const id = how.id ? `bot-${how.id.slice(0, 20)}` : `bot${++this.botCount}`;
    const had = this.bots.get(id);
    if (had) return had;
    const at = this.above(this.where(how.at));
    const bot = new Robot(this, id, (how.name ?? 'Bot').slice(0, 24), how.says ? this.words(how.says) : undefined);
    if (how.look) bot.look_ = typeof how.look === 'string' ? readLook(how.look, bot.look_) : { ...bot.look_, ...how.look };
    bot.home = { at, turn: how.turn ?? 0 };
    bot.plays = !!how.plays;
    this.enter(bot);
    this.bots.set(id, bot);
    Object.assign(bot.seen, { x: at[0], y: at[1], z: at[2], turn: how.turn ?? 0 });
    bot.wear({ l: writeLook(bot.look_), ...this.shared.get<Kept>(`b.${id}`) });
    if (this.isHost) {
      this.stand(bot);
      bot.walker!.put({ x: at[0], y: at[1], z: at[2] }, how.turn ?? 0);
      bot.settle();
    } else bot.hear(this.shared.get(`m.${id}`));
    bot.told(this.shared.get(`g.${id}`));
    return bot;
  }

  async model(file: string, how?: ModelHow): Promise<Piece> {
    const piece = await this.modelOf(file, how);
    this.pieces[piece.id] = piece;
    const mine = this.waiting.filter((w) => w.file.piece === piece.id);
    this.waiting = this.waiting.filter((w) => w.file.piece !== piece.id);
    for (const { file: it, number } of mine) {
      // Its options can be read only now.
      const { world, findings } = readWorld({ format: 'zwo.world', version: 1, things: [it] }, this.pieces);
      this.found(findings);
      const item = world.things[0] && this.place(world.things[0], number);
      if (item && this.begun) item.step(this.time, true);
    }
    return piece;
  }
  height(x: number, z: number): number {
    return this.land ? heightOf(this.land, x, z) : 0;
  }
  ground(x: number, z: number): Ground | null {
    return this.file.land ? groundOf(this.file.land, x, z) : null;
  }
  /** What somebody walks on here: for the sound of a step and for the dust. */
  walkedOn(at: Three): Ground | 'wood' | 'water' {
    const water = this.waterAt(at);
    if (water !== null && water > at.y + 0.05) return 'water';
    const hit = this.physics.ray({ x: at.x, y: at.y + 0.3, z: at.z }, DOWN, 0.6, SOLID);
    const it = hit && this.bodies.get(hit.body);
    return it ? (it.model.group === 'land' ? 'stone' : 'wood') : (this.ground(at.x, at.z) ?? 'stone');
  }

  // ---- what comes from the others

  private crowd() {
    const { shared, me } = this;
    const { room } = shared;
    if (!room) {
      for (const who of [...this.all_.values()]) if (!who.isMe && !who.isBot) this.depart(who);
      return;
    }
    if (me.id !== room.me.id) {
      // Their place in the room is another name for the same person.
      this.all_.delete(me.id);
      (me as { id: string }).id = room.me.id;
      this.all_.set(me.id, me);
    }
    me.name = room.me.name;
    me.color = room.me.color;
    const here = new Set(room.players.map((p) => p.id));
    for (const who of [...this.all_.values()])
      if (!who.isMe && !who.isBot && !here.has(who.id)) {
        this.gone_.push(who);
        this.depart(who);
      }
    for (const p of room.players) {
      if (p.isMe) continue;
      const who = this.all_.get(p.id) ?? this.enter(new Somebody(this, p.id, p.name, p.color));
      who.name = p.name;
      who.color = p.color;
      who.away = p.away;
    }
    for (const bot of this.bots.values()) bot.leads(this.isHost);
    const decides = room.host?.id ?? null;
    if (decides !== this.decides) {
      this.decides = decides;
      // The one that was asked may be gone.
      if (decides) for (const it of [...this.claims.keys()]) this.wants(it);
    }
    if (shared.watching) me.stop();
    this.list();
    if (this.rulesList) this.points_();
    this.face.change(me);
  }
  private theirs(id: string, key: string, value: unknown) {
    const who = this.all_.get(id);
    if (!who) return;
    if (key === 'm') who.hear(value);
    else if (key === 'p') who.wear(value);
    else if (key === 'b') this.loose.hear(id, value);
    else if (key === 'd') this.riding.hear(id, value);
  }
  private stateOf(key: string, value: unknown) {
    const dot = key.indexOf('.');
    const [kind, id] = dot < 0 ? [key, ''] : [key.slice(0, dot), key.slice(dot + 1)];
    const it = this.named.get(id);
    switch (kind) {
      case 't':
        if (it) this.takenIs(it, value);
        break;
      case 'c':
        // A new round has it whole again, however long it would have been gone.
        if (it && value === undefined && it.fell !== undefined) {
          it.fell = undefined;
          this.live.add(it);
        }
        if (it && typeof value === 'number' && it.fell !== value) {
          it.fell = value;
          this.live.add(it);
          if (Math.abs(value - this.time) < 1) this.face.sound('pop', { at: it.at, pitch: 0.6 });
        }
        break;
      case 'o':
        if (it && (value === undefined || (Array.isArray(value) && value.length === 4 && value.every((n) => typeof n === 'number' && isFinite(n)))) && JSON.stringify(it.door) !== JSON.stringify(value)) this.doorIs(it, value as Door | undefined);
        break;
      case 'x': {
        const said = value === undefined ? {} : readChanged(value);
        if (!it || !said) break;
        if (said.u) this.lose(it);
        else if (JSON.stringify(said) !== JSON.stringify(it.changed)) {
          it.apply(said);
          this.live.add(it);
        }
        break;
      }
      case 'sea':
        this.tideIs(value);
        break;
      case 's':
        if (value === undefined) {
          this.waiting = this.waiting.filter((w) => w.file.id !== id);
          if (it && it.number < 0) this.lose(it);
        } else if (!it) {
          const { world } = readWorld({ format: 'zwo.world', version: 1, things: [value] }, this.pieces);
          if (world.things[0]?.id === id) this.place(world.things[0], -1);
        }
        break;
      case 'l':
        if (it) this.loose.rest(it, value);
        break;
      case 'd':
        if (it) this.riding.left_(it, value);
        break;
      case 'gone':
        this.bitsAre(value);
        break;
      case 'w':
        this.turned_.add(id);
        break;
      case 'a': {
        const cut = id.lastIndexOf(' ');
        if (cut > 0) this.addsTo(id.slice(0, cut), id.slice(cut + 1));
        break;
      }
      case 'r':
        this.rounds_.find((r) => r.key === key)?.hear(value);
        break;
      case 'b':
        this.bots.get(id)?.wear(value);
        break;
      case 'g':
        this.bots.get(id)?.told(value);
        break;
      case 'm':
        if (!this.isHost) this.all_.get(id)?.hear(value);
        break;
      case 'clock':
        this.clockTo(typeof value === 'number' ? value : null);
        break;
      case 'podium':
        this.podiumIs(value);
        break;
      case 'arrow':
        this.arrowIs('all', value);
        break;
      case 'music':
        if (Array.isArray(value) && typeof value[0] === 'string') this.face.music(value[0], num(value[1]) || 0.5);
        else this.face.music(null, 0);
        break;
      case 'sky':
        this.skyIs(value ? readWorld({ format: 'zwo.world', version: 1, sky: value }).world.sky : this.file.sky);
        break;
      case 'list': {
        const v = value as { by?: unknown; order?: unknown } | undefined;
        this.listed = v && typeof v.by === 'string' ? { by: v.by, order: v.order === 'less' ? 'less' : 'more' } : null;
        this.list();
      }
    }
  }
  private takenIs(it: Item, value: unknown) {
    const { claims, shared } = this;
    if (!Array.isArray(value)) {
      if (it.taken && !this.claims.has(it) && !this.bitOf(it)) it.taken = null;
      return;
    }
    const [by, at] = value as [unknown, unknown];
    if (typeof by !== 'string' || typeof at !== 'number') return;
    const claim = claims.get(it);
    // This person touched it: it is theirs, or somebody else was there before them.
    claims.delete(it);
    if (claim) {
      if (by === shared.me) this.gotIt(it, claim);
    } else if (by !== shared.me && !it.taken && Math.abs(at - this.time) < 1.5) {
      this.face.sound('coin', { at: it.at, loud: 0.5 });
      this.face.puff('sparkle', [it.is.x, it.is.y + 0.5, it.is.z], { color: it.file.color ?? it.model.color, much: 0.7 });
    }
    it.taken = { by, at };
    this.live.add(it);
  }
  private goneBits: Uint8Array = new Uint8Array(0);
  private bitOf(it: Item) {
    return it.number >= 0 && !!((this.goneBits[it.number >> 3] ?? 0) & (1 << (it.number & 7)));
  }
  private bitsAre(value: unknown) {
    this.goneBits = typeof value === 'string' ? bitsOf(value, this.counted) : new Uint8Array(0);
    for (const it of this.items) {
      if (it.number < 0 || !it.what.take) continue;
      if (this.bitOf(it)) {
        it.taken ??= { by: '', at: -1e9 };
        this.live.add(it);
      } else if (it.taken?.by === '') {
        it.taken = null;
        this.live.add(it);
      }
    }
  }
  /** Everything that was taken is there again, and what fell stands: for another round. With rules, doors are shut too. */
  renew() {
    this.shared.set('gone', undefined);
    for (const key of Object.keys(this.shared.all())) if (/^[tc]\./.test(key) || (this.ruled && key.startsWith('o.'))) this.shared.set(key, undefined);
    for (const it of this.items) if (it.taken) [it.taken, it.fades] = [null, 0.1];
    if (!this.ruled) return;
    this.riding.home();
    // A ball is in the middle again, and a crate in its place.
    for (const it of this.loose.all) if (it.number >= 0 && !it.held && Math.hypot(it.is.x - it.base.x, it.is.y - it.base.y, it.is.z - it.base.z) > 0.3) this.loose.thrown(it, { x: it.base.x, y: it.base.y + 0.05, z: it.base.z }, { x: 0, y: 0, z: 0 });
  }

  /** Something that happened on another phone. All of it is somebody else's word. */
  private told_(from: string, what: unknown) {
    if (!Array.isArray(what)) return;
    const [kind, a, b, c, d] = what as unknown[];
    const who = typeof a === 'string' ? this.all_.get(a) : undefined;
    const theirs = who && (who.id === from || (who.isBot && this.shared.room?.host?.id === from));
    switch (kind) {
      case 'a':
        if (who && (who.isMe || (who.isBot && this.isHost))) this.done(who, b, (what as unknown[]).slice(3));
        break;
      case 't':
        if (this.isHost && typeof a === 'string' && typeof b === 'number' && isFinite(b)) this.grant(from, a, b);
        break;
      case 's':
        if (who && typeof b === 'string') this.face.say(who, b.slice(0, 80));
        break;
      case 'm':
        if (theirs && MOVES.has(b as Move)) this.face.play(who, b as Move);
        break;
      case 'o':
        if (theirs && MOODS.has(b as Mood)) this.face.mood(who, b as Mood);
        break;
      case 'p':
        if (PUFFS.has(a as Puff) && isPlace(b)) this.face.puff(a as Puff, b, puffHow(c));
        break;
      case 'n':
        if (typeof a === 'string' && a.length < 200) this.face.sound(a, soundHow(b));
        break;
      case 'q': {
        const it = typeof a === 'string' && this.named.get(a);
        if (it) this.shakeItem(it, false);
        break;
      }
      case 'w': {
        const words = (v: unknown) => (typeof v === 'string' ? v : isBoth(v) ? this.words(v) : '').slice(0, 140);
        const much = typeof d === 'number' && isFinite(d) ? d : 3;
        if (a === 'title') this.face.title(words(b), words(c), Math.min(20, much));
        else if (a === 'message') this.face.message(words(b), Math.min(20, much));
        else if (a === 'arrow') this.arrowIs('mine', b);
        else if (a === 'count' && much > this.time && much < this.time + 60) this.countTo(much);
      }
    }
  }
  /** Something that another phone does to somebody that this one moves. */
  private done(who: Somebody, what: unknown, given: unknown[]) {
    const [a, b] = given;
    const n = (v: unknown, or: number) => (typeof v === 'number' && isFinite(v) ? v : or);
    if (what === 'set' && typeof a === 'string') who.set(a.slice(0, 40), b === null ? undefined : (b as Value));
    else if (what === 'add' && typeof a === 'string') who.add(a.slice(0, 40), n(b, 1));
    else if (what === 'put' && isPlace(a)) who.put(a, b === null ? undefined : n(b, 0));
    else if (what === 'carry' && isPlace(a)) who.carry(a, Math.min(20, Math.max(0.1, n(b, 1.2))), Math.min(60, Math.max(0, n(given[2], 1.5))));
    else if (what === 'lift') who.lifted();
    else if (what === 'home') who.home_();
    else if (what === 'dive') who.dive();
    else if (what === 'tumble') who.tumble(Math.min(5, Math.max(0.2, n(a, 0.9))));
    else if (what === 'push' && isPlace(a)) who.push(a.map((v) => Math.min(80, Math.max(-80, v))) as V3);
    else if (what === 'hold' && typeof a === 'string') who.hold(a);
    else if (what === 'drop') who.drop();
    else if (what === 'out') who.out();
    else if (what === 'back') who.back();
    else if (what === 'again') who.again();
    else if (what === 'fast' || what === 'high' || what === 'size') who[what] = n(a, 1);
    else if (what === 'look' && typeof a === 'string') who.look = readLook(a, who.look);
  }

  /**
   * The file of the world is another one, because somebody is making it now. What is the same goes on as it was, what is not
   * takes its new place, and everybody stays where they are. The Studio says it to the phones on its table; a game that is
   * played never hears of it.
   */
  async become(next: WorldFile): Promise<void> {
    for (const id of new Set(next.things.map((t) => t.piece))) {
      if (this.pieces[id] || !id.startsWith('my.')) continue;
      const piece = await this.modelOf(`${id.slice(3)}.glb`).catch(() => null);
      if (piece) this.pieces[id] = { ...piece, id };
    }
    const was = this.file;
    const alike = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
    this.file = next;
    this.landIs(was.land, next.land);

    // Those of the file, and those that the code of the game put beside them: these keep their place after the others.
    const ours = this.numbered.slice(0, was.things.length).filter((it): it is Item => !!it && !it.gone);
    const added = this.numbered.slice(was.things.length);
    const before = this.numbered.map((it) => it?.id);
    this.waiting = this.waiting.filter((w) => w.number >= was.things.length).map((w) => ({ ...w, number: w.number - was.things.length + next.things.length }));
    this.numbered.length = 0;
    const known = new Map(ours.map((it) => [it.id, it]));
    const wanted = new Map(next.things.map((t) => [t.id, t]));
    for (const it of ours)
      if (!alike(it.file, wanted.get(it.id))) {
        known.delete(it.id);
        this.lose(it);
        this.items.splice(this.items.indexOf(it), 1);
      }
    next.things.forEach((t, i) => {
      const it = known.get(t.id);
      if (it) this.numbered[(it.number = i)] = it;
      else this.place(t, i);
    });
    // What is laid has its number from its place, and keeps it.
    added.forEach((it, i) => it && (this.numbered[it.laid ? it.number : (it.number = next.things.length + i)] = it));
    // What was taken for good is known by its number: when the numbers are others, all of it is there again.
    if (this.numbered.some((it, i) => before[i] !== undefined && before[i] !== it?.id)) this.renew();
    if (!alike(was.sky, next.sky)) this.skyIs({ ...next.sky });
    if (!alike(was.rules, next.rules)) this.ruleBy(next.rules);
    this.points_();
  }
  private landIs(was: Land | null, is: Land | null) {
    const { physics } = this;
    if (!was && !is) return;
    const shaped = !!was && !!is && was.side === is.side && was.cells === is.cells && was.water === is.water && was.beyond === is.beyond;
    if (shaped && was.heights.every((h, i) => h === is.heights[i]) && was.paint.every((k, i) => k === is.paint[i])) {
      this.file = { ...this.file, land: was };
      return;
    }
    if (shaped) {
      was.heights.set(is.heights);
      was.paint.set(is.paint);
      this.file = { ...this.file, land: was };
      resurface(was, [0, 0, was.cells, was.cells]);
    } else this.land = is && surface(is);
    if (this.earth >= 0) physics.drop(this.earth);
    this.earth = this.land ? physics.land(this.land.side, this.land.cells, this.land.heights) : -1;
    // Whoever has the ground over them now stands on it.
    const w = this.me.walker;
    if (w && this.land) {
      const high = heightOf(this.land, w.at.x, w.at.z);
      if (w.at.y < high) w.put({ x: w.at.x, y: high + 0.02, z: w.at.z });
    }
    this.face.land(shaped);
  }

  joins(room: Room) {
    const had = new Map(this.toldOf);
    this.shared.join(room);
    if (this.begun) this.known(had);
    // Each one has a place of their own to begin at.
    if (!this.begun && !this.shared.watching) this.again(this.me);
  }
  close() {
    if (this.closed) return;
    this.closed = true;
    this.shared.leave();
    this.ears.clear();
    this.timers.clear();
    this.later.length = 0;
  }
}

const DEG = 180 / Math.PI;
/** The steps of a podium: how far aside, how wide and how high of a round pad, and their colour. */
const PLACES: readonly [aside: number, wide: number, high: number, color: string][] = [[0, 0.56, 2.1, 'sun'], [-1.5, 0.5, 1.35, 'bone'], [1.5, 0.5, 0.85, 'clay']];
/** As many phrases as fit beside a thumb. */
const SAID = 6;
/** Where one sits in a piece, by the names that its places have. */
const SEATS = ['seat', 'left', 'right', 'middle'];
const DOWN = { x: 0, y: -1, z: 0 };
const STRAIGHT = { x: 0, y: 0, z: 0, w: 1 };
const STILL: Wish = { x: 0, z: 0, jump: false };
const STILL_CAMERA: Camera = { follow() {}, side() {}, above() {}, first() {}, still() {}, path: () => Promise.resolve(), shake() {}, wet() {}, look() {} };
const ACTS: Record<string, Both> = {
  ride: { pt: 'Entrar', en: 'Get in' },
  leave: { pt: 'Sair', en: 'Get out' },
  sit: { pt: 'Sentar', en: 'Sit' },
  stand: { pt: 'Levantar', en: 'Get up' },
  press: { pt: 'Tocar', en: 'Press' },
  throw: { pt: 'Atirar', en: 'Throw' },
  talk: { pt: 'Falar', en: 'Talk' },
  help: { pt: 'Dar a mão', en: 'Give a hand' },
};
const MOVES = new Set<Move>(['wave', 'cheer', 'dance', 'clap', 'point', 'laugh', 'cry', 'bow', 'sleep', 'throw', 'kick', 'push']);
const MOODS = new Set<Mood>(['calm', 'happy', 'shout', 'sad', 'wow']);
const PUFFS = new Set<Puff>(['dust', 'splash', 'sparkle', 'confetti', 'smoke', 'leaves', 'ring', 'hit', 'petals', 'bubbles', 'birds', 'wind']);

const num = (v: unknown) => (typeof v === 'number' && isFinite(v) ? v : 0);
/** Something that is counted, whoever wrote it: what is no number is none. */
export const countOf = (v: unknown) => (typeof v === 'string' ? Number(v) || 0 : typeof v === 'boolean' ? Number(v) : num(v));
const isPlace = (v: unknown): v is V3 => Array.isArray(v) && v.length === 3 && v.every((n) => typeof n === 'number' && Math.abs(n) < 1e4);
const isBoth = (v: unknown): v is Both => typeof v === 'object' && v !== null && typeof (v as Both).pt === 'string' && typeof (v as Both).en === 'string';
const puffHow = (v: unknown) => {
  const { color, much, way } = (typeof v === 'object' && v !== null ? v : {}) as Record<string, unknown>;
  return { color: typeof color === 'string' ? color.slice(0, 20) : undefined, much: Math.min(4, Math.max(0, num(much) || 1)), way: isPlace(way) ? way : undefined };
};
const soundHow = (v: unknown) => {
  const { at, near, loud, pitch } = (typeof v === 'object' && v !== null ? v : {}) as Record<string, unknown>;
  return { at: isPlace(at) ? at : undefined, near: num(near) || undefined, loud: Math.min(2, num(loud) || 1), pitch: Math.min(4, Math.max(0.25, num(pitch) || 1)) };
};
/** One bit for each thing. */
function bitsOf(text: string | undefined, many: number): Uint8Array {
  const out = new Uint8Array(Math.ceil(many / 8));
  try {
    const raw = atob(text ?? '');
    for (let i = 0; i < Math.min(raw.length, out.length); i++) out[i] = raw.charCodeAt(i);
  } catch {
    // Somebody else's word, and it was not a list.
  }
  return out;
}
const lettersOf = (bits: Uint8Array) => btoa(String.fromCharCode(...bits));
/** `1:02.4` */
export const clockOf = (seconds: number) => `${Math.floor(seconds / 60)}:${(seconds % 60).toFixed(1).padStart(4, '0')}`;
/** A script that breaks is told as any other error, and the world goes on. */
function broke(error: unknown) {
  setTimeout(() => {
    throw error;
  });
}
