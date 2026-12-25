/**
 * A room where a web game is played with friends (docs/tech/creators.md, section
 * 6). Every phone runs this file, and so does the Studio of the command line. It
 * takes what the game asks and what the other phones say, and tells the game
 * what happened. Pure: the network, the clock and luck are given to it.
 *
 * - What a player says goes to everybody in one numbered line, so each phone
 *   knows by itself what it lacks, and asks for it.
 * - What is kept is the same on every phone once they heard the same lines,
 *   whatever the order they came in: the last one written wins.
 * - The host is whoever sits in the lowest seat, of those who are here. Its
 *   clock is the right one, it lets in whoever arrives, and it answers for those
 *   who are gone. Nothing is kept there alone, so another one can go on.
 * - Whoever watches has no voice. They are given what they need without asking.
 *
 * Every packet is somebody else's word. It is read in room-packet.ts, a player's
 * own things are only taken from that player, all that grows has a limit, and
 * whoever shouts is not heard.
 */
import { cells, type Cells, type Written } from './room-cells';
import { roomClock } from './room-clock';
import { isKey, isShallow, readPacket, writePacket, type Ask, type Beat, type Give, type Mark, type Packet, type RoomId, type Row, type Run, type Said } from './room-packet';

export type RoomPerson = { id: string; name: string; avatar?: string; seat: number | null };

/** `who` is the address of a phone on the wire. It is not the id that a game sees. */
export type RoomWire = {
  /** To everybody, or to some. `fast`: it may be lost, and is not to wait for anything. */
  send(data: string, how: { to?: string[]; fast?: boolean }): void;
  /** Goes out and comes in again, for whoever watches and lost something: they cannot ask for it. */
  again?(): void;
};

/** What a game hears (6.2). */
export type RoomEvent =
  | ['here', { seat: number | null; me: string; people: RoomPerson[]; host: string | null; state: Record<string, unknown>; mine: Record<string, Record<string, unknown>>; seed: number; clock: number }]
  | ['in', RoomPerson]
  | ['out', id: string]
  | ['seat', id: string, seat: number | null]
  | ['host', id: string | null]
  | ['msg', id: string, data: unknown]
  | ['set', key: string]
  | ['set', key: string, value: unknown, id: string | null]
  | ['mine', id: string, key: string]
  | ['mine', id: string, key: string, value: unknown]
  | ['clock', time: number]
  | ['back', { missed: boolean }]
  | ['slow']
  | ['end', why: RoomEnd];
export type RoomEnd = 'left' | 'closed' | 'removed' | 'lost';

/** The room as it is now, for whoever draws it around the game. */
export type RoomLook = {
  /** `coming`: on the way in. `fallen`: the wire is down, or this phone is catching up. */
  stage: 'coming' | 'in' | 'fallen' | 'over';
  host: string | null;
  /** Everybody of the room but this phone, and whether they are here. */
  people: (RoomPerson & { who: string; here: boolean })[];
  state: Record<string, unknown>;
  mine: Record<string, Record<string, unknown>>;
  time: number;
};

export type RoomCore = {
  /** The wire is open, or open again. Say first who is already there, with `arrived`. */
  open(): void;
  /** The wire is down. Until `open`, nothing is heard and nothing is lost of what the game says. */
  fell(): void;
  /** Somebody came to the wire, for the first time or again. */
  arrived(who: string, person: RoomPerson): void;
  /** `forGood`: they got up, and it was not their network. */
  left(who: string, forGood?: boolean): void;
  seated(who: string, seat: number | null): void;
  /** A packet, already opened with the key. */
  hear(who: string, data: string): void;
  /** What the game asked (6.2). */
  do(ops: unknown): void;
  /** Called 20 times a second. */
  tick(): void;
  close(why: RoomEnd): void;
  look(): RoomLook;
};

/** A message, as JSON, and what is kept under one name. */
export const MESSAGE_MOST = 16 * 1024;
/** What everybody shares, as JSON, and what each player has of their own. */
export const STATE_MOST = 64 * 1024;
export const OWN_MOST = 8 * 1024;
const NAMES_MOST = 1024;
/** Several may fill it at once, each with room left as far as they knew. */
const SLACK = 2;

/** Messages from one game: this many at once, and this many a second after that. */
const AT_ONCE = 120;
const A_SECOND = 60;
/** Packets a second, and letters. */
const PACKETS = 20;
const LETTERS = 64 * 1024;
const LETTERS_AT_ONCE = 4 * LETTERS;
/** What waits to be sent while the wire is down, or because there is too much of it. */
const WAITING_MOST = 256;
const WAITING_SIZE = 256 * 1024;
/** A packet is closed at this size, or with the first thing in it. */
const PACKET_FULL = 12 * 1024;
const PACKET_MOST = 24 * 1024;
/** The whole of a room, with what was said while somebody was away. */
const GIVE_MOST = 1024 * 1024;

/** What is remembered of each player's line. */
const LOG_MOST = 256;
const LOG_SIZE = 64 * 1024;
const AHEAD_MOST = 512;

/** What another phone may send before it is no longer heard. A network that comes back brings many at once. */
const HEARD = { packets: 40, packetsAtOnce: 400, letters: 128 * 1024, lettersAtOnce: 1536 * 1024 };
const NONSENSE_COSTS = 20;
/** What comes from a phone that nobody said is there yet. */
const EARLY = { packets: 200, letters: 256 * 1024, waits: 4000 };
const PHONES_MOST = 40;

/** A player says that they are here this often. One who said nothing for longer has fallen. */
const BEAT = 1000;
const SILENT = 5000;
/** Whoever watches says nothing, and a blink of their network is not told. */
const BLINK = 2000;
/** What was said from a seat is heard for this long after it was given up. */
const ON_ITS_WAY = 3000;
/** Something that is missing may still be on its way. Then it is asked for, and in the end nobody waits for it. */
const PATIENCE = 700;
const ASK_EVERY = 900;
const GIVE_UP = 9000;
/** Nobody who has the room answers for this long: there is no room yet. */
const ALONE_AFTER = 2500;
const OFFER_WAITS = 700;
const AGAIN_AFTER = 4000;
const AGAIN_EVERY = 15_000;
/** A name that changes all the time is written in the line only this often, and goes fast in between. */
const HOT = 400;
const FAST_MOST = 1000;
const LOOSE_FOR = 5000;
/** A time that has not come: honest clocks are never this far apart, and nobody could write over it. */
const AHEAD = 5000;
const TAKEN_OUT_FOR = 60_000;
/** How long before somebody left they may have stopped hearing. */
const DEAF_BEFORE = 30_000;
const GONE_FOR = 60_000;
/** The clock is told to the game again when it is this far from what the game thinks. */
const OFF_BY = 8;

type Peer = {
  person: RoomPerson;
  /** On the wire, since when it is so or not, and whether they got up from the table. */
  wired: boolean;
  since: number;
  gone: boolean;
  /** The last sign of life. */
  heard: number;
  /** Until when they had a seat: what they said from it may still be on its way. */
  satUntil: number;
  /** They have the room, and they know that they lack something of it. */
  ready: boolean;
  torn: boolean;
  /** They are in another room, which was born when nobody could hear anybody. */
  apart: boolean;
  /** The game knows that they are here. */
  told: boolean;
  ping: readonly [ping: number, at: number] | null;
  /** They watch and have just arrived: they are to be given the room. */
  owed: number | null;
  /** When they left the wire, if they were on it before. */
  before: number | null;
  gaveAt: number;
  asks: number;
  /** When they were asked for something large. */
  askedAt: number;
  packets: number;
  letters: number;
  countedAt: number;
  muted: boolean;
};

