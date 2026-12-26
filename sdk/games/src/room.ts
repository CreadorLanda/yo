// A room, as the game sees it. The app says who is there and what each one did (section 6.2 of docs/tech/creators.md);
// this keeps the last of all of it, and says what this phone does, joined into one message for each frame.
import { SEATS } from './colors';
import { hearing } from './ears';
import { carried, hint, json, now } from './hint';
import { join, type Op } from './ops';
import { track, type Track } from './smooth';
import { turnsOf } from './turns';
import type { EndReason, Get, Myself, Player, Room, RoomEvents, Smooth } from './types';

export type Someone = { id: string; name: string; avatar?: string; look?: string; seat: number | null };
type Values = Record<string, unknown>;
export type Here = {
  me: string;
  people: Someone[];
  host: string | null;
  state: Values;
  mine: Record<string, Values>;
  /** What the random numbers come from. */
  seed: number;
  /** The time of the room now, in ms. */
  clock: number;
};
/** A player, with what the room itself keeps of them. */
type Person = { -readonly [it in keyof Myself]: Myself[it] } & { own: Map<string, unknown>; tracks: Map<string, Track> };

const enum Most {
  /** Of a message, as JSON. */
  Message = 16384,
  /** Of all that one player sets of their own, names included. */
  Own = 8192,
  /** What was set here may be on its way to the app for this long, in ms. */
  OnItsWay = 1000,
  /** Messages that came before the game was listening. */
  Unheard = 256,
}

const keep = (all: Map<string, unknown>, key: string, value: unknown) =>
  value === null || value === undefined ? all.delete(key) : all.set(key, value);

/** A number from 0 up to 1, the same on every phone for the same words. */
function numberOf(words: string): number {
  let h = 2166136261;
  for (const letter of words) h = Math.imul(h ^ letter.charCodeAt(0), 16777619);
  h = Math.imul(h ^ (h >>> 15), h | 1);
  h ^= h + Math.imul(h ^ (h >>> 7), h | 61);
  return ((h ^ (h >>> 14)) >>> 0) / 2 ** 32;
}

