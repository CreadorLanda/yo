/**
 * What goes from phone to phone in a room, and how it is read. Whatever comes
 * from another phone is somebody else's word: it is put into one of the shapes
 * below, or all of it is left out. Pure.
 */

/** A room is known by when it was born and by a number it drew then. Of two that meet, the older one stays. */
export type RoomId = readonly [born: number, seed: number];
/**
 * Where a player's line is: which life of theirs, and the number of the last thing heard in it. For somebody
 * who is not here to say it, also the sum of what is their own.
 */
export type Mark = readonly [life: number, got: number, own?: number];

/**
 * One thing that a player said. `0`: it was for somebody else.
 * `m`: a message, with a 1 when it was for this phone alone. `s` and `o`: a
 * value for everybody and one of the player's own, with the time it was written.
 * Without a value, it was taken out.
 */
export type Said = 0 | readonly ['m', data: unknown, alone?: 1] | readonly ['s' | 'o', key: string, n: number, value?: unknown];

/** A name with its value and who wrote it, or without a value. */
export type Row = readonly [key: string, n: number, by: string, value?: unknown];
export type Run = readonly [who: string, life: number, first: number, said: readonly Said[]];

/** Once a second, from each player who has the room. */
export type Beat = {
  room: RoomId;
  /** The last number of their line, and the sum of what is their own. */
  top: number;
  own: number;
  /** Their phone's clock, to be sent back. */
  ping: number;
  /** They know that they lost something, and are asking for it. */
  torn?: 1;
  /** From the host: the time, the sum of what is shared, how far it has heard each one, and the pings, with how long it held them. */
  time?: number;
  sum?: number;
  has?: Record<string, Mark>;
  echo?: Record<string, readonly [ping: number, held: number]>;
};

export type Ask = {
  ping: number;
  /** It is for the one it was sent to, whoever the host is. */
  you?: 1;
  /** The whole of the room, or only what is that player's own. */
  want?: 'all' | 'own';
  /** What was heard of each line: what comes after is wanted. */
  has?: Record<string, Mark>;
};

export type Give = {
  room: RoomId;
  /** From whoever answers for the room: the time, and in `has` how far everybody was heard. From another, only their own. */
  time?: number;
  has: Record<string, Mark>;
  /** The one of the question. Nobody asked, when it is left out. */
  ping?: number;
  shared?: Row[];
  own?: Record<string, Row[]>;
  runs?: Run[];
};

export type Packet = {
  /** Of the sender: another one each time a game is opened. */
  life: number;
  line?: { first: number; said: Said[] };
  /** What may be lost: only the newest of these is heard. */
  fast?: { turn: number; said: Said[] };
  beat?: Beat;
  ask?: Ask;
  give?: Give;
};

/** What is nested deeper than this breaks whoever reads it next. */
const DEEP = 32;
const SAID_MOST = 512;
const NAMES_MOST = 40;
const ROWS_MOST = 4096;

const isCount = (v: unknown): v is number => typeof v === 'number' && Number.isSafeInteger(v) && v >= 0;
const isTime = (v: unknown): v is number => typeof v === 'number' && v >= 0 && v < 1e14;
const isWho = (v: unknown): v is string => typeof v === 'string' && v.length > 0 && v.length <= 80 && v !== '__proto__';
const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

/** Letters of any language, in one line and not too many. */
export const isKey = (v: unknown): v is string => typeof v === 'string' && v.length > 0 && v.length <= 64 && v !== '__proto__' && !/\p{Cc}/u.test(v);

export const isShallow = (v: unknown, left = DEEP): boolean =>
  typeof v !== 'object' || v === null || (left > 0 && Object.values(v).every((x) => isShallow(x, left - 1)));

/** Raised by whatever is not in shape: a packet is taken whole or not at all. */
class Nonsense extends Error {}
function must(ok: boolean): asserts ok {
  if (!ok) throw new Nonsense();
}