type Logged = { said: Said; size: number; at: number; to?: readonly string[] };
/** The line of one player, as it was heard. */
type Voice = {
  life: number;
  /** They said themselves that this is their life. */
  sure: boolean;
  /** The last number heard with nothing missing before it, and the last there is. */
  got: number;
  top: number;
  /** The game heard what was said up to here, whatever `got` went back to since. */
  told: number;
  log: Logged[];
  size: number;
  /** What came before its turn. */
  ahead: Map<number, Logged>;
  missing: number | null;
  askedAt: number;
  asks: number;
  asked: string | null;
  /** The last of the fast ones. */
  turn: number;
  /** How many times in a row the sum of what is their own was another. */
  off: number;
};

type Pen = { kind: 's' | 'o'; key: string; firmAt: number; due: boolean; queued: boolean };
type Out = { size: number } & ({ said: Said; to?: string[] } | { pen: Pen });

const isSame = (a: RoomId | null, b: RoomId | null) => a === b || (!!a && !!b && a[0] === b[0] && a[1] === b[1]);
const isOlder = (a: RoomId, b: RoomId | null) => !b || a[0] < b[0] || (a[0] === b[0] && a[1] < b[1]);
const round = (v: number) => Math.round(v * 10) / 10;

/** The time of day, from a clock that nobody sets while a room is on. */
const steady = (() => {
  if (typeof performance === 'undefined') return Date.now;
  const from = Date.now() - performance.now();
  return () => from + performance.now();
})();