export function roomOf(here: Here, post: (ops: Op[]) => void, go: () => void) {
  const people = new Map<string, Person>();
  const state = new Map<string, unknown>();
  /** Each value as it is now, in JSON, to not say the same twice. */
  const said = new Map<string, string>();
  /** What this phone last set under each name, and when. */
  const wrote = new Map<string, [text: string, at: number]>();
  const ears = hearing();
  const unheard: [Player, unknown][] = [];
  const box: Op[] = [];
  let players: Person[] = [];
  let watchers: Person[] = [];
  let me: Person;
  let host: Person | null = null;
  let over = false;
  let zero = 0;
  let seed = 0;
  let latest = 0;
  let drawn = 0;
  let turns: ReturnType<typeof turnsOf> | undefined;

  const fire: <E extends keyof RoomEvents>(event: E, ...given: Parameters<RoomEvents[E]>) => number | undefined = ears.tell;
  const sort = () => {
    const all = [...people.values()];
    players = all.filter((p) => !p.watching).sort((a, b) => a.seat! - b.seat!);
    watchers = all.filter((p) => p.watching);
  };

  const person = (id: string): Person => {
    const own = new Map<string, unknown>();
    // Who they are and where they sit is put in by whoever makes one.
    const it = {
      id,
      own,
      tracks: new Map(),
      get watching() {
        return it.seat === null;
      },
      get color() {
        return it.watching ? '#889' : SEATS[it.seat! % 8];
      },
      get isMe() {
        return it === me;
      },
      get isHost() {
        return it === host;
      },
      get: ((key: string, other?: unknown) => own.get(key) ?? other) as Get,
      set(key, value) {
        if (it === me) write('mine', key, value);
        else hint('Only room.me can be set.');
      },
    } as Person;
    people.set(id, it);
    return it;
  };

  // ---- what this phone does

  const may = (what: string) => {
    if (!over && !me.watching) return true;
    hint(`${what} did nothing: ${over ? 'this room is over' : 'you are watching'}.`);
  };
  const flush = () => box.length && post(box.splice(0));
  /** What a frame does goes together, at the end of it. */
  const put = (op: Op) => {
    if (!box.length) queueMicrotask(flush);
    join(box, op);
  };
  /** Something of the room, or of this player. It is seen here at once, and by the others when it gets there. */
  const write = (kind: 'set' | 'mine', key: string, value: unknown) => {
    const where = `room.${kind === 'set' ? '' : 'me.'}set("${key}", …)`;
    // Of what is yours, what is left by the rest.
    const most = kind === 'set' ? Most.Message : Most.Own - json([...me.own].filter((it) => it[0] !== key)).length - key.length;
    const text = may(where) && carried(value, most, where);
    if (!text || said.get(kind + key) === text) return;
    said.set(kind + key, text);
    // A copy: what the game goes on changing is not what was said.
    const copy: unknown = JSON.parse(text);
    const all = kind === 'set' ? state : me.own;
    keep(all, key, copy);
    if (kind === 'set') wrote.set(key, [text, now()]);
    put(copy === null ? [kind, key] : [kind, key, copy]);
    // Told when the game is done with what it is doing, so that it finds everything it was setting.
    queueMicrotask(() => {
      if (kind === 'set') fire('state', key, all.get(key), me);
      else fire('player', me, key, all.get(key));
      turns?.peek();
    });
  };

  // ---- what the app says

  const lead = (id?: string | null) => {
    const next = people.get(id!) ?? null;
    if (next === host) return;
    host = next;
    fire('host', next);
  };
  const arrive = ({ id, name, avatar: avatarUrl, look, seat }: Someone) => {
    const was = people.get(id);
    const it = was ?? person(id);
    const { seat: from, away } = it;
    const other = it.name !== name || it.avatarUrl !== avatarUrl || it.look !== look;
    Object.assign(it, { name, avatarUrl, look, seat, away: false });
    sort();
    if (!was) fire('join', it);
    else {
      if (from !== seat) fire('seat', it);
      if (other) fire('person', it);
    }
    if (away) fire('away', it);
  };
  /** `fell`: it is only their network, and their seat is kept for them. */
  const depart = (id: string, fell?: boolean) => {
    const it = people.get(id);
    if (!it || it === me) return;
    if (fell) {
      it.away = true;
      fire('away', it);
      return;
    }
    people.delete(id);
    sort();
    fire('leave', it);
    if (host === it) lead(players[0]?.id);
  };
  const setBy = (key: string, value: unknown, by?: Person) => {
    const text = json(value ?? null);
    const last = said.get(`set${key}`);
    const [mine, at] = wrote.get(key) ?? [];
    // The app tells which one stands when two crossed. It may not have heard yet of the last that this phone set.
    if (last === text || (by === me && mine !== text && now() - at! < Most.OnItsWay)) return;
    said.set(`set${key}`, text);
    keep(state, key, value);
    fire('state', key, state.get(key), by ?? null);
  };
  const ownOf = (it: Person | undefined, key: string, value: unknown) => {
    if (!it || it === me) return;
    keep(it.own, key, value);
    if (it.own.has(key)) it.tracks.get(key)?.push(value, now());
    else it.tracks.delete(key);
    fire('player', it, key, it.own.get(key));
  };
  /** What there is now, against what there was: what is gone goes, and what is different is told. */
  const against = (was: Map<string, unknown>, is: Values | undefined = {}, tell: (key: string, value: unknown) => void) => {
    for (const key of [...was.keys()]) if (!(key in is)) tell(key, null);
    for (const key in is) if (json(was.get(key)) !== json(is[key])) tell(key, is[key]);
  };
  /** All of it, on coming in and after the network fell. */
  const settle = ({ people: all, clock, state: values, mine, host: first, me: id, seed: luck }: Here) => {
    zero = clock - now();
    // Two halves of a room that lost each other may each have gone on. When they meet, one of them moves to the other's.
    // The clock of another room may be behind.
    if (seed !== luck) latest = 0;
    seed = luck;
    for (const it of [...people.keys()]) if (!all.some((p) => p.id === it)) depart(it);
    all.forEach(arrive);
    // The first time nobody is `me` yet, and what this player had comes back too. After that it is known better here.
    for (const it of people.values()) against(it.own, mine[it.id], (key, value) => ownOf(it, key, value));
    me = people.get(id) ?? me;
    against(state, values, setBy);
    lead(first);
  };
  const end = (why: EndReason) => {
    if (over) return;
    over = true;
    fire('end', why);
  };
  const does: { [event: string]: (a: never, b: never, c: never) => void } = {
    here: settle,
    in: arrive,
    out: depart,
    seat(id: string, seat: number | null) {
      const it = people.get(id);
      if (it) arrive({ ...it, id, avatar: it.avatarUrl, seat });
    },
    host: lead,
    msg(id: string, data: unknown) {
      const from = people.get(id);
      if (from && !fire('message', from, data) && unheard.length < Most.Unheard) unheard.push([from, data]);
    },
    clock(time: number) {
      zero = time - now();
    },
    set: (key: string, value: unknown, by: string) => setBy(key, value, people.get(by)),
    mine: (id: string, key: string, value: unknown) => ownOf(people.get(id), key, value),
    back: (how: { missed: boolean }) => fire('back', how),
    slow: () => hint('Dropped: at most 60 messages a second. See room.me.set.'),
    end,
  };

  settle(here);

  const room: Room = {
    get me() {
      return me;
    },
    get players() {
      return players;
    },
    get watchers() {
      return watchers;
    },
    get host() {
      return host;
    },
    get isHost() {
      return host === me;
    },
    on(event, hear) {
      // Nothing that was sent is lost for having come before the game was ready for it.
      if (event === 'message') queueMicrotask(() => unheard.splice(0).forEach((it) => fire('message', ...it)));
      return ears.on(event, hear);
    },
    send(data, { to, fast } = {}) {
      const text = may('room.send') && carried(data, Most.Message, 'room.send');
      const only = to && ([] as Player[]).concat(to as Player).map((p) => p.id);
      if (text) put(['msg', JSON.parse(text), { to: only, fast }]);
    },
    set: (key, value) => write('set', key, value),
    get: ((key: string, other?: unknown) => state.get(key) ?? other) as Get,
    all: () => Object.fromEntries(state),
    smooth: ((player: Player, key: string, other?: Smooth) => {
      const { own, tracks } = player as Person;
      const value = own.get(key);
      if (player === me || value === undefined) return value ?? other;
      let it = tracks.get(key);
      if (!it) tracks.set(key, (it = track(value, now())));
      return it.read(now());
    }) as Room['smooth'],
    time: () => (latest = Math.max(latest, now() + zero)),
    random: (name) => numberOf(`${seed} ${name ?? `#${drawn++}`}`),
    turns: () => (turns ??= turnsOf(room, (player) => fire('turn', player))),
    leave() {
      if (over) return;
      flush();
      end('left');
      go();
    },
  };
  return {
    room,
    over: () => over,
    /** What the app says, in order. */
    hear(events: unknown[][]) {
      for (const [kind, ...given] of events) {
        const act = does[kind as string] as ((...all: unknown[]) => void) | undefined;
        if (act && !over) act(...given);
      }
      if (!over) turns?.peek();
    },
  };
}
