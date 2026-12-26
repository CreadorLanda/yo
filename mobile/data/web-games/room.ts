/**
 * A room where a web game is played with friends (docs/tech/creators.md, section
 * 6). Every phone runs this file, and so does the Studio of the command line. It
 * takes what the game asks and what the other phones say, and tells the game
 * what happened. Pure: the network, the clock and luck are given to it.
 *
 * - What a player says goes to everybody in one numbered line (room-voice.ts),
 *   so each phone knows by itself what it lacks, and asks for it.
 * - What is kept (room-cells.ts) is the same on every phone once they heard the
 *   same lines, whatever the order they came in: the last one written wins.
 * - The host is whoever sits in the lowest seat, of those who are here. Its
 *   clock is the right one, it lets in whoever arrives, and it answers for those
 *   who are gone. Nothing is kept there alone, so another one can go on.
 * - Whoever watches has no voice. They are given what they need without asking.
 *
 * Every packet is somebody else's word. It is read in room-packet.ts. What is a
 * player's own is only taken from that player, or from the host while they are
 * away. All that grows has a limit, and whoever shouts is not heard.
 */
import { cells, type Cells, type Written } from './room-cells';
import { roomClock, steadily } from './room-clock';
import { BELIEVED, isKey, isShallow, readPacket, writePacket, type Ask, type Beat, type Give, type Mark, type Packet, type RoomId, type Row, type Run, type Said } from './room-packet';
import { roomSender } from './room-sender';
import { jump, keepAhead, newVoice, remember, since, tidy, type Logged, type Voice } from './room-voice';

export type RoomPerson = { id: string; name: string; avatar?: string; look?: string; seat: number | null };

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
  /** They came, or are back. It is said again when only their name or picture is another. */
  | ['in', RoomPerson]
  /** `true`: only their network fell, and their seat waits for them. */
  | ['out', id: string, fell?: true]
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
  /** Everybody of the room but this phone. One who has a seat and is not here has fallen. `trip`: how long a word takes to them and back, in ms, between the host and each player. */
  people: (RoomPerson & { who: string; here: boolean; trip: number | null })[];
  state: Record<string, unknown>;
  mine: Record<string, Record<string, unknown>>;
  time: number;
};