export function roomCore({ me, wire, tell, now = steady, random = Math.random }: {
  me: { who: string; person: RoomPerson };
  wire: RoomWire;
  tell(events: readonly RoomEvent[]): void;
  now?(): number;
  random?(): number;
}): RoomCore {
  const self = me.who;
  const mine: RoomPerson = { ...me.person };
  const clock = roomClock(now);
  const shared = cells({ size: STATE_MOST * SLACK, keys: NAMES_MOST * SLACK });
  const owns = new Map<string, Cells>();
  const peers = new Map<string, Peer>();
  const voices = new Map<string, Voice>();

  let stage: 'outside' | 'in' | 'over' = 'outside';
  /** Null inside, too, for whoever watches a table where nobody plays. */
  let room: RoomId | null = null;
  /** Each life of a phone in a room has a higher number than the last one. */
  let life = Math.floor(now());
  const reborn = () => {
    life = Math.max(Math.floor(now()), life + 1);
    voices.set(self, newVoice(life));
  };
  let openedAt: number | null = null;
  let fellAt: number | null = null;
  /** Coming back after a fall: since when, what the host had heard by then, and whether something was lost for good. */
  let back: { since: number; has?: Record<string, Mark>; missed: boolean } | null = null;
  /** A room from somebody who is not in the lowest seat, in case nothing better comes. */
  let offer: { from: string; give: Give; trip: number | null; at: number } | null = null;
  /** Something of the shared state may be wrong here, and is asked for again. */
  let torn: { since: number; from: string | null } | null = null;
  let mendAt = -Infinity;
  let mendWait = 1000;
  /** How many times in a row the host's sum was another, and it had not heard all that this phone said. */
  let differs = 0;
  let unheard = 0;
  let host: string | null = null;
  let askedAt = -Infinity;
  let againAt = -Infinity;
  /** The latest time that anything was written at. */
  let last = 0;

  const news: RoomEvent[] = [];
  const say = () => {
    if (news.length) tell(news.splice(0));
  };

  // ── who is here ───────────────────────────────────────────────────────────

  const idOf = (who: string): string | null => (who === self ? mine.id : (peers.get(who)?.person.id ?? null));
  const isHere = (p: Peer, t: number): boolean =>
    !p.gone && (p.person.seat === null ? p.wired || t - p.since < BLINK : t - p.heard < SILENT);
  /** Nobody is here to say what is theirs. */
  const isAbsent = (who: string, t: number): boolean => {
    const p = peers.get(who);
    return who === self ? mine.seat === null : !(p && p.person.seat !== null && isHere(p, t));
  };
  /** Fallen, a phone knows nothing new of the others: they are where they were. */
  const lately = (t: number) => Math.min(t, fellAt ?? t);
  /** Those who play, are here and have the room, from the lowest seat. The first of them is the host. */
  const players = (t: number, except?: string): string[] => {
    const list: [seat: number, who: string][] = [];
    if (mine.seat !== null && stage === 'in' && room && !back && (fellAt === null || t - fellAt < SILENT)) list.push([mine.seat, self]);
    for (const [who, p] of peers) if (p.person.seat !== null && p.ready && !p.apart && isHere(p, lately(t))) list.push([p.person.seat, who]);
    return list
      .filter(([, who]) => who !== except)
      .sort(([a, x], [b, y]) => a - b || (x < y ? -1 : 1))
      .map(([, who]) => who);
  };
  /** The other phones on the wire that may speak. */
  const speakers = () => [...peers].filter(([, p]) => p.wired && !p.gone && p.person.seat !== null).map(([who]) => who);

  const ownOf = (who: string): Cells => {
    let own = owns.get(who);
    if (!own) owns.set(who, (own = cells({ size: OWN_MOST * SLACK, keys: NAMES_MOST })));
    return own;
  };

  const lookAround = (t: number) => {
    if (stage !== 'in' || back) return;
    if (fellAt === null)
      for (const [who, p] of peers) {
        const is = isHere(p, t);
        if (is === p.told) continue;
        p.told = is;
        news.push(is ? ['in', { ...p.person }] : ['out', p.person.id]);
        // A game may have let go of what was theirs when they left.
        if (is) for (const [key, value] of ownOf(who).live()) news.push(['mine', p.person.id, key, value]);
      }
    const next = players(t)[0] ?? null;
    if (next === host) return;
    host = next;
    if (next === self) clock.keep();
    else clock.anew();
    news.push(['host', next && idOf(next)]);
  };

  // ── what goes out ─────────────────────────────────────────────────────────

  const send = (packet: Omit<Packet, 'life'>, how: { to?: string[]; fast?: boolean } = {}) => {
    if (mine.seat === null || openedAt === null || fellAt !== null) return;
    wire.send(writePacket({ life, ...packet }), how);
  };

  const waiting: Out[] = [];
  let waitingSize = 0;
  /** Fast messages since the last packet. */
  let quick: { said: Said; to?: string[] }[] = [];
  const pens = new Map<string, Pen>();
  let turn = 0;
  let beatAt = -Infinity;
  let words = AT_ONCE;
  let packets = 2;
  let letters = LETTERS_AT_ONCE;
  let filledAt = now();
  let lineLast = false;
  let droppedAt = -Infinity;
  /** Names that somebody else changed a moment ago: the game may not know it yet. */
  const crossed = new Map<string, number>();
  let gameOff = 0;

  const refill = (t: number) => {
    const s = Math.max(0, t - filledAt) / 1000;
    filledAt = t;
    words = Math.min(AT_ONCE, words + s * A_SECOND);
    packets = Math.min(4, packets + s * PACKETS);
    letters = Math.min(LETTERS_AT_ONCE, letters + s * LETTERS);
  };
  const tooMuch = (t: number) => {
    if (t - droppedAt > 5000) news.push(['slow']);
    droppedAt = t;
  };

  const newVoice = (of: number, got = 0, told = got): Voice => ({
    life: of,
    sure: false,
    got,
    top: got,
    told,
    log: [],
    size: 0,
    ahead: new Map(),
    missing: null,
    askedAt: -Infinity,
    asks: 0,
    asked: null,
    turn: 0,
    off: 0,
  });
  voices.set(self, newVoice(life));

  const remember = (v: Voice, x: Logged) => {
    v.got++;
    v.top = Math.max(v.top, v.got);
    v.log.push(x);
    v.size += x.size;
    while (v.log.length > LOG_MOST || (v.size > LOG_SIZE && v.log.length > 1)) v.size -= v.log.shift()!.size;
  };
  const forget = (v: Voice, got: number) => {
    v.got = got;
    v.top = Math.max(v.top, got);
    v.told = Math.max(v.told, got);
    v.log = [];
    v.size = 0;
    for (const n of v.ahead.keys()) if (n <= got) v.ahead.delete(n);
  };

  /** What a pen has still to say, unless somebody wrote over it since. */
  const writing = ({ kind, key }: Pen): Written | undefined => {
    const w = (kind === 's' ? shared : ownOf(self)).loose(key);
    return w?.by === self ? w : undefined;
  };
  const written = ({ kind, key }: Pen, w: Written): Said => (w.text === undefined ? [kind, key, w.n] : [kind, key, w.n, w.value]);

  const queue = (out: Out) => {
    waiting.push(out);
    waitingSize += out.size;
  };
  const dip = (pen: Pen) => {
    pen.queued = true;
    queue({ pen, size: 0 });
  };

  const flushFast = (t: number, beat: Beat | undefined) => {
    const said = quick.filter((m) => !m.to).map((m) => m.said);
    for (const pen of pens.values()) {
      if (!pen.due || pen.queued) continue;
      const w = writing(pen);
      if ((w?.text?.length ?? 0) > FAST_MOST) continue;
      pen.due = false;
      if (w) said.push(written(pen, w));
    }
    if (said.length || beat) {
      send({ ...(said.length && { fast: { turn: ++turn, said } }), ...(beat && { beat }) }, { fast: true });
      packets--;
    }
    for (const m of quick)
      if (m.to) {
        send({ fast: { turn: ++turn, said: [m.said] } }, { to: m.to, fast: true });
        packets--;
      }
    quick = [];
  };

  const flushLine = (t: number) => {
    const v = voices.get(self)!;
    const batch: Logged[] = [];
    let size = 0;
    while (waiting.length) {
      const next = waiting[0];
      let x: Logged;
      if ('pen' in next) {
        const w = writing(next.pen);
        x = { said: w ? written(next.pen, w) : 0, size: (w?.text?.length ?? 0) + next.pen.key.length + 24, at: t };
        if (batch.length && size + x.size > PACKET_FULL) break;
        next.pen.queued = next.pen.due = false;
        next.pen.firmAt = t;
        // It goes in the line now, so it is as firm here as it will be there.
        if (w) (next.pen.kind === 's' ? shared : ownOf(self)).put(next.pen.key, w, true, t);
        waiting.shift();
        if (!w) continue;
      } else {
        x = { said: next.said, size: next.size, at: t, to: next.to };
        if (batch.length && size + x.size > PACKET_FULL) break;
        waiting.shift();
        waitingSize -= next.size;
      }
      batch.push(x);
      size += x.size;
      if (batch.length >= 200) break;
    }
    if (!batch.length) return;
    const first = v.got + 1;
    for (const x of batch) remember(v, x);
    letters -= size;
    const some = new Set(batch.flatMap((x) => x.to ?? []));
    const heardBy = (who?: string) => batch.map((x) => (x.to && !(who && x.to.includes(who)) ? 0 : x.said));
    if (!batch.some((x) => x.to)) {
      send({ line: { first, said: heardBy() } });
      packets--;
      return;
    }
    // What is for some goes to them alone, and the others are told that there was something.
    for (const who of some) send({ line: { first, said: heardBy(who) } }, { to: [who] });
    const rest = [...peers].filter(([who, p]) => p.wired && !some.has(who)).map(([who]) => who);
    if (rest.length) send({ line: { first, said: heardBy() } }, { to: rest });
    packets -= some.size + (rest.length ? 1 : 0);
  };

  const beatOf = (t: number): Beat => {
    const beat: Beat = { room: room!, top: voices.get(self)!.got, own: ownOf(self).sum(), ping: round(t) };
    if (torn) beat.torn = 1;
    if (players(t)[0] === self) {
      beat.time = round(clock.read());
      beat.sum = shared.sum();
      beat.has = counts(t);
      beat.echo = Object.fromEntries([...peers].flatMap(([who, p]) => (p.ping && isHere(p, t) ? [[who, [p.ping[0], round(t - p.ping[1])] as const]] : [])));
    }
    return beat;
  };

  const flush = (t: number) => {
    refill(t);
    if (mine.seat === null || !room) return;
    for (const [name, pen] of pens) {
      if (pen.queued || t - pen.firmAt < HOT) continue;
      if (writing(pen)) dip(pen);
      else pens.delete(name);
    }
    const beat = !back && t - beatAt >= BEAT;
    const fast = beat || quick.length > 0 || [...pens.values()].some((pen) => pen.due && !pen.queued);
    const line = waiting.length > 0 && letters > 0 && !back;
    if (packets < 1) return;
    // With one packet left they take turns.
    const both = packets >= 2;
    if (fast && (both || !line || lineLast)) {
      if (beat) beatAt = t;
      flushFast(t, beat ? beatOf(t) : undefined);
      lineLast = false;
      if (!both) return;
    }
    if (line) {
      flushLine(t);
      lineLast = true;
    }
  };

  // ── what the game does ────────────────────────────────────────────────────

  const toOthers = (ids: unknown): string[] | undefined => {
    if (!Array.isArray(ids)) return undefined;
    return [...peers].filter(([, p]) => ids.includes(p.person.id)).map(([who]) => who);
  };

  const message = (data: unknown, how: unknown, t: number) => {
    const text = JSON.stringify(data ?? null);
    const { to: ids, fast } = (typeof how === 'object' && how !== null ? how : {}) as { to?: unknown; fast?: unknown };
    const to = toOthers(ids);
    if (to && !to.length) return;
    const room4 = fast ? quick.length < 32 : waiting.length < WAITING_MOST && waitingSize + text.length < WAITING_SIZE;
    if (text.length > MESSAGE_MOST || !isShallow(data) || words < 1 || !room4) {
      tooMuch(t);
      return;
    }
    words--;
    const said: Said = to ? ['m', data ?? null, 1] : ['m', data ?? null];
    if (fast) quick.push({ said, to });
    else queue({ said, to, size: text.length + 8 });
  };

  /** The value under a name, told to the game: it changed, or the game is wrong about it. */
  const show = (key: string) => {
    const w = shared.get(key);
    news.push(w?.text === undefined ? ['set', key] : ['set', key, w.value, idOf(w.by)]);
  };
  const showOwn = (who: string, key: string) => {
    const id = idOf(who);
    if (id === null || (who !== self && !peers.get(who)?.told)) return;
    const w = ownOf(who).get(key);
    news.push(w?.text === undefined ? ['mine', id, key] : ['mine', id, key, w.value]);
  };

  const put = (kind: 's' | 'o', key: unknown, gone: boolean, value: unknown, t: number) => {
    if (!isKey(key)) return;
    const into = kind === 's' ? shared : ownOf(self);
    const text = gone ? undefined : JSON.stringify(value ?? null);
    const was = into.get(key);
    if (was?.text === text) return;
    if ((text?.length ?? 0) > MESSAGE_MOST || !isShallow(value) || !into.fits(key, text, kind === 's' ? STATE_MOST : OWN_MOST)) {
      tooMuch(t);
      if (kind === 's') show(key);
      else showOwn(self, key);
      return;
    }
    last = Math.max(last + 1, Math.floor(clock.read()));
    into.put(key, { n: last, by: self, text, value: value ?? null }, false, t);
    const name = kind + key;
    let pen = pens.get(name);
    if (!pen) pens.set(name, (pen = { kind, key, firmAt: -Infinity, due: false, queued: false }));
    pen.due = true;
    if (!pen.queued && t - pen.firmAt >= HOT) dip(pen);
    // The game wrote this without knowing of the other value, which will reach it after: it is told which one stands.
    if (kind === 's' && t - (crossed.get(key) ?? -Infinity) < 1000) show(key);
  };

  // ── what the others say ───────────────────────────────────────────────────

  /** How far each one was heard, and the sum of what is theirs for those who are not here to say it. */
  const counts = (t: number): Record<string, Mark> =>
    Object.fromEntries([...voices].flatMap(([who, v]): [string, Mark][] => (v.got ? [[who, isAbsent(who, t) ? [v.life, v.got, ownOf(who).sum()] : [v.life, v.got]]] : [])));

  const tear = (t: number) => {
    torn ??= { since: t, from: null };
  };
  /** Something of what was said will never be heard here. */
  const missed = (t: number) => {
    tear(t);
    if (back) back.missed = true;
    else news.push(['back', { missed: true }]);
  };

  const write = (kind: 's' | 'o', who: string, key: string, n: number, gone: boolean, value: unknown, firm: boolean, t: number) => {
    const time = clock.read();
    if (n > time + AHEAD) {
      // Close to the edge, another phone may have let it in.
      if (firm && n < time + 2 * AHEAD) tear(t);
      return;
    }
    const text = gone ? undefined : JSON.stringify(value);
    if ((text?.length ?? 0) > MESSAGE_MOST) return;
    last = Math.max(last, n);
    const how = (kind === 's' ? shared : ownOf(who)).put(key, { n, by: who, text, value }, firm, t);
    if (how === 'full' && firm) tear(t);
    if (how !== 'new') return;
    if (kind === 's') {
      crossed.set(key, t);
      show(key);
    } else showOwn(who, key);
  };

  const apply = (who: string, said: Said, firm: boolean, t: number) => {
    if (said === 0) return;
    if (said[0] === 'm') {
      const id = idOf(who);
      if (id !== null) news.push(['msg', id, said[1]]);
    } else write(said[0], who, said[1], said[2], said.length < 4, said[3], firm, t);
  };

  const next = (who: string, v: Voice, x: Logged, t: number) => {
    remember(v, x);
    if (v.got > v.told || (x.said !== 0 && x.said[0] !== 'm')) apply(who, x.said, true, t);
    v.told = Math.max(v.told, v.got);
  };
  /** What came before its turn, as far as there is nothing missing. */
  const release = (who: string, v: Voice, t: number) => {
    for (let x = v.ahead.get(v.got + 1); x; x = v.ahead.get(v.got + 1)) next(who, v, x, t);
    // Some of it may have come another way.
    for (const n of v.ahead.keys()) if (n <= v.got) v.ahead.delete(n);
    if (v.got >= v.top) {
      v.missing = null;
      v.asks = 0;
    }
  };

  const hearLine = (who: string, v: Voice, first: number, said: readonly Said[], size: number, t: number) => {
    const end = first + said.length - 1;
    v.top = Math.max(v.top, end);
    if (end <= v.got) return;
    if (stage === 'in' && first <= v.got + 1) said.slice(v.got + 1 - first).forEach((s, i) => next(who, v, { said: s, size: i ? 0 : size, at: t }, t));
    else if (v.ahead.size < AHEAD_MOST) said.forEach((s, i) => v.ahead.set(first + i, { said: s, size: i ? 0 : size, at: t }));
    if (stage === 'in') release(who, v, t);
  };

  /** Goes on from the next thing that is there, or from the end. */
  const skip = (who: string, v: Voice, t: number) => {
    const from = v.ahead.size ? Math.min(...v.ahead.keys()) : v.top + 1;
    forget(v, from - 1);
    v.asks = 0;
    v.off = 2;
    missed(t);
    release(who, v, t);
  };

  /** The voice of a player in this life of theirs, as they say it or as somebody else does. Null for what comes late from an earlier one. */
  const voiceOf = (who: string, of: number, themselves: boolean): Voice | null => {
    let v = voices.get(who);
    if (v?.life !== of) {
      // Nobody knows better than they do which one it is.
      if (v && of < v.life && (v.sure || !themselves)) return null;
      voices.set(who, (v = newVoice(of)));
    }
    v.sure ||= themselves;
    return v;
  };

  const hearRun = (from: string, [who, of, first, said]: Run, t: number, whole = false) => {
    if (who === self) return;
    const p = peers.get(who);
    const known = voices.get(who);
    const alive = !!p && isHere(p, t);
    // Their own word. That of another only when they are not here to say it, did not when they were asked,
    // or to whoever watches, who cannot ask.
    if (from !== who && alive && ((!whole && known?.asked !== from) || (known && known.life !== of))) return;
    const v = voiceOf(who, of, from === who);
    if (!v) return;
    if (first > v.got + 1) {
      forget(v, first - 1);
      v.off = 2;
      missed(t);
    }
    hearLine(who, v, first, said, said.length * 16, t);
    // Nobody knows more than that of somebody who is gone.
    if (!alive && v.got < v.top && v.asked === from && v.asks > 2) skip(who, v, t);
  };

  // ── coming in, coming back, and putting right ─────────────────────────────

  const toRows = (from: Cells): Row[] => from.firm().map(([key, w]): Row => (w.text === undefined ? [key, w.n, w.by] : [key, w.n, w.by, w.value]));
  const fromRows = (rows: readonly Row[], by?: string): [string, Written][] => {
    const most = clock.read() + 2 * AHEAD;
    return rows.flatMap((r): [string, Written][] => {
      const text = r.length > 3 ? JSON.stringify(r[3]) : undefined;
      if (r[1] > most || (text?.length ?? 0) > MESSAGE_MOST) return [];
      last = Math.max(last, r[1]);
      return [[r[0], { n: r[1], by: by ?? r[2], text, value: r[3] }]];
    });
  };

  const here = (t: number) => {
    for (const p of peers.values()) p.told = isHere(p, lately(t));
    host = players(t)[0] ?? null;
    if (host === self) clock.keep();
    else clock.anew();
    const people = [mine, ...[...peers.values()].filter((p) => p.told).map((p) => p.person)];
    const kept: Record<string, Record<string, unknown>> = {};
    for (const [who, own] of owns) {
      const id = idOf(who);
      if (id !== null && (who === self || peers.get(who)?.told) && !own.empty()) kept[id] = Object.fromEntries(own.live());
    }
    gameOff = clock.gap();
    news.push([
      'here',
      { seat: mine.seat, me: mine.id, people: people.map((p) => ({ ...p })), host: host && idOf(host), state: Object.fromEntries(shared.live()), mine: kept, seed: room?.[1] ?? 0, clock: clock.read() },
    ]);
  };

  /** Nobody has a room, so this phone makes one. Whoever watches is given it. */
  const begin = (t: number) => {
    room = [Math.floor(t), 1 + Math.floor(random() * 0x7ffffffe)];
    clock.set(0);
    stage = 'in';
    for (const p of peers.values()) if (p.person.seat === null && p.wired) p.owed = t;
    here(t);
  };

  /** Takes the whole of a room from whoever has it. */
  const enter = (g: Give, trip: number | null, t: number) => {
    const anew = stage !== 'in' || !isSame(g.room, room);
    let kept: [string, unknown][] = [];
    if (anew) {
      if (room) {
        // From one room to another: what is this player's own goes along, and the rest stays behind.
        if (mine.seat !== null) kept = ownOf(self).live();
        voices.clear();
        reborn();
        waiting.length = waitingSize = 0;
        pens.clear();
        owns.clear();
        shared.loosen(() => true);
        for (const p of peers.values()) p.apart = false;
      }
      last = 0;
      room = g.room;
      clock.set(g.time! + (trip ?? 0) / 2, trip === null ? 500 : trip / 2 + 1);
    }
    stage = 'in';
    torn = null;
    shared.swap(fromRows(g.shared!));
    for (const who of new Set([...owns.keys(), ...Object.keys(g.own ?? {})]))
      if (who !== self || mine.seat === null || (anew && !kept.length)) ownOf(who).swap(fromRows(g.own?.[who] ?? [], who));
    if (mine.seat === null) quiet(g);
    const heard: [string, Voice][] = [];
    if (mine.seat !== null && (g.has[self]?.[0] ?? 0) >= life && anew) {
      life = g.has[self][0];
      reborn();
    }
    for (const [who, [of, got]] of Object.entries(g.has)) {
      if (who === self) continue;
      let v = voices.get(who);
      const p = peers.get(who);
      // Heard from themselves in another life: that is the one they are in.
      if (v && v.life !== of && v.sure && (of < v.life || (p && isHere(p, t)))) continue;
      if (!v || v.life !== of) voices.set(who, (v = newVoice(of)));
      if (got > v.got) forget(v, got);
      heard.push([who, v]);
    }
    for (const [key, value] of kept) put('o', key, false, value, t);
    if (!anew) {
      replay(g);
      for (const who of owns.keys()) replay(g, who);
    }
    here(t);
    for (const [who, v] of heard) release(who, v, t);
  };

  /** What this phone heard after what they had heard, on top of what they gave: of what is shared, or of one player's own. */
  const replay = (g: Give, own?: string) => {
    for (const [who, v] of voices) {
      if (own !== undefined && who !== own) continue;
      const mark = g.has[who];
      const from = mark && mark[0] === v.life ? mark[1] : 0;
      for (const { said } of v.log.slice(Math.max(0, from - (v.got - v.log.length)))) {
        if (said === 0 || said[0] !== (own === undefined ? 's' : 'o')) continue;
        const text = said.length < 4 ? undefined : JSON.stringify(said[3]);
        (own === undefined ? shared : ownOf(who)).put(said[1], { n: said[2], by: who, text, value: said[3] }, true, 0);
      }
    }
  };

  /** Whoever watches says nothing more. What the room has of what they said before is all there is. */
  const quiet = (g: Give) => {
    unheard = 0;
    const [of, got] = g.has[self] ?? [life, 0];
    voices.set(self, newVoice(of, got));
  };

  const mended = (g: Give, t: number) => {
    torn = null;
    if (mine.seat === null) quiet(g);
    for (const key of shared.changedBy(() => {
      shared.swap(fromRows(g.shared!));
      replay(g);
    })) {
      crossed.set(key, t);
      show(key);
    }
    for (const who of new Set([...owns.keys(), ...Object.keys(g.own ?? {})])) {
      // Each one says what is theirs. For whoever watches it is the host that does, for this phone too.
      if (mine.seat !== null && (who === self || !isAbsent(who, t))) continue;
      const own = ownOf(who);
      for (const key of own.changedBy(() => {
        own.swap(fromRows(g.own?.[who] ?? [], who));
        replay(g, who);
      }))
        showOwn(who, key);
    }
    for (const [who, [of, got]] of Object.entries(g.has)) {
      const v = voices.get(who);
      if (who !== self && v?.life === of) v.top = Math.max(v.top, got);
    }
  };

  const done = (t: number) => {
    const lost = back!.missed;
    back = null;
    beatAt = -Infinity;
    news.push(['back', { missed: lost }]);
    lookAround(t);
  };

  const hasAll = (has: Record<string, Mark>) =>
    Object.entries(has).every(([who, [of, got]]) => {
      const v = voices.get(who);
      return who === self || (!!v && (v.life !== of || v.got >= got));
    });

  /** Whether to leave this room for another. Whoever watches is where people play. */
  const isBetter = (other: RoomId, t: number) => isOlder(other, room) || (mine.seat === null && !players(t).length);

  /** Whoever answers for the room, as far as this phone knows. On the way in, the lowest seat there is. */
  const answers = (t: number): string | undefined => {
    const known = players(t, self).find((who) => peers.get(who)!.wired);
    return known ?? speakers().sort((a, b) => peers.get(a)!.person.seat! - peers.get(b)!.person.seat!)[0];
  };

  const hearGive = (from: string, p: Peer, g: Give, t: number, trip = g.ping === undefined ? null : Math.max(0, t - g.ping)) => {
    const whole = !!g.shared && g.time !== undefined;
    const elsewhere = stage === 'outside' || !room || !isSame(g.room, room);
    if (elsewhere && (!whole || !isBetter(g.room, t))) return;
    // The host may have just arrived too, or fallen. What another one says in its place waits for a moment.
    if (whole && (elsewhere || mine.seat === null) && from !== answers(t) && offer?.from !== from) {
      offer = { from, give: g, trip, at: t };
      return;
    }
    if (whole) offer = null;
    if (elsewhere) {
      const was = back;
      p.ready = true;
      p.apart = false;
      back = null;
      enter(g, trip, t);
      if (was) news.push(['back', { missed: true }]);
      return;
    }
    if (whole && mine.seat === null) {
      // This phone watches. It could not say what it lacks, so it is given everything, and what was said meanwhile.
      const follows = Object.entries(g.has).every(([who, [of, got]]) => {
        const v = voices.get(who);
        const r = g.runs?.find((x) => x[0] === who);
        return who === self || (v?.life === of && (v.got >= got || (!!r && r[1] === of && r[2] <= v.got + 1)));
      });
      if (follows) {
        for (const r of g.runs ?? []) hearRun(from, r, t, true);
        mended(g, t);
      } else {
        back = null;
        enter(g, trip, t);
        back = { since: t, missed: true };
      }
      if (back) done(t);
      return;
    }
    if (whole && torn?.from === from) mended(g, t);
    else if (g.own?.[from]) {
      // Nobody else can say what is theirs.
      const own = ownOf(from);
      for (const key of own.changedBy(() => {
        own.swap(fromRows(g.own![from], from));
        replay(g, from);
      }))
        showOwn(from, key);
      const v = voices.get(from);
      if (v) v.off = 0;
    }
    for (const r of g.runs ?? []) hearRun(from, r, t);
    if (!back || g.time === undefined || from !== answers(t)) return;
    if (trip !== null) clock.measured(g.time, trip);
    back.has = g.has;
    for (const [who, [of, got]] of Object.entries(g.has)) {
      if (who === self) continue;
      const v = voices.get(who) ?? voiceOf(who, of, false)!;
      if (v.life === of) v.top = Math.max(v.top, got);
    }
  };

  /** What was said in a line after a mark, as `to` may hear it. */
  const runOf = (who: string, to: string, mark: Mark | undefined, since = -Infinity): Run | null => {
    const v = voices.get(who);
    if (!v || !v.got) return null;
    const kept = v.got - v.log.length;
    let from = Math.max(mark && mark[0] === v.life ? mark[1] : 0, kept);
    while (from < v.got && v.log[from - kept].at < since) from++;
    // What was for one phone alone is not for the others to know.
    const said = v.log.slice(from - kept).map((x): Said => {
      if (who === self) return x.to && !x.to.includes(to) ? 0 : x.said;
      return x.said !== 0 && x.said[0] === 'm' && x.said[2] ? 0 : x.said;
    });
    return [who, v.life, from + 1, said];
  };
  const allOf = (): Pick<Give, 'shared' | 'own'> => ({
    shared: toRows(shared),
    own: Object.fromEntries([...owns].flatMap(([who, own]) => (own.empty() ? [] : [[who, toRows(own)]]))),
  });

  const answer = (who: string, p: Peer, ask: Ask, t: number) => {
    if (stage !== 'in' || !room || p.asks < 1) return;
    p.asks--;
    const acting = !back && players(t, who)[0] === self;
    const give: Give = { room, ping: ask.ping, has: {} };
    if (ask.want === 'all') {
      // Outside, or in a room that is not to be.
      if (!ask.you) p.ready = false;
      if (back || !(ask.you || acting) || t - p.gaveAt < ASK_EVERY / 2) return;
      p.gaveAt = t;
      Object.assign(give, { time: round(clock.read()), has: counts(t) }, allOf());
    } else if (ask.want === 'own') {
      give.own = { [self]: toRows(ownOf(self)) };
      give.has = { [self]: [life, voices.get(self)!.got] };
    } else {
      const has = ask.has ?? {};
      const whose = ask.you ? Object.keys(has) : acting ? [self, ...[...voices.keys()].filter((v) => v !== who && isAbsent(v, t))] : [self];
      give.runs = whose.flatMap((v) => {
        const r = runOf(v, who, has[v]);
        return r ? [r] : [];
      });
      if (acting && !ask.you) Object.assign(give, { time: round(clock.read()), has: counts(t) });
    }
    send({ give }, { to: [who] });
  };

  /** Gives the room to those who watch and have just arrived. */
  const welcome = (t: number) => {
    if (back || mine.seat === null) return;
    for (const [who, p] of peers) {
      if (p.owed === null) continue;
      if (p.person.seat !== null || !p.wired || t - p.owed > SILENT + 3000) {
        p.owed = null;
        continue;
      }
      if (players(t)[0] !== self) continue;
      p.owed = null;
      p.gaveAt = t;
      const give: Give = { room: room!, time: round(clock.read()), has: counts(t), ...allOf() };
      if (p.before !== null) {
        const since = p.before - DEAF_BEFORE;
        give.runs = [...voices.keys()].flatMap((v) => {
          const r = runOf(v, who, undefined, since);
          return r ? [r] : [];
        });
      }
      send({ give }, { to: [who] });
    }
  };

  const again = (t: number) => {
    if (t - againAt < AGAIN_EVERY) return;
    againAt = t;
    wire.again?.();
  };

  const hearBeat = (who: string, p: Peer, v: Voice, b: Beat, t: number) => {
    p.ready = true;
    p.torn = !!b.torn;
    p.ping = [b.ping, t];
    if (stage !== 'in') return;
    p.apart = !isSame(b.room, room);
    if (p.apart) {
      if (isBetter(b.room, t)) {
        if (mine.seat === null) {
          if (t - (openedAt ?? t) > AGAIN_AFTER) again(t);
        } else if (t - askedAt > ASK_EVERY) {
          askedAt = p.askedAt = t;
          send({ ask: { ping: round(t), you: 1, want: 'all' } }, { to: [who] });
        }
      } else for (const x of peers.values()) if (x.person.seat === null && x.wired && t - x.gaveAt > ALONE_AFTER) x.owed ??= t;
      return;
    }
    v.top = Math.max(v.top, b.top);
    if (v.got === b.top) {
      v.off = b.own === ownOf(who).sum() ? 0 : v.off + 1;
      if (v.off > 1 && !back) {
        if (mine.seat !== null) {
          v.off = 0;
          p.askedAt = t;
          send({ ask: { ping: round(t), you: 1, want: 'own' } }, { to: [who] });
        } else if (v.off > 4) again(t);
      }
    }
    if (b.time === undefined || players(t)[0] !== who) return;
    const echo = b.echo?.[self];
    const trip = echo ? t - echo[0] - echo[1] : -1;
    if (trip >= 0) clock.measured(b.time, trip);
    else clock.glimpsed(b.time);
    let level = true;
    for (const w of new Set([...Object.keys(b.has!), ...voices.keys()])) {
      if (w === self) continue;
      const [of, got, own] = b.has![w] ?? [0, 0];
      const x = voices.get(w);
      const same = (x?.got ?? 0) === got && (!got || x!.life === of);
      if (!same) level = false;
      if (!isAbsent(w, t)) continue;
      // The host answers for whoever is gone. What it did not hear of a line that is over is not in the room.
      const gone = !peers.get(w) || peers.get(w)!.gone || peers.get(w)!.person.seat === null;
      if (x && (same ? own !== undefined && own !== ownOf(w).sum() : gone && (x.life === of ? x.got > got : x.life > of))) {
        x.off++;
        if (x.off < 4) continue;
        if (!same && of) voices.set(w, newVoice(of, got, x.life === of ? x.told : got));
        else if (!same) voices.delete(w);
        x.off = 0;
        tear(t);
      } else if (of) {
        const y = voiceOf(w, of, false);
        if (y) y.top = Math.max(y.top, got);
        if (same && y) y.off = 0;
      }
    }
    if (mine.seat === null) {
      // What this phone said from its seat and never got there is not in the room.
      const [of, got, own] = b.has![self] ?? [0, 0];
      const x = voices.get(self)!;
      unheard = x.got !== got || (got && x.life !== of) || (own !== undefined && own !== ownOf(self).sum()) ? unheard + 1 : 0;
      if (unheard > 4) again(t);
      else if (back && level && !unheard) done(t);
    }
    // With the same lines heard, the same is kept.
    if (level) {
      differs = b.sum === shared.sum() ? 0 : differs + 1;
      if (differs > 1) {
        differs = 0;
        tear(t);
      }
    }
  };
  // ── time goes by ──────────────────────────────────────────────────────────

  /** Nothing better came: the room is as this one says. */
  const consider = (t: number) => {
    if (!offer || t - offer.at < OFFER_WAITS) return;
    const { from, give, trip, at } = offer;
    const p = peers.get(from);
    // Its time went by while it waited.
    if (p) hearGive(from, p, { ...give, time: give.time! + t - at }, t, trip);
    offer = null;
  };

  /** Outside: asks to come in, and makes a room if nobody has one. */
  const knock = (t: number) => {
    const waited = t - openedAt!;
    const others = speakers();
    if (mine.seat === null) {
      if (!others.length && waited > ALONE_AFTER) {
        // A table where nobody plays: there is nothing to see yet.
        stage = 'in';
        here(t);
      } else if (others.length && waited > AGAIN_AFTER) again(t);
      return;
    }
    if (!others.length) {
      begin(t);
      return;
    }
    if (t - askedAt >= ASK_EVERY / 2) {
      askedAt = t;
      send({ ask: { ping: round(t), want: 'all' } }, { to: others });
    }
    const lower = others.some((who) => {
      const p = peers.get(who)!;
      return t - p.heard < SILENT && (p.ready || p.person.seat! < mine.seat! || (p.person.seat === mine.seat && who < self));
    });
    if (waited > ALONE_AFTER && !lower) begin(t);
  };

  /** After a fall: says what was heard, until all that was said meanwhile is here. */
  const comeBack = (t: number) => {
    const waited = t - back!.since;
    const others = speakers();
    if (!others.length) {
      done(t);
      return;
    }
    if (mine.seat === null) {
      if (waited > AGAIN_AFTER) again(t);
      return;
    }
    if (back!.has && hasAll(back!.has)) {
      done(t);
      return;
    }
    if (t - askedAt >= ASK_EVERY) {
      askedAt = t;
      send({ ask: { ping: round(t), has: counts(t) } }, { to: others });
    }
    // Everybody fell, and whoever sits lowest has nobody to ask.
    const lower = others.some((who) => {
      const p = peers.get(who)!;
      return t - p.heard < SILENT && p.heard > back!.since && (p.ready || p.person.seat! < mine.seat!);
    });
    if (waited > ALONE_AFTER && !back!.has && !lower) done(t);
    else if (waited > GIVE_UP) {
      for (const [who, v] of voices) if (who !== self && v.got < v.top) skip(who, v, t);
      done(t);
    }
  };

  const chase = (t: number) => {
    for (const [who, v] of voices) {
      if (who === self) continue;
      if (v.got >= v.top) {
        v.missing = null;
        continue;
      }
      v.missing ??= t;
      const waited = t - v.missing;
      if (waited < PATIENCE && !back) continue;
      if (waited > GIVE_UP) {
        skip(who, v, t);
        continue;
      }
      if (mine.seat === null) {
        if (waited > AGAIN_AFTER) again(t);
        continue;
      }
      if (t - v.askedAt < ASK_EVERY) continue;
      const others = players(t, self);
      const alive = !isAbsent(who, t);
      // First whoever said it, and then the others in turn.
      const to = alive && v.asks % 3 < 2 ? who : others[v.asks % Math.max(1, others.length)];
      if (!to) {
        if (!alive) skip(who, v, t);
        continue;
      }
      v.askedAt = t;
      v.asks++;
      v.asked = to;
      peers.get(to)!.askedAt = t;
      send({ ask: { ping: round(t), you: 1, has: { [who]: [v.life, v.got] } } }, { to: [to] });
    }
  };

  const mend = (t: number) => {
    if (!torn) {
      if (t - mendAt > 30_000) mendWait = 1000;
      return;
    }
    if (back || t - mendAt < mendWait || t - torn.since < PATIENCE) return;
    if (mine.seat === null) {
      again(t);
      return;
    }
    const from = players(t, self).find((who) => !peers.get(who)!.torn);
    if (!from) {
      // Nobody has it whole, and then what the host has is what there is.
      if ((players(t)[0] ?? self) === self) torn = null;
      return;
    }
    mendAt = t;
    mendWait = Math.min(60_000, mendWait * 2);
    torn.from = from;
    peers.get(from)!.askedAt = t;
    send({ ask: { ping: round(t), you: 1, want: 'all' } }, { to: [from] });
  };

  let tidiedAt = -Infinity;
  const tidy = (t: number) => {
    if (t - tidiedAt < 1000) return;
    tidiedAt = t;
    if (stage !== 'in') return;
    const time = clock.read();
    const theirs = (by: string) => by !== self;
    for (const key of shared.loosen(theirs, t - LOOSE_FOR)) show(key);
    shared.sweep(time - TAKEN_OUT_FOR);
    for (const [who, own] of owns) {
      for (const key of own.loosen(theirs, t - LOOSE_FOR)) showOwn(who, key);
      own.sweep(time - TAKEN_OUT_FOR);
    }
    for (const [key, at] of crossed) if (t - at > 1000) crossed.delete(key);
    for (const p of peers.values()) p.asks = Math.min(10, p.asks + 3);
    for (const [who, v] of voices) if (isAbsent(who, t) && t - (peers.get(who)?.heard ?? 0) > GONE_FOR) v.log = [];
    // Those who are long gone make way for others.
    while (owns.size > PHONES_MOST || voices.size > PHONES_MOST) {
      const old = [...new Set([...owns.keys(), ...voices.keys()])].filter((who) => isAbsent(who, t)).sort((a, b) => (peers.get(a)?.heard ?? 0) - (peers.get(b)?.heard ?? 0))[0];
      if (!old) break;
      owns.delete(old);
      voices.delete(old);
      if (!peers.get(old)?.wired) peers.delete(old);
    }
    if (fellAt === null && Math.abs(clock.gap() - gameOff) > OFF_BY) {
      gameOff = clock.gap();
      news.push(['clock', time]);
    }
  };

  // ── listening ─────────────────────────────────────────────────────────────

  let early: { who: string; data: string; at: number }[] = [];
  let earlySize = 0;
  const holdEarly = (who: string, data: string, t: number) => {
    if (early.length && t - early[0].at > EARLY.waits) early = [];
    if (!early.length) earlySize = 0;
    if (early.length >= EARLY.packets || earlySize + data.length > EARLY.letters) return;
    earlySize += data.length;
    early.push({ who, data, at: t });
  };

  const mayHear = (p: Peer, size: number, t: number): boolean => {
    const s = Math.max(0, t - p.countedAt) / 1000;
    p.countedAt = t;
    p.packets = Math.min(HEARD.packetsAtOnce, p.packets + s * HEARD.packets);
    p.letters = Math.min(HEARD.lettersAtOnce, p.letters + s * HEARD.letters);
    if (p.muted) {
      if (p.packets < HEARD.packetsAtOnce / 2 || p.letters < HEARD.lettersAtOnce / 2) return false;
      p.muted = false;
    }
    p.packets--;
    p.letters -= size;
    if (p.packets >= 0 && p.letters >= 0) return true;
    p.muted = true;
    return false;
  };

  const hearEarly = (who: string, p: Peer, t: number) => {
    if (p.person.seat === null || !early.length) return;
    const theirs = early.filter((x) => x.who === who);
    early = early.filter((x) => x.who !== who);
    if (openedAt !== null && fellAt === null) for (const x of theirs) hear(who, p, x.data, t);
  };
  const hear = (who: string, p: Peer, data: string, t: number) => {
    if (!mayHear(p, data.length, t)) return;
    const large = mine.seat === null || t - Math.max(p.askedAt, askedAt) < 10_000;
    const packet = data.length > (large ? GIVE_MOST : PACKET_MOST) ? null : readPacket(data);
    if (!packet) {
      p.packets -= NONSENSE_COSTS;
      return;
    }
    p.heard = t;
    const v = voiceOf(who, packet.life, true);
    if (v) {
      if (packet.line && !p.apart) hearLine(who, v, packet.line.first, packet.line.said, data.length, t);
      if (packet.fast && !p.apart) {
        const newest = packet.fast.turn > v.turn;
        if (newest) v.turn = packet.fast.turn;
        // A value has its time with it, so a late one does no harm. A message would.
        if (stage === 'in') for (const s of packet.fast.said) if (newest || (s !== 0 && s[0] !== 'm')) apply(who, s, false, t);
      }
      if (packet.beat) hearBeat(who, p, v, packet.beat, t);
    }
    if (packet.ask) answer(who, p, packet.ask, t);
    if (packet.give) hearGive(who, p, packet.give, t);
  };

  return {
    open() {
      if (stage === 'over') return;
      const t = now();
      openedAt = t;
      fellAt = null;
      askedAt = -Infinity;
      if (stage === 'in' && room) back = { since: t, missed: back?.missed ?? false };
      for (const p of peers.values()) if (p.wired) p.heard = Math.max(p.heard, t);
      say();
    },
    fell() {
      if (stage !== 'over' && openedAt !== null) fellAt ??= now();
    },
    arrived(who, person) {
      if (who === self || stage === 'over') return;
      const t = now();
      let p = peers.get(who);
      if (!p) {
        if (peers.size >= PHONES_MOST) {
          const old = [...peers].find(([, x]) => !x.wired);
          if (!old) return;
          peers.delete(old[0]);
        }
        p = {
          person, wired: false, since: t, gone: false, heard: t, satUntil: -Infinity, ready: false, torn: false, apart: false, told: false, ping: null, owed: null, before: null,
          gaveAt: -Infinity, asks: 10, askedAt: -Infinity, packets: HEARD.packetsAtOnce, letters: HEARD.lettersAtOnce, countedAt: t, muted: false,
        };
        peers.set(who, p);
      }
      if (!isHere(p, t)) p.ready = false;
      if (p.told && p.person.seat !== person.seat) news.push(['seat', person.id, person.seat]);
      p.person = { ...person };
      p.gone = false;
      // It is said each time they come to the wire, also when nobody noticed that they were away.
      if (p.wired) p.before = t;
      p.wired = true;
      p.since = p.heard = t;
      if (person.seat === null) p.owed = t;
      hearEarly(who, p, t);
      lookAround(t);
      say();
    },
    left(who, forGood = false) {
      const p = peers.get(who);
      if (!p || stage === 'over') return;
      const t = now();
      if (p.wired) {
        p.wired = false;
        p.since = p.before = t;
      }
      if (forGood) p.gone = true;
      lookAround(t);
      say();
    },
    seated(who, seat) {
      if (stage === 'over') return;
      const t = now();
      const person = who === self ? mine : peers.get(who)?.person;
      if (!person || person.seat === seat) return;
      const watched = person.seat === null;
      person.seat = seat;
      if (who === self) {
        if (seat === null) {
          // What was not sent yet never will be, so it never was.
          waiting.length = waitingSize = 0;
          quick = [];
          pens.clear();
          const ours = (by: string) => by === self;
          for (const key of shared.loosen(ours)) show(key);
          for (const key of ownOf(self).loosen(ours)) showOwn(self, key);
        }
        if (watched) {
          reborn();
          // From now on this phone can ask by itself.
          if (stage === 'in' && !room) stage = 'outside';
        }
        askedAt = -Infinity;
      } else {
        const p = peers.get(who)!;
        p.heard = t;
        if (seat === null) p.satUntil = p.since = t;
        else p.owed = null;
        hearEarly(who, p, t);
      }
      if (stage === 'in' && (who === self || peers.get(who)!.told)) news.push(['seat', person.id, seat]);
      lookAround(t);
      say();
    },
    hear(who, data) {
      if (stage === 'over' || openedAt === null || fellAt !== null || typeof data !== 'string') return;
      const t = now();
      const p = peers.get(who);
      // The network may be quicker than the table: they are about to arrive, or to sit.
      if (!p || p.gone || (p.person.seat === null && t - p.satUntil > ON_ITS_WAY)) holdEarly(who, data, t);
      else hear(who, p, data, t);
      lookAround(t);
      say();
    },
    do(ops) {
      if (stage !== 'in' || !Array.isArray(ops)) return;
      const t = now();
      refill(t);
      for (const op of ops.slice(0, NAMES_MOST) as unknown[]) {
        if (!Array.isArray(op)) continue;
        if (mine.seat === null) {
          // Whoever watches writes nothing. A game that did not know it yet hears what is there.
          if (op[0] === 'set' && isKey(op[1])) show(op[1]);
          if (op[0] === 'mine' && isKey(op[1])) showOwn(self, op[1]);
          continue;
        }
        try {
          if (op[0] === 'msg') message(op[1], op[2], t);
          else if (op[0] === 'set') put('s', op[1], op.length < 3, op[2], t);
          else if (op[0] === 'mine') put('o', op[1], op.length < 3, op[2], t);
        } catch {
          // Something that is no JSON, and cannot go to anybody.
        }
      }
      say();
    },
    tick() {
      if (stage === 'over' || openedAt === null) return;
      const t = now();
      if (fellAt === null) {
        consider(t);
        if (stage === 'outside') knock(t);
        else {
          if (back) comeBack(t);
          chase(t);
          mend(t);
          welcome(t);
          flush(t);
        }
      }
      tidy(t);
      lookAround(t);
      say();
    },
    close(why) {
      if (stage === 'over') return;
      stage = 'over';
      news.push(['end', why]);
      say();
    },
    look() {
      const t = now();
      return {
        stage: stage === 'over' ? 'over' : fellAt !== null || back ? 'fallen' : stage === 'in' ? 'in' : 'coming',
        host: host && idOf(host),
        people: [...peers].filter(([, p]) => p.wired || t - p.since < GONE_FOR).map(([who, p]) => ({ ...p.person, who, here: isHere(p, lately(t)) })),
        state: Object.fromEntries(shared.live()),
        mine: Object.fromEntries([...owns].flatMap(([who, own]) => (idOf(who) === null || own.empty() ? [] : [[idOf(who)!, Object.fromEntries(own.live())]]))),
        time: clock.read(),
      };
    },
  };
}
