/**
 * What this phone says in a room, joined into few packets. A message goes in the
 * line, or fast when the game can do without it. A value goes in the line too,
 * and when it changes all the time it goes fast in between, so that something
 * that moves does not wait for what was lost on the way. Pure.
 */
import type { Cells, Written } from './room-cells';
import type { Beat, Packet, Said } from './room-packet';
import { remember, type Logged, type Voice } from './room-voice';

/** Says how many letters it took. */
export type Send = (packet: Omit<Packet, 'life'>, how?: { to?: string[]; fast?: boolean }) => number;

/** Messages from the game: this many at once, and this many a second after that. */
const WORDS = { atOnce: 120, aSecond: 60 };
/** Packets a second, and letters. The others hear twice as much (HEARD in room.ts), so that nobody who keeps to this is ever too loud. */
const PACKETS = { atOnce: 4, aSecond: 20 };
const LETTERS = { atOnce: 256 * 1024, aSecond: 64 * 1024 };
/** What may wait to be sent: the wire is down, or there is too much of it. */
const WAITING = { most: 256, size: 256 * 1024 };
/** A packet is closed at this size, or with the first thing in it. */
const FULL = { size: 12 * 1024, said: 200 };
/** A value that changes all the time is written in the line only this often. */
const HOT = 400;
/** What is larger than this does not go fast: in more than a few pieces, one of them is always lost. */
const FAST_MOST = 1000;

/** Holds the pen on one name: when it last wrote it in the line, and what it has still to write. */
type Pen = { kind: 's' | 'o'; key: string; firmAt: number; due: boolean; queued: boolean };
type Waiting = { pen: Pen } | { said: Said; to?: string[]; size: number };