export type RoomCore = {
  /** The wire is open, or open again. Say first who is already there, with `arrived`. */
  open(): void;
  /** The wire is down. Until `open`, nothing is heard, and what the game says waits. */
  fell(): void;
  /** Somebody came to the wire, for the first time or again. */
  arrived(who: string, person: RoomPerson): void;
  /** Somebody has a seat at the table and is not on the wire: they are on their way, or fell. Said before `open`. */
  awaited(who: string, person: RoomPerson): void;
  /** They are not on the wire. `forGood`: they got up, or their seat did not wait for them any longer. */
  left(who: string, forGood?: boolean): void;
  seated(who: string, seat: number | null): void;
  /** Somebody watches who is not at the table, as in a call or a live. There may be many, and the game does not know of them. */
  crowd(who: string, here: boolean): void;
  /** How somebody is shown to the game, when that is known only later. */
  named(who: string, as: Pick<RoomPerson, 'name' | 'avatar' | 'look'>): void;
  /** Tells the game all of it again: it has only now asked to come in, was opened anew, or something of what it did was lost on the way here. */
  remind(): void;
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
/** Phones that came to the wire, and people who are only known from what the others say. */
const PHONES_MOST = 40;
const CROWD_MOST = 5000;
const UNMET_MOST = 40;

const PACKET_MOST = 24 * 1024;
/** The whole of a room, with what was said while somebody was away. */
const GIVE_MOST = 1024 * 1024;
/** What another phone may send before it is no longer heard: twice what one that keeps to the limits does. A network that comes back brings many at once. */
const HEARD = { atOnce: 400, aSecond: 40, letters: 1536 * 1024, lettersASecond: 128 * 1024 };
/** Each thing said is some work, however short it is. In letters, and nonsense in packets. */
const SAID_COSTS = 16;
const NONSENSE_COSTS = 20;
/** What another phone may ask for: much more than one that falls all the time ever needs. */
const GIVEN = { atOnce: 10, aSecond: 3, letters: 768 * 1024, lettersASecond: 16 * 1024 };
/** What comes from a phone that nobody said is there yet. */
const EARLY = { each: 60, all: 200, size: 256 * 1024, waits: 4000 };

/** A player says that they are here this often. One who said nothing for longer has fallen. */
const BEAT = 1000;
const SILENT = 5000;
/** What takes longer than this is no measure of the network. */
const TRIP_MOST = 30_000;
/** One who did nothing for this long was asleep, and the others are about to think that they fell. */
const ASLEEP = 4000;
/** Whoever watches says nothing, and a blink of their network is not told. */
const BLINK = 2000;
/** What was said from a seat is heard for this long after it was given up. */
const ON_ITS_WAY = 3000;
/** Something that is missing may still be on its way. Then it is asked for, and in the end nobody waits for it. */
const PATIENCE = 700;
const ASK_EVERY = 900;
const GIVE_UP = 9000;
/** Nobody who has the room answers for this long: there is no room yet, or the host does not do its part. */
const ALONE_AFTER = 2500;
const OFFER_WAITS = 700;
const AGAIN_AFTER = 4000;
const AGAIN_EVERY = 15_000;
/** Those of a crowd who arrive meanwhile are given the room together. */
const CROWD_WAITS = 1500;
/** So many beats in a row say something else: it was not only on its way. */
const SURE = 4;
const LOOSE_FOR = 5000;
/** A time that has not come. Honest clocks are never this far apart, and nobody could write over it. */
const AHEAD = 5000;
const TAKEN_OUT_FOR = 60_000;
/** How long before somebody left they may have stopped hearing. */
const DEAF_BEFORE = 30_000;
const GONE_FOR = 60_000;
/** Something said in an earlier life of a phone may take this long to get here. */
const STALE = 5000;
/** What is kept of what was their own, for all of those who are gone. */
const GONE_MOST = 128 * 1024;
/** The clock is told to the game again when it is this far from what the game thinks. */
const OFF_BY = 8;
/**
 * A game that was still drawing its first picture when it heard of the room heard the time late, and nobody can tell. So it
 * hears it again, this long after, in ms.
 */
const TIME_AGAIN = [500, 1500, 4000, 10_000];

type Peer = {
  person: RoomPerson;
  /** On the wire, since when it is so or not, and whether they got up from the table. */
  wired: boolean;
  since: number;
  gone: boolean;
  /** The last sign of life. */
  heard: number;
  /** Until when they had a seat. */
  satUntil: number;
  /** They have a room, which one it is, and whether they lack something of it and know it. */
  ready: boolean;
  room: RoomId | null;
  torn: boolean;
  /** Where the game thinks that they are. */
  told: 'here' | 'away' | 'out';
  ping: readonly [ping: number, at: number] | null;
  /** To them and back, in ms, smoothed. */
  trip: number | null;
  /** They watch and have just arrived: they are to be given the room. */
  owed: number | null;
  /** When they left the wire, if they were on it before. */
  before: number | null;
  /** Since when they ask to come in. */
  knocks: number | null;
  /** When something was asked of them, which may be large. */
  askedAt: number;
  /** What it may still say, and be given. */
  says: Budget;
  gets: Budget;
  muted: boolean;
};

/** So much at once, and so much a second after that. */
type Budget = { n: number; letters: number; at: number };
const refill = (b: Budget, most: typeof HEARD, t: number) => {
  const s = Math.max(0, t - b.at) / 1000;
  b.at = t;
  b.n = Math.min(most.atOnce, b.n + s * most.aSecond);
  b.letters = Math.min(most.letters, b.letters + s * most.lettersASecond);
};

/** What a host has of somebody of whom it does not speak. */
const NOTHING: Mark = [0, 0, 0];

const isSame = (a: RoomId | null, b: RoomId | null) => a === b || (!!a && !!b && a[0] === b[0] && a[1] === b[1]);
const isOlder = (a: RoomId, b: RoomId) => a[0] < b[0] || (a[0] === b[0] && a[1] < b[1]);
const round = (v: number) => Math.round(v * 10) / 10;

const steady = typeof performance === 'undefined' ? Date.now : steadily(Date.now, () => performance.now());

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
  let life = Math.floor(now());
  voices.set(self, newVoice(life));
  let openedAt: number | null = null;
  let fellAt: number | null = null;
  /** Coming back after a fall: since when, what the host had heard by then, and whether something was lost for good. */
  let back: { since: number; has?: Record<string, Mark>; missed: boolean } | null = null;
  /** A room from somebody who is not the host, in case the host says nothing. */
  let offer: { from: string; give: Give; trip: number | null; at: number } | null = null;
  /** Something of the shared state may be wrong here, and is asked for again. */
  let torn: { since: number; from: string | null } | null = null;
  let mendAt = -Infinity;
  let mendWait = 1000;
  /** How many beats in a row the host's sum was another, and it knew another line of whoever watches here. */
  let differs = 0;
  let unheard = 0;
  let host: string | null = null;
  /** Whoever watches from outside the table, and whether they were given the room. */
  const crowd = new Map<string, boolean>();
  let crowdAt = -Infinity;
  let askedAt = -Infinity;
  let againAt = -Infinity;
  let beatAt = -Infinity;

  const news: RoomEvent[] = [];
  const say = () => {
    if (news.length) tell(news.splice(0));
  };
  let droppedAt = -Infinity;
  const tooMuch = (t: number) => {
    if (t - droppedAt > 5000) news.push(['slow']);
    droppedAt = t;
  };

  // ── who is here ───────────────────────────────────────────────────────────

  const idOf = (who: string): string | null => (who === self ? mine.id : (peers.get(who)?.person.id ?? null));
  const isHere = (p: Peer, t: number): boolean =>
    !p.gone && (p.person.seat === null ? p.wired || t - p.since < BLINK : t - p.heard < SILENT);
  /** They fell, and their seat waits for them. Whoever watches has none. */
  const isKept = (p: Peer): boolean => p.person.seat !== null && !p.gone;
  /** Nobody is here to say what is theirs. */
  const isAbsent = (who: string, t: number): boolean => {
    const p = peers.get(who);
    return who === self ? mine.seat === null : !(p && p.person.seat !== null && isHere(p, t));
  };
  /** Fallen, a phone knows nothing new of the others: they are where they were. */
  const lately = (t: number) => Math.min(t, fellAt ?? t);

  /** Those who play in a room, are here and have it, from the lowest seat. In this room, the first of them is the host. */
  const players = (t: number, except?: string, of: RoomId | null = room): string[] => {
    const list: [seat: number, who: string][] = [];
    const inside = stage === 'in' && room && !back && (fellAt === null || t - fellAt < SILENT);
    if (mine.seat !== null && inside && self !== except && of === room) list.push([mine.seat, self]);
    for (const [who, p] of peers)
      if (p.person.seat !== null && p.ready && who !== except && isSame(p.room, of) && isHere(p, lately(t))) list.push([p.person.seat, who]);
    return list.sort(([a, x], [b, y]) => a - b || (x < y ? -1 : 1)).map(([, who]) => who);
  };
  /** The other phones on the wire that may speak, from the lowest seat. */
  const speakers = (): string[] =>
    [...peers]
      .filter(([, p]) => p.wired && !p.gone && p.person.seat !== null)
      .sort(([, a], [, b]) => a.person.seat! - b.person.seat!)
      .map(([who]) => who);

  const tellOf = (who: string, p: Peer, is: Peer['told']) => {
    const was = p.told;
    if (is === was) return;
    p.told = is;
    const { id } = p.person;
    news.push(is === 'here' ? ['in', { ...p.person }] : is === 'away' ? ['out', id, true] : ['out', id]);
    // A game lets go of what was theirs when they leave.
    if (was === 'out') for (const [key, value] of ownOf(who).live()) news.push(['mine', id, key, value]);
  };
  /**
   * Whom the game is told of as the host. Off the network this phone cannot know who it is: the others have another one by
   * now, and a game that went on deciding here would do everything a second time. Alone in the room there is no other.
   */
  const deciding = (): string | null => {
    if (fellAt === null) return host;
    return mine.seat === null || [...peers.values()].some((p) => p.person.seat !== null && p.told !== 'out') ? null : self;
  };
  let told: string | null = null;
  const tellHost = () => {
    const next = deciding();
    if (next === told) return;
    told = next;
    news.push(['host', next && idOf(next)]);
  };
  const lookAround = (t: number) => {
    if (stage !== 'in' || back) return;
    if (fellAt === null) for (const [who, p] of peers) tellOf(who, p, isHere(p, t) ? 'here' : p.told !== 'out' && isKept(p) ? 'away' : 'out');
    const next = players(t)[0] ?? null;
    if (next === host) return tellHost();
    host = next;
    if (next === self) clock.keep();
    else clock.anew();
    // Fallen, this phone tells nothing of who comes and goes. The one who takes its place is not to be a stranger.
    const p = next && peers.get(next);
    if (p && p.told === 'out') tellOf(next, p, 'here');
    tellHost();
  };

  // ── what is kept ──────────────────────────────────────────────────────────

  /** Everybody of whom something is kept. */
  const known = () => new Set([...voices.keys(), ...owns.keys()]);
  const mayKeep = (who: string): boolean =>
    who === self || peers.has(who) || voices.has(who) || owns.has(who) || [...known()].filter((w) => !peers.has(w)).length < UNMET_MOST;
  const forget = (who: string) => {
    voices.delete(who);
    owns.delete(who);
  };
  const ownOf = (who: string): Cells => {
    let own = owns.get(who);
    if (!own) owns.set(who, (own = cells({ size: OWN_MOST * SLACK, keys: NAMES_MOST })));
    return own;
  };

  const sumOf = (who: string): number => owns.get(who)?.sum() ?? 0;
  /** The game was not told of them. */
  const isUnknown = (who: string): boolean => (peers.get(who)?.told ?? 'out') === 'out';
  /** The value under a name, told to the game: it changed, or the game is wrong about it. */
  const show = (key: string) => {
    const w = shared.get(key);
    news.push(w?.text === undefined ? ['set', key] : ['set', key, w.value, idOf(w.by)]);
  };
  const showOwn = (who: string, key: string) => {
    const id = idOf(who);
    if (id === null || (who !== self && isUnknown(who))) return;
    const w = ownOf(who).get(key);
    news.push(w?.text === undefined ? ['mine', id, key] : ['mine', id, key, w.value]);
  };
  /** Names that somebody else changed a moment ago: the game may write there without knowing it yet. */
  const crossed = new Map<string, number>();

  // ── what this phone says ──────────────────────────────────────────────────

  const send = (packet: Omit<Packet, 'life'>, how: { to?: string[]; fast?: boolean } = {}): number => {
    if (mine.seat === null || openedAt === null || fellAt !== null) return 0;
    const data = writePacket({ life, ...packet });
    sender.spend(1);
    wire.send(data, how);
    return data.length;
  };
  const sender = roomSender({
    who: self,
    line: () => voices.get(self)!,
    cells: (kind) => (kind === 's' ? shared : ownOf(self)),
    send,
    others: () => [...peers].filter(([, p]) => p.wired).map(([who]) => who),
  });
  /** Each life of a phone in a room has a higher number than the last one. */
  const reborn = () => {
    life = Math.max(Math.floor(now()), life + 1);
    voices.set(self, newVoice(life));
  };

  const message = (data: unknown, how: unknown, t: number) => {
    const text = JSON.stringify(data ?? null);
    const { to: ids, fast } = (typeof how === 'object' && how !== null ? how : {}) as { to?: unknown; fast?: unknown };
    const to = Array.isArray(ids) ? [...peers].filter(([, p]) => ids.includes(p.person.id)).map(([who]) => who) : undefined;
    if (to && !to.length) return;
    const said: Said = to ? ['m', data ?? null, 1] : ['m', data ?? null];
    if (text.length > MESSAGE_MOST || !isShallow(data) || !sender.say(said, text.length + 8, { to, fast: !!fast }, t)) tooMuch(t);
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
    // Later than what is seen there, whoever's clock that was written by.
    const n = Math.max((was?.n ?? 0) + 1, Math.floor(clock.read()));
    into.put(key, { n, by: self, text, value: value ?? null }, false, t);
    sender.write(kind, key, t);
    // The game wrote this without knowing of the other value, which will reach it after: it is told which one stands.
    if (kind === 's' && t - (crossed.get(key) ?? -Infinity) < 1000) show(key);
  };

  /** How far each one was heard, and the sum of what is theirs for those who are not here to say it. */
  const counts = (t: number): Record<string, Mark> =>
    Object.fromEntries(
      [...known()].map((who): [string, Mark] => {
        const { life: of, got } = voices.get(who) ?? { life: 0, got: 0 };
        return [who, isAbsent(who, t) ? [of, got, sumOf(who)] : [of, got]];
      }),
    );

  const beat = (t: number): Beat => {
    const b: Beat = { room: room!, top: voices.get(self)!.got, own: sumOf(self), ping: round(t) };
    if (torn) b.torn = 1;
    const first = players(t)[0];
    if (first !== self) {
      // The host has no clock to set by it, and knows by it how far everybody is.
      const p = first && peers.get(first);
      if (p && p.ping) b.echo = { [first]: [p.ping[0], round(t - p.ping[1])] };
      return b;
    }
    b.time = round(clock.read());
    b.sum = shared.sum();
    b.has = counts(t);
    b.echo = Object.fromEntries([...peers].flatMap(([who, p]) => (p.ping && !isAbsent(who, t) ? [[who, [p.ping[0], round(t - p.ping[1])] as const]] : [])));
    return b;
  };

  // ── what the others say ───────────────────────────────────────────────────

  const tear = (t: number) => {
    torn ??= { since: t, from: null };
  };
  const tellMissed = () => {
    if (back) back.missed = true;
    else news.push(['back', { missed: true }]);
  };
  /** Something of what was said will never be heard here. */
  const missed = (t: number) => {
    tear(t);
    tellMissed();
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
    const how = (kind === 's' ? shared : ownOf(who)).put(key, { n, by: who, text, value }, firm, t);
    if (how === 'full' && firm) tear(t);
    if (how !== 'new') return;
    if (kind === 's') {
      crossed.set(key, t);
      show(key);
    } else showOwn(who, key);
  };
  const apply = (who: string, v: Voice, said: Said, firm: boolean, t: number) => {
    if (said === 0) return;
    if (said[0] !== 'm') {
      write(said[0], who, said[1], said[2], said.length < 4, said[3], firm, t);
      return;
    }
    const p = peers.get(who);
    // Somebody may come and speak while this phone is still catching up. Of one who came and went the game knows nothing.
    if (p?.told === 'out' && !p.gone && v.sure) tellOf(who, p, 'here');
    // Nor is it told the words of a life of somebody that only the host speaks of. What they kept is another matter.
    if (!p || p.told === 'out' || !v.sure) {
      v.untold ||= firm;
      return;
    }
    if (firm && v.untold) tellMissed();
    v.untold &&= !firm;
    news.push(['msg', p.person.id, said[1]]);
  };

  const next = (who: string, v: Voice, x: Logged, t: number) => {
    remember(v, x);
    if (v.got > v.told || (x.said !== 0 && x.said[0] !== 'm')) apply(who, v, x.said, true, t);
    v.told = Math.max(v.told, v.got);
  };
  /** What came before its turn, as far as there is nothing missing. */
  const release = (who: string, v: Voice, t: number) => {
    for (let x = v.ahead.get(v.got + 1); x; x = v.ahead.get(v.got + 1)) next(who, v, x, t);
    tidy(v);
    if (v.got < v.top) return;
    v.missing = null;
    v.asks = 0;
  };
  const hearLine = (who: string, v: Voice, first: number, said: readonly Said[], size: number, t: number) => {
    const end = first + said.length - 1;
    v.top = Math.max(v.top, end);
    if (end <= v.got) return;
    const logged = said.map((s, i): Logged => ({ said: s, size: i ? 0 : size, at: t }));
    if (stage === 'in' && first <= v.got + 1) for (const x of logged.slice(v.got + 1 - first)) next(who, v, x, t);
    else logged.forEach((x, i) => keepAhead(v, first + i, x));
    if (stage === 'in') release(who, v, t);
  };
  /** Goes on from the next thing that is there, or from the end. */
  const skip = (who: string, v: Voice, t: number) => {
    jump(v, v.ahead.size ? Math.min(...v.ahead.keys()) - 1 : v.top);
    v.asks = 0;
    v.off = SURE;
    missed(t);
    release(who, v, t);
  };

  /** The voice of a player in this life of theirs, as they say it or as the host does. Null for what comes late from an earlier one. */
  const voiceOf = (who: string, of: number, themselves: boolean, t = 0): Voice | null => {
    let v = voices.get(who);
    if (v?.life !== of) {
      if (!v && !mayKeep(who)) return null;
      if (v && of < v.life) {
        if (!themselves) return null;
        // Nobody knows better than they do which one it is. But this may be something old that is late.
        v.doubted ??= t;
        if (t - v.doubted < (v.sure ? 2 * STALE : STALE)) return null;
      }
      voices.set(who, (v = newVoice(of, 0, v)));
    }
    if (themselves) {
      v.sure = true;
      v.doubted = null;
    }
    return v;
  };

  /** Part of a line, said again: by whoever it is of, or by the host when they are not here to say it. */
  const hearRun = (from: string, [who, of, first, said]: Run, t: number, watching = false) => {
    if (who === self || (from !== who && !watching && !(isAbsent(who, t) && from === answers(t)))) return;
    // Heard from themselves in another life: that is the one they are in.
    if (from !== who && !isAbsent(who, t) && voices.has(who) && voices.get(who)!.life !== of) return;
    const v = voiceOf(who, of, from === who, t);
    if (!v) return;
    if (first > v.got + 1) {
      jump(v, first - 1);
      v.off = SURE;
      missed(t);
    }
    hearLine(who, v, first, said, said.length * 16, t);
  };

  // ── coming in, coming back, and putting right ─────────────────────────────

  const toRows = (from: Cells): Row[] => from.firm().map(([key, w]): Row => (w.text === undefined ? [key, w.n, w.by] : [key, w.n, w.by, w.value]));
  const fromRows = (rows: readonly Row[], by?: string): [string, Written][] => {
    const most = clock.read() + 2 * AHEAD;
    return rows.flatMap((r): [string, Written][] => {
      const text = r.length > 3 ? JSON.stringify(r[3]) : undefined;
      if (r[1] > most || (text?.length ?? 0) > MESSAGE_MOST) return [];
      return [[r[0], { n: r[1], by: by ?? r[2], text, value: r[3] }]];
    });
  };
  /** What this phone heard after what they had heard, on top of what they gave: of what is shared, or of one player's own. */
  const replay = (g: Give, own?: string) => {
    const most = clock.read() + 2 * AHEAD;
    for (const [who, v] of voices) {
      if (own !== undefined && who !== own) continue;
      const mark = g.has[who];
      for (const { said } of since(v, mark && mark[0] === v.life ? mark[1] : 0).said) {
        if (said === 0 || said[0] !== (own === undefined ? 's' : 'o') || said[2] > most) continue;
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

  const here = (t: number) => {
    for (const p of peers.values()) p.told = isHere(p, lately(t)) ? 'here' : isKept(p) ? 'away' : 'out';
    host = players(t)[0] ?? null;
    if (host === self) clock.keep();
    else clock.anew();
    const people = [mine, ...[...peers.values()].filter((p) => p.told !== 'out').map((p) => p.person)];
    const kept: Record<string, Record<string, unknown>> = {};
    for (const [who, own] of owns) {
      const id = idOf(who);
      if (id !== null && (who === self || !isUnknown(who)) && !own.empty()) kept[id] = Object.fromEntries(own.live());
    }
    told = deciding();
    gameOff = clock.gap();
    timeAgain = TIME_AGAIN.map((after) => now() + after);
    news.push([
      'here',
      { seat: mine.seat, me: mine.id, people: people.map((p) => ({ ...p })), host: told && idOf(told), state: Object.fromEntries(shared.live()), mine: kept, seed: room?.[1] ?? 0, clock: clock.read() },
    ]);
    for (const p of peers.values()) if (p.told === 'away') news.push(['out', p.person.id, true]);
  };

  /**
   * On coming in from outside, or from another room. What is this player's own
   * goes along, written anew. Of another room all the rest stays behind.
   */
  const moveOut = (to: RoomId): [string, unknown][] => {
    const own = ownOf(self);
    const kept = room && mine.seat !== null ? own.live() : [];
    const all = () => true;
    if (room && !isSame(to, room)) {
      voices.clear();
      reborn();
      sender.clear();
      owns.clear();
      shared.swap([]);
    }
    shared.loosen(all);
    own.loosen(all);
    own.swap([]);
    return kept;
  };
  const moveIn = (kept: [string, unknown][], t: number) => {
    for (const [key, value] of kept) put('o', key, false, value, t);
  };

  /** Nobody has a room, so this phone makes one. Whoever watches is given it. */
  const begin = (t: number) => {
    const next: RoomId = [Math.floor(t), 1 + Math.floor(random() * 0x7ffffffe)];
    const kept = moveOut(next);
    room = next;
    clock.set(0);
    stage = 'in';
    for (const p of peers.values()) if (p.person.seat === null && p.wired) p.owed = t;
    for (const who of crowd.keys()) crowd.set(who, false);
    moveIn(kept, t);
    here(t);
  };
  /** What this phone was told of the time cannot be true, and nobody takes what it writes. It comes in again. */
  const startOver = (t: number) => {
    stage = 'outside';
    openedAt = t;
    askedAt = -Infinity;
    back = null;
  };

  /** Takes the whole of a room from whoever has it. */
  const enter = (g: Give, trip: number | null, t: number) => {
    const anew = stage !== 'in' || !isSame(g.room, room);
    const kept = anew ? moveOut(g.room) : [];
    if (anew) {
      room = g.room;
      clock.set(g.time! + (trip ?? 0) / 2, trip === null ? 500 : trip / 2 + 1);
    }
    stage = 'in';
    torn = null;
    shared.swap(fromRows(g.shared!));
    for (const who of new Set([...owns.keys(), ...Object.keys(g.own ?? {})]))
      if (mayKeep(who) && (who !== self || mine.seat === null || (anew && !kept.length))) ownOf(who).swap(fromRows(g.own?.[who] ?? [], who));
    if (mine.seat === null) quiet(g);
    else if (anew) {
      const [of, got] = g.has[self] ?? NOTHING;
      if (of < BELIEVED && (of > life || (of === life && got > voices.get(self)!.got))) {
        // Another phone of the same person, with its clock ahead of this one's.
        life = of;
        reborn();
      }
    }
    const heard: [string, Voice][] = [];
    for (const [who, [of, got]] of Object.entries(g.has)) {
      if (who === self || !mayKeep(who)) continue;
      let v = voices.get(who);
      if (v && v.life !== of && v.sure && (of < v.life || !isAbsent(who, t))) continue;
      if (!v || v.life !== of) voices.set(who, (v = newVoice(of, 0, v)));
      if (got > v.got) jump(v, got);
      heard.push([who, v]);
    }
    moveIn(kept, t);
    replay(g);
    for (const who of owns.keys()) if (!anew || who !== self) replay(g, who);
    here(t);
    for (const [who, v] of heard) release(who, v, t);
  };

  const takeOwn = (who: string, g: Give) => {
    const own = ownOf(who);
    for (const key of own.changedBy(() => {
      own.swap(fromRows(g.own?.[who] ?? [], who));
      replay(g, who);
    }))
      showOwn(who, key);
  };
  /** Puts right what is shared, and what is the own of those who are not here, as the host has it. */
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
    // Each one says what is theirs. For whoever watches it is the host that does, for this phone too.
    for (const who of new Set([...owns.keys(), ...Object.keys(g.own ?? {})])) if (mayKeep(who) && (mine.seat === null || (who !== self && isAbsent(who, t)))) takeOwn(who, g);
    for (const [who, [of, got]] of Object.entries(g.has)) {
      const v = voices.get(who);
      if (who !== self && v?.life === of) v.top = Math.max(v.top, got);
    }
  };

  /** Here again. What the others did meanwhile is not known yet, and that they were not heard says nothing of them. */
  const comesBack = (t: number) => {
    askedAt = -Infinity;
    if (stage === 'in' && room) back = { since: t, missed: back?.missed ?? false };
    for (const p of peers.values()) if (p.wired) p.heard = Math.max(p.heard, t);
  };
  /** When this phone last did something. Its app may have slept since, with the wire open. */
  let awakeAt = Infinity;
  const wake = (t: number) => {
    if (t - awakeAt > ASLEEP) comesBack(t);
    awakeAt = t;
  };
  const done = (t: number) => {
    const lost = back!.missed;
    back = null;
    beatAt = -Infinity;
    news.push(['back', { missed: lost }]);
    lookAround(t);
  };

  /**
   * Whether to leave this room for another. There are two only when phones began
   * without hearing each other. The one where more people play stays, and then the older one.
   */
  const isBetter = (other: RoomId, t: number): boolean => {
    if (!room || stage === 'outside') return true;
    const there = players(t, undefined, other).length;
    const inHere = players(t).length + (back && mine.seat !== null ? 1 : 0);
    return there === inHere ? isOlder(other, room) : there > inHere;
  };
  /** Whoever answers for the room, as far as this phone knows. On the way in, the lowest seat there is. */
  const answers = (t: number): string | undefined => players(t, self).find((who) => peers.get(who)!.wired) ?? speakers()[0];

  const hearGive = (from: string, p: Peer, g: Give, t: number, trip = g.ping === undefined ? null : Math.max(0, t - g.ping), waited = false) => {
    const whole = !!g.shared && g.time !== undefined;
    const elsewhere = stage === 'outside' || !room || !isSame(g.room, room);
    if (elsewhere) p.room = g.room;
    if (elsewhere && (!whole || g.time! > BELIEVED || !isBetter(g.room, t))) return;
    // The host may have just arrived too, or fallen. What another one says in its place waits for a moment.
    if (whole && (elsewhere || mine.seat === null) && from !== answers(t) && !waited) {
      if (!offer && (elsewhere || back)) offer = { from, give: g, trip, at: t };
      return;
    }
    if (whole) offer = null;
    if (elsewhere) {
      const was = back;
      p.ready = true;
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
        return who === self || !got || (v?.life === of && (v.got >= got || (!!r && r[1] === of && r[2] <= v.got + 1)));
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
      takeOwn(from, g);
      const v = voices.get(from);
      if (v) v.off = 0;
    }
    for (const r of g.runs ?? []) hearRun(from, r, t);
    if (!back || g.time === undefined || from !== answers(t)) return;
    if (trip !== null) clock.measured(g.time, trip);
    back.has = g.has;
    for (const [who, [of, got]] of Object.entries(g.has)) {
      if (who === self) continue;
      const v = voices.get(who) ?? voiceOf(who, of, false);
      if (v?.life === of) v.top = Math.max(v.top, got);
    }
  };

  // ── answering the others ──────────────────────────────────────────────────

  /** What was said in a line after a mark, as `to` may hear it. */
  const runOf = (who: string, to: string, mark: Mark | undefined, at?: number): Run[] => {
    const v = voices.get(who);
    if (!v || !v.got) return [];
    const { first, said } = since(v, mark && mark[0] === v.life ? mark[1] : 0, at);
    // What was for one phone alone is not for the others to know.
    const as = (x: Logged): Said => {
      if (who === self) return x.to && !x.to.includes(to) ? 0 : x.said;
      return x.said !== 0 && x.said[0] === 'm' && x.said[2] ? 0 : x.said;
    };
    return [[who, v.life, first, said.map(as)]];
  };
  const all = (t: number): Pick<Give, 'time' | 'has' | 'shared' | 'own'> => ({
    time: round(clock.read()),
    has: counts(t),
    shared: toRows(shared),
    own: Object.fromEntries([...owns].flatMap(([who, own]) => (own.empty() ? [] : [[who, toRows(own)]]))),
  });
  const hand = (who: string, p: Peer, give: Give) => {
    // What was said meanwhile is the first to go when it is too much.
    if (give.shared && give.runs && JSON.stringify(give.runs).length > GIVE_MOST / 2) delete give.runs;
    p.gets.letters -= send({ give }, { to: [who] });
  };
  const mayGive = (p: Peer, t: number): boolean => {
    refill(p.gets, GIVEN, t);
    if (p.gets.n < 1 || p.gets.letters < 0) return false;
    p.gets.n--;
    return true;
  };

  const answer = (who: string, p: Peer, asked: Ask, t: number) => {
    if (asked.want === 'all' && !asked.you) {
      // They are outside. If the host does nothing about it, somebody else does.
      p.ready = false;
      p.knocks ??= t;
    }
    if (stage !== 'in' || !room || !mayGive(p, t)) return;
    const acting = !back && (players(t, who)[0] === self || (p.knocks !== null && t - p.knocks > ALONE_AFTER));
    const give: Give = { room, ping: asked.ping, has: {} };
    if (asked.want === 'all') {
      if (back || !(asked.you || acting)) return;
      Object.assign(give, all(t));
    } else if (asked.want === 'own') {
      give.own = { [self]: toRows(ownOf(self)) };
      give.has = { [self]: [life, voices.get(self)!.got] };
    } else {
      const has = asked.has ?? {};
      // Each one says their own again, and the host that of whoever is not here to say it.
      const gone = acting ? [...voices.keys()].filter((v) => v !== who && v !== self && isAbsent(v, t)) : [];
      give.runs = (asked.you ? Object.keys(has) : [self, ...gone]).flatMap((v) => runOf(v, who, has[v]));
      if (acting && !asked.you) Object.assign(give, { time: round(clock.read()), has: counts(t) });
    }
    hand(who, p, give);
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
      if (players(t)[0] !== self || !mayGive(p, t)) continue;
      p.owed = null;
      const give: Give = { room: room!, ...all(t) };
      if (p.before !== null) give.runs = [...voices.keys()].flatMap((v) => runOf(v, who, undefined, p.before! - DEAF_BEFORE));
      hand(who, p, give);
    }
    if (!crowd.size || t - crowdAt < CROWD_WAITS || players(t)[0] !== self) return;
    const to = [...crowd].flatMap(([who, given]) => (given ? [] : [who]));
    if (!to.length) return;
    crowdAt = t;
    for (const who of to) crowd.set(who, true);
    send({ give: { room: room!, ...all(t) } }, { to });
  };

  // ── once a second, from each player ───────────────────────────────────────

  const again = (t: number) => {
    if (t - againAt < AGAIN_EVERY) return;
    againAt = t;
    wire.again?.();
  };
  const ask = (to: string[], what: Omit<Ask, 'ping'>, t: number) => {
    for (const who of to) if (peers.has(who)) peers.get(who)!.askedAt = t;
    send({ ask: { ping: round(t), ...what } }, { to });
  };

  const hearBeat = (who: string, p: Peer, v: Voice, b: Beat, t: number, at: number) => {
    // It came after a later one.
    if (b.ping <= v.ping) return;
    v.ping = b.ping;
    p.ready = true;
    p.knocks = null;
    p.torn = !!b.torn;
    p.ping = [b.ping, at];
    const echo = b.echo?.[self];
    const trip = echo ? at - echo[0] - echo[1] : -1;
    if (trip >= 0 && trip < TRIP_MOST) p.trip = p.trip === null ? trip : p.trip * 0.7 + trip * 0.3;
    p.room = b.room;
    if (stage !== 'in') return;
    if (!isSame(b.room, room)) {
      if (isBetter(b.room, t)) {
        if (mine.seat === null) {
          if (t - (openedAt ?? t) > AGAIN_AFTER) again(t);
        } else if (t - askedAt > ASK_EVERY) {
          askedAt = t;
          ask([who], { you: 1, want: 'all' }, t);
        }
      } else for (const x of peers.values()) if (x.person.seat === null && x.wired) x.owed ??= t;
      return;
    }
    v.less = b.top < v.before ? v.less + 1 : 0;
    if (v.less > 1) {
      // They never got that far: somebody else said so, and it is not true.
      jump(v, 0);
      v.top = b.top;
      v.told = Math.min(v.told, b.top);
      v.less = 0;
      missed(t);
    }
    v.top = Math.max(v.top, b.top);
    v.before = v.got;
    if (v.got === b.top) {
      v.off = b.own === sumOf(who) ? 0 : v.off + 1;
      if (v.off > 1 && !back && t - v.offAt > ASK_EVERY * 2) {
        v.offAt = t;
        if (mine.seat !== null) ask([who], { you: 1, want: 'own' }, t);
        else if (v.off > SURE) again(t);
      }
    }
    if (b.time !== undefined && players(t)[0] === who) hearHost(b as Required<Beat>, t, at);
  };

  /** The host says what time it is, and what it has. With the same lines heard, the same is kept. */
  const hearHost = (b: Required<Beat>, t: number, at: number) => {
    const echo = b.echo[self];
    const trip = echo ? at - echo[0] - echo[1] : -1;
    const time = b.time + t - at;
    // One who only watches has nobody who answers, and an answer from before says nothing of now.
    if (trip >= 0 && mine.seat !== null) clock.measured(time, trip);
    clock.glimpsed(time);
    if (clock.ahead() > AHEAD || clock.read() > BELIEVED + AHEAD) {
      startOver(t);
      return;
    }
    let level = true;
    for (const w of new Set([...Object.keys(b.has), ...known()])) {
      if (w === self) continue;
      const [of, got, own] = b.has[w] ?? NOTHING;
      const heard = voices.get(w);
      const same = (heard?.got ?? 0) === got && (!got || heard!.life === of);
      if (!same) level = false;
      if (!isAbsent(w, t)) continue;
      // The host answers for whoever is gone. What it did not hear of a line that is over is not in the room.
      const x = heard ?? voiceOf(w, of, false);
      if (!x) continue;
      const over = !peers.has(w) || !isKept(peers.get(w)!);
      if (same ? own !== undefined && own !== sumOf(w) : over && (x.life === of ? x.got > got : x.life > of)) {
        if (++x.off < SURE) continue;
        x.off = 0;
        if (!same) voices.set(w, newVoice(of, got, x));
        tear(t);
        continue;
      }
      if (same) x.off = 0;
      const y = voiceOf(w, of, false);
      if (y) y.top = Math.max(y.top, got);
    }
    if (mine.seat === null) {
      // What this phone said from its seat and never got there is not in the room.
      const [of, got, own] = b.has[self] ?? NOTHING;
      const x = voices.get(self)!;
      unheard = x.got !== got || (got && x.life !== of) || (own !== undefined && own !== sumOf(self)) ? unheard + 1 : 0;
      if (unheard > SURE) again(t);
      else if (back && level && !unheard) done(t);
    }
    if (!level) return;
    differs = b.sum === shared.sum() ? 0 : differs + 1;
    if (differs < 2) return;
    differs = 0;
    tear(t);
  };

  // ── time goes by ──────────────────────────────────────────────────────────

  /** The host said nothing: the room is as another one says. */
  const consider = (t: number) => {
    if (!offer || t - offer.at < OFFER_WAITS) return;
    const { from, give, trip, at } = offer;
    const p = peers.get(from);
    offer = null;
    // Its time went by while it waited.
    if (p) hearGive(from, p, { ...give, time: give.time! + t - at }, t, trip, true);
  };

  /** Outside: asks to come in, and makes a room if nobody has one. */
  const knock = (t: number) => {
    const waited = t - openedAt!;
    const others = speakers();
    if (mine.seat === null) {
      if (!others.length && waited > ALONE_AFTER) {
        // A table where nobody plays: there is nothing to see yet.
        stage = 'in';
        clock.set(0);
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
      ask(others, { want: 'all' }, t);
    }
    // Everybody has just arrived, and the lowest seat makes the room.
    const lower = others.some((who) => {
      const p = peers.get(who)!;
      return t - p.heard < SILENT && (p.ready || p.person.seat! < mine.seat! || (p.person.seat === mine.seat && who < self));
    });
    // One who asks to come in says that they have none either.
    const nobody = others.every((who) => peers.get(who)!.knocks !== null);
    if (!lower && (nobody || waited > ALONE_AFTER)) begin(t);
  };

  /** After a fall: says what was heard, until all that was said meanwhile is here. */
  const comeBack = (t: number) => {
    const { since: from, has } = back!;
    const waited = t - from;
    const others = speakers();
    if (!others.length) {
      done(t);
      return;
    }
    if (mine.seat === null) {
      if (waited > AGAIN_AFTER) again(t);
      return;
    }
    if (has && Object.entries(has).every(([who, [of, got]]) => who === self || voices.get(who)?.life !== of || voices.get(who)!.got >= got)) {
      done(t);
      return;
    }
    if (t - askedAt >= ASK_EVERY) {
      askedAt = t;
      ask(others, { has: counts(t) }, t);
    }
    // Everybody fell, and whoever sits lowest has nobody to ask.
    const lower = others.some((who) => {
      const p = peers.get(who)!;
      return t - p.heard < SILENT && p.heard > from && (p.ready || p.person.seat! < mine.seat!);
    });
    if (waited > ALONE_AFTER && !has && !lower) done(t);
    else if (waited > GIVE_UP) {
      for (const [who, v] of voices) if (who !== self && v.got < v.top) skip(who, v, t);
      done(t);
    }
  };

  /** Asks again for what is missing, until it is here or nobody has it. */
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
      // Whoever said it, or the host when they are not here.
      const to = isAbsent(who, t) ? players(t, self)[0] : who;
      if (!to || (to !== who && v.asks > 2)) {
        skip(who, v, t);
        continue;
      }
      v.askedAt = t;
      v.asks++;
      ask([to], { you: 1, has: { [who]: [v.life, v.got] } }, t);
    }
  };

  /** Asks for the state again, of somebody who has it whole. */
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
    ask([from], { you: 1, want: 'all' }, t);
  };

  /** How far the clock of the room was from the phone's when the game was last told. */
  let gameOff = 0;
  let timeAgain: number[] = [];
  let cleanedAt = -Infinity;
  const clean = (t: number) => {
    if (t - cleanedAt < 1000 || stage !== 'in') return;
    cleanedAt = t;
    const time = clock.read();
    const theirs = (by: string) => by !== self;
    for (const key of shared.loosen(theirs, t - LOOSE_FOR)) show(key);
    shared.sweep(time - TAKEN_OUT_FOR);
    for (const [who, own] of owns) {
      for (const key of own.loosen(theirs, t - LOOSE_FOR)) showOwn(who, key);
      own.sweep(time - TAKEN_OUT_FOR);
    }
    for (const [key, at] of crossed) if (t - at > 1000) crossed.delete(key);
    const heard = (who: string) => peers.get(who)?.heard ?? 0;
    for (const [who, v] of voices) if (v.log.length && who !== self && isAbsent(who, t) && t - heard(who) > GONE_FOR) jump(v, v.got);
    // Those who are long gone make way, for a room has to fit in what one phone gives another.
    const gone = [...known()].filter((who) => who !== self && isAbsent(who, t)).sort((a, b) => heard(b) - heard(a));
    let size = 0;
    for (const who of gone) if ((size += owns.get(who)?.size() ?? 0) > GONE_MOST) forget(who);
    if (fellAt === null && (Math.abs(clock.gap() - gameOff) > OFF_BY || t >= timeAgain[0])) {
      timeAgain = timeAgain.filter((at) => at > t);
      gameOff = clock.gap();
      news.push(['clock', time]);
    }
  };

  // ── listening ─────────────────────────────────────────────────────────────

  let early: { who: string; data: string; at: number }[] = [];
  const holdEarly = (who: string, data: string, t: number) => {
    early = early.filter((x) => t - x.at < EARLY.waits);
    const size = early.reduce((n, x) => n + x.data.length, data.length);
    if (early.length < EARLY.all && size < EARLY.size && early.filter((x) => x.who === who).length < EARLY.each) early.push({ who, data, at: t });
  };
  const hearEarly = (who: string, p: Peer, t: number) => {
    if (p.person.seat === null || !early.length) return;
    const theirs = early.filter((x) => x.who === who && t - x.at < EARLY.waits);
    early = early.filter((x) => x.who !== who);
    if (openedAt !== null && fellAt === null) for (const x of theirs) hear(who, p, x.data, t, x.at);
  };

  const mayHear = (p: Peer, size: number, t: number): boolean => {
    refill(p.says, HEARD, t);
    if (p.muted && (p.says.n < HEARD.atOnce / 2 || p.says.letters < HEARD.letters / 2)) return false;
    p.says.n--;
    p.says.letters -= size;
    p.muted = p.says.n < 0 || p.says.letters < 0;
    return !p.muted;
  };

  const hear = (who: string, p: Peer, data: string, t: number, at = t) => {
    if (!mayHear(p, data.length, t)) return;
    const large = mine.seat === null || t - p.askedAt < GIVE_UP;
    const packet = data.length > (large ? GIVE_MOST : PACKET_MOST) ? null : readPacket(data);
    if (!packet) {
      p.says.n -= NONSENSE_COSTS;
      return;
    }
    p.heard = t;
    if (p.told !== 'here') lookAround(t);
    p.says.letters -= ((packet.line?.said.length ?? 0) + (packet.fast?.said.length ?? 0)) * SAID_COSTS;
    const v = voiceOf(who, packet.life, true, t);
    // What is said in another room is not heard in this one.
    const apart = p.room !== null && stage === 'in' && !isSame(p.room, room);
    if (v && packet.line && !apart) hearLine(who, v, packet.line.first, packet.line.said, data.length, t);
    if (v && packet.fast && !apart) {
      const newest = packet.fast.turn > v.turn;
      if (newest) v.turn = packet.fast.turn;
      // A value has its time with it, so a late one does no harm. A message would.
      if (stage === 'in') for (const s of packet.fast.said) if (newest || (s !== 0 && s[0] !== 'm')) apply(who, v, s, false, t);
    }
    if (v && packet.beat) hearBeat(who, p, v, packet.beat, t, at);
    if (packet.ask) answer(who, p, packet.ask, t);
    if (packet.give) hearGive(who, p, packet.give, t);
  };

  /** Somebody new. Null when there are too many. */
  const meet = (who: string, person: RoomPerson, t: number): Peer | null => {
    if (peers.size >= PHONES_MOST) {
      const old = [...peers].find(([, x]) => !x.wired);
      if (!old) return null;
      peers.delete(old[0]);
      forget(old[0]);
    }
    const p: Peer = {
      person, wired: false, since: -Infinity, gone: false, heard: -Infinity, satUntil: -Infinity, ready: false, room: null, torn: false, told: 'out',
      ping: null, trip: null, owed: null, before: null, knocks: null, askedAt: -Infinity, muted: false,
      says: { n: HEARD.atOnce, letters: HEARD.letters, at: t },
      gets: { n: GIVEN.atOnce, letters: GIVEN.letters, at: t },
    };
    peers.set(who, p);
    return p;
  };

  return {
    open() {
      if (stage === 'over') return;
      const t = now();
      openedAt = t;
      fellAt = null;
      comesBack(t);
      say();
    },
    fell() {
      if (stage === 'over' || openedAt === null || fellAt !== null) return;
      fellAt = now();
      lookAround(fellAt);
    },
    arrived(who, person) {
      if (who === self || stage === 'over') return;
      const t = now();
      const p = peers.get(who) ?? meet(who, person, t);
      if (!p) return;
      if (!isHere(p, t)) p.ready = false;
      if (p.told !== 'out' && p.person.seat !== person.seat) news.push(['seat', person.id, person.seat]);
      p.person = { ...person };
      p.gone = false;
      // It is said each time they come to the wire, also when nobody noticed that they were away.
      if (p.wired) p.before = t;
      p.wired = true;
      p.since = p.heard = t;
      if (person.seat === null) p.owed = t;
      lookAround(t);
      hearEarly(who, p, t);
      lookAround(t);
      say();
    },
    awaited(who, person) {
      if (who === self || stage === 'over') return;
      const t = now();
      const p = peers.get(who) ?? meet(who, person, t);
      if (!p || p.wired) return;
      p.person = { ...person };
      p.gone = false;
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
          sender.clear();
          const ours = (by: string) => by === self;
          for (const key of shared.loosen(ours)) show(key);
          for (const key of ownOf(self).loosen(ours)) showOwn(self, key);
          // From here on it can only listen to what time it is.
          clock.anew();
        } else if (watched) {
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
      if (stage === 'in' && (who === self || !isUnknown(who))) news.push(['seat', person.id, seat]);
      lookAround(t);
      say();
    },
    crowd(who, is) {
      if (!is) crowd.delete(who);
      else if (crowd.has(who) || crowd.size < CROWD_MOST) crowd.set(who, false);
    },
    named(who, { name, avatar, look }) {
      const person = who === self ? mine : peers.get(who)?.person;
      if (!person || stage === 'over' || (person.name === name && person.avatar === avatar && person.look === look)) return;
      person.name = name;
      person.avatar = avatar;
      person.look = look;
      if (stage === 'in' && (who === self || !isUnknown(who))) {
        news.push(['in', { ...person }]);
        if (peers.get(who)?.told === 'away') news.push(['out', person.id, true]);
      }
      say();
    },
    remind() {
      // Not in yet: it is told as soon as it is.
      if (stage !== 'in') return;
      here(now());
      say();
    },
    hear(who, data) {
      if (stage === 'over' || openedAt === null || fellAt !== null || typeof data !== 'string') return;
      const t = now();
      wake(t);
      const p = peers.get(who);
      // The network may be quicker than the table: they are about to arrive, or to sit.
      if (!p || p.gone || (p.person.seat === null && t - p.satUntil > ON_ITS_WAY)) holdEarly(who, data, t);
      else {
        const known = p.ready && p.told === 'here';
        hear(who, p, data, t);
        if (!known) lookAround(t);
      }
      say();
    },
    do(ops) {
      if (stage !== 'in' || !Array.isArray(ops)) return;
      const t = now();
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
        wake(t);
        consider(t);
        if (stage === 'outside') knock(t);
        else {
          if (back) comeBack(t);
          chase(t);
          mend(t);
          welcome(t);
          if (mine.seat !== null && room && !back) {
            const due = t - beatAt >= BEAT;
            if (sender.flush(t, due ? () => beat(t) : null) && due) beatAt = t;
          }
        }
      }
      clean(t);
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
      const owned = ([who, own]: [string, Cells]) => {
        const id = idOf(who);
        return id === null || own.empty() ? [] : [[id, Object.fromEntries(own.live())] as const];
      };
      return {
        stage: stage === 'over' ? 'over' : fellAt !== null || back ? 'fallen' : stage === 'in' ? 'in' : 'coming',
        host: host && idOf(host),
        people: [...peers].filter(([, p]) => p.wired || isKept(p)).map(([who, p]) => ({ ...p.person, who, here: isHere(p, lately(t)), trip: p.trip === null ? null : Math.round(p.trip) })),
        state: Object.fromEntries(shared.live()),
        mine: Object.fromEntries([...owns].flatMap(owned)),
        time: clock.read(),
      };
    },
  };
}