function readSaid(raw: unknown): Said {
  if (raw === 0) return 0;
  must(Array.isArray(raw) && raw.length >= 2);
  const [kind, a, n, value] = raw as unknown[];
  if (kind === 'm') {
    must(isShallow(a));
    return n === 1 ? ['m', a, 1] : ['m', a];
  }
  must((kind === 's' || kind === 'o') && isKey(a) && isCount(n) && isShallow(value));
  return raw.length > 3 ? [kind, a, n, value] : [kind, a, n];
}
function readLine(raw: unknown): Said[] {
  must(Array.isArray(raw) && raw.length <= SAID_MOST);
  return raw.map(readSaid);
}
const readRoom = (raw: unknown): RoomId => {
  must(Array.isArray(raw) && isTime(raw[0]) && isCount(raw[1]));
  return [raw[0], raw[1]];
};
/** A few names, each with something that `read` understands. */
function readBy<T>(raw: unknown, read: (v: unknown) => T): Record<string, T> {
  must(isObject(raw));
  const all = Object.entries(raw);
  must(all.length <= NAMES_MOST && all.every(([who]) => isWho(who)));
  return Object.fromEntries(all.map(([who, v]) => [who, read(v)]));
}
const readMark = (raw: unknown): Mark => {
  must(Array.isArray(raw) && isCount(raw[0]) && isCount(raw[1]));
  return isCount(raw[2]) ? [raw[0], raw[1], raw[2]] : [raw[0], raw[1]];
};
function readRows(raw: unknown): Row[] {
  must(Array.isArray(raw) && raw.length <= ROWS_MOST);
  return raw.map((r: unknown) => {
    must(Array.isArray(r) && isKey(r[0]) && isCount(r[1]) && isWho(r[2]) && isShallow(r[3]));
    return r.length > 3 ? [r[0], r[1], r[2], r[3]] : [r[0], r[1], r[2]];
  });
}
function readRuns(raw: unknown): Run[] {
  must(Array.isArray(raw) && raw.length <= NAMES_MOST);
  return raw.map((r: unknown) => {
    must(Array.isArray(r) && isWho(r[0]) && isCount(r[1]) && isCount(r[2]));
    return [r[0], r[1], r[2], readLine(r[3])];
  });
}

function readBeat(raw: unknown): Beat {
  must(isObject(raw));
  const { top, own, ping, time, sum } = raw;
  must(isCount(top) && isCount(own) && isTime(ping));
  const beat: Beat = { room: readRoom(raw.room), top, own, ping };
  if (raw.torn) beat.torn = 1;
  if (time !== undefined) {
    must(isTime(time) && isCount(sum));
    beat.time = time;
    beat.sum = sum;
    beat.has = readBy(raw.has, readMark);
    beat.echo = readBy(raw.echo, (v): readonly [number, number] => {
      must(Array.isArray(v) && isTime(v[0]) && isTime(v[1]));
      return [v[0], v[1]];
    });
  }
  return beat;
}
function readAsk(raw: unknown): Ask {
  must(isObject(raw) && isTime(raw.ping));
  const ask: Ask = { ping: raw.ping };
  if (raw.you) ask.you = 1;
  if (raw.want === 'all' || raw.want === 'own') ask.want = raw.want;
  if (raw.has !== undefined) ask.has = readBy(raw.has, readMark);
  return ask;
}
function readGive(raw: unknown): Give {
  must(isObject(raw));
  const give: Give = { room: readRoom(raw.room), has: readBy(raw.has, readMark) };
  if (raw.time !== undefined) {
    must(isTime(raw.time));
    give.time = raw.time;
  }
  if (raw.ping !== undefined) {
    must(isTime(raw.ping));
    give.ping = raw.ping;
  }
  if (raw.shared !== undefined) give.shared = readRows(raw.shared);
  if (raw.own !== undefined) give.own = readBy(raw.own, readRows);
  if (raw.runs !== undefined) give.runs = readRuns(raw.runs);
  return give;
}

/** Null when it is not in shape. */
export function readPacket(text: string): Packet | null {
  try {
    const raw: unknown = JSON.parse(text);
    must(isObject(raw) && isCount(raw.life));
    const packet: Packet = { life: raw.life };
    const part = (v: unknown): [number, Said[]] => {
      must(Array.isArray(v) && isCount(v[0]) && v[0] > 0);
      return [v[0], readLine(v.slice(1))];
    };
    if (raw.line !== undefined) {
      const [first, said] = part(raw.line);
      packet.line = { first, said };
    }
    if (raw.fast !== undefined) {
      const [turn, said] = part(raw.fast);
      packet.fast = { turn, said };
    }
    if (raw.beat !== undefined) packet.beat = readBeat(raw.beat);
    if (raw.ask !== undefined) packet.ask = readAsk(raw.ask);
    if (raw.give !== undefined) packet.give = readGive(raw.give);
    return packet;
  } catch {
    return null;
  }
}

export const writePacket = ({ life, line, fast, ...rest }: Packet): string =>
  JSON.stringify({ life, ...(line && { line: [line.first, ...line.said] }), ...(fast && { fast: [fast.turn, ...fast.said] }), ...rest });