export function roomSender({ line, cells, send, others, who }: {
  /** This phone's own line, in the life it is in. */
  line(): Voice;
  cells(kind: 's' | 'o'): Cells;
  send: Send;
  /** The other phones on the wire. */
  others(): string[];
  who: string;
}) {
  let waiting: Waiting[] = [];
  let size = 0;
  let quick: { said: Said; to?: string[]; size: number }[] = [];
  const pens = new Map<string, Pen>();
  let turn = 0;
  let words = WORDS.atOnce;
  let packets = 2;
  let letters = LETTERS.atOnce;
  let filledAt: number | null = null;
  let lineLast = false;

  const refill = (t: number) => {
    const s = Math.max(0, t - (filledAt ?? t)) / 1000;
    filledAt = t;
    words = Math.min(WORDS.atOnce, words + s * WORDS.aSecond);
    packets = Math.min(PACKETS.atOnce, packets + s * PACKETS.aSecond);
    letters = Math.min(LETTERS.atOnce, letters + s * LETTERS.aSecond);
  };

  /** What a pen has still to say, unless somebody wrote over it since. */
  const quickSize = () => quick.reduce((n, m) => n + m.size, 0);
  const writing = ({ kind, key }: Pen): Written | undefined => {
    const w = cells(kind).loose(key);
    return w?.by === who ? w : undefined;
  };
  const written = ({ kind, key }: Pen, w: Written): Said => (w.text === undefined ? [kind, key, w.n] : [kind, key, w.n, w.value]);
  const dip = (pen: Pen) => {
    if (pen.queued) return;
    pen.queued = true;
    waiting.push({ pen });
  };

  const sendFast = (beat: Beat | undefined) => {
    const said: Said[] = [];
    if (letters > 0) {
      let left = FULL.size - quickSize();
      for (const m of quick) if (!m.to) said.push(m.said);
      for (const pen of pens.values()) {
        if (!pen.due || pen.queued) continue;
        const w = writing(pen);
        if ((w?.text?.length ?? 0) > FAST_MOST) continue;
        left -= sizeOf({ pen }, w);
        if (left < 0 || said.length >= FULL.said) break;
        pen.due = false;
        if (w) said.push(written(pen, w));
      }
      for (const { said: one, to } of quick) if (to) letters -= send({ fast: { turn: ++turn, said: [one] } }, { to, fast: true });
    }
    // What is fast does not wait: it goes now or not at all.
    quick = [];
    if (said.length || beat) letters -= send({ ...(said.length && { fast: { turn: ++turn, said } }), ...(beat && { beat }) }, { fast: true });
  };

  /** The next of what waits, as it goes in the line. Null when it is no longer worth saying. */
  const take = (x: Waiting, t: number): Logged | null => {
    if (!('pen' in x)) {
      size -= x.size;
      return { ...x, at: t };
    }
    const { pen } = x;
    const w = writing(pen);
    pen.queued = pen.due = false;
    pen.firmAt = t;
    if (!w) return null;
    // From here on it is as firm on this phone as it will be on the others.
    cells(pen.kind).put(pen.key, w, true, t);
    return { said: written(pen, w), size: sizeOf({ pen }, w), at: t };
  };
  const sizeOf = (x: Waiting, w = 'pen' in x ? writing(x.pen) : undefined) => ('pen' in x ? (w?.text?.length ?? 0) + x.pen.key.length + 24 : x.size);

  const sendLine = (t: number) => {
    const batch: Logged[] = [];
    let all = 0;
    while (waiting.length && batch.length < FULL.said) {
      const next = sizeOf(waiting[0]);
      if (batch.length && all + next > FULL.size) break;
      const x = take(waiting.shift()!, t);
      if (!x) continue;
      batch.push(x);
      all += next;
    }
    if (!batch.length) return;
    const first = line().got + 1;
    for (const x of batch) remember(line(), x);
    const heardBy = (one?: string) => batch.map((x) => (x.to && !(one && x.to.includes(one)) ? 0 : x.said));
    const some = new Set(batch.flatMap((x) => x.to ?? []));
    if (!batch.some((x) => x.to)) {
      letters -= send({ line: { first, said: heardBy() } });
      return;
    }
    // What is for some goes to them alone, and the others are told that there was something.
    for (const one of some) letters -= send({ line: { first, said: heardBy(one) } }, { to: [one] });
    const rest = others().filter((one) => !some.has(one));
    if (rest.length) letters -= send({ line: { first, said: heardBy() } }, { to: rest });
  };

  return {
    /** A message of the game. False: it is too much, and is not sent. */
    say(said: Said, length: number, { to, fast }: { to?: string[]; fast?: boolean }, t: number): boolean {
      refill(t);
      const quickly = fast && length <= FAST_MOST;
      if (words < 1 || (quickly ? quickSize() + length > FULL.size : waiting.length >= WAITING.most || size + length > WAITING.size)) return false;
      words--;
      if (quickly) quick.push({ said, to, size: length });
      else {
        // Whoever hears it finds what was written before it.
        for (const pen of pens.values()) if (writing(pen)) dip(pen);
        waiting.push({ said, to, size: length });
        size += length;
      }
      return true;
    },
    /** Something was written under a name, and is to be told. */
    write(kind: 's' | 'o', key: string, t: number) {
      const name = kind + key;
      let pen = pens.get(name);
      if (!pen) pens.set(name, (pen = { kind, key, firmAt: -Infinity, due: false, queued: false }));
      pen.due = true;
      if (t - pen.firmAt >= HOT) dip(pen);
    },
    /** Whatever is sent counts, whoever sends it. */
    spend(n: number) {
      packets -= n;
    },
    /** Sends what there is, as far as it may. The beat goes along when it is time for one: says whether it went. */
    flush(t: number, beat: (() => Beat) | null): boolean {
      refill(t);
      for (const [name, pen] of pens) {
        if (pen.queued || t - pen.firmAt < HOT) continue;
        if (writing(pen)) dip(pen);
        else pens.delete(name);
      }
      if (packets < 1) return false;
      const fast = !!beat || quick.length > 0 || [...pens.values()].some((pen) => pen.due && !pen.queued);
      const slow = waiting.length > 0 && letters > 0;
      // With one packet left they take turns.
      const both = packets >= 2;
      const goes = fast && (both || !slow || lineLast);
      if (goes) sendFast(beat?.());
      if (slow && (both || !goes)) sendLine(t);
      if (fast && slow) lineLast = !goes || both;
      return goes;
    },
    /** What was not sent never will be. */
    clear() {
      waiting = [];
      size = 0;
      quick = [];
      pens.clear();
    },
  };
}
