import { b64urlToBytes, bytesToB64url } from '@/data/crypto/encoding';
import { keyFrom, makeKey, type TableKey } from '@/data/web-games/sealed';

/**
 * How the key of a table gets to each phone at it (docs/tech/creators.md, 6.1).
 * It goes from one phone to another, sealed with the same sessions as messages,
 * and the server only passes it on.
 *
 * - Whoever opened the table makes it. If they are not there to give it, the
 *   lowest seat makes one after a while.
 * - Of those who have it, the one in the lowest seat gives it to whoever comes.
 *   The others wait a little, each a little more, and do it only if that one did
 *   not. Whoever only watches cannot speak, so cannot ask: they are given it.
 * - Somebody left the table for good: the lowest seat makes a new one, so that
 *   what they were given opens nothing that is said after. A key says at which
 *   version of the table it was made, and none is taken from a version that is
 *   still to come: nobody can make one today that outlives their leaving.
 * - There may be many, made at once or by somebody who means harm. The newest
 *   is the key, and of two as new the one with the lower name. Everybody finds
 *   the same one, and nobody has to agree on it.
 *
 * Pure: time, the wire and the sessions of messages are given to it.
 */
export type KeyTalk =
  /** The key, for one person alone. */
  | { t: 'key'; box: string }
  /** Somebody was given it, so nobody else has to. */
  | { t: 'gave'; to: string; kid: string }
  /** I have none. */
  | { t: 'none' };

/** Null for what is not of this. */
export function readTalk(raw: unknown): KeyTalk | null {
  const m = raw as Record<string, unknown> | null | undefined;
  if (m?.t === 'key') return typeof m.box === 'string' && m.box.length < 8192 ? { t: 'key', box: m.box } : null;
  if (m?.t === 'gave') return typeof m.to === 'string' && typeof m.kid === 'string' && m.kid.length < 20 ? { t: 'gave', to: m.to.slice(0, 80), kid: m.kid } : null;
  return m?.t === 'none' ? { t: 'none' } : null;
}

/** Each one after the first waits this much more before giving it. */
const EACH_WAITS = 700;
/** Without a key: asks this long after coming in, again every so often, and in the end makes one. */
const ASKS_AFTER = 900;
const ASKS_EVERY = 1500;
const MAKES_AFTER = 5000;
/** A phone that was given it and still speaks as if it had none is given it again. */
const AGAIN_AFTER = 2500;
/** Something went wrong with the session of messages. Later each time, and not for ever. */
const RETRIES = [1500, 4000, 10_000];
/** To open what is still on its way. With one more, the worst goes. */
const KEYS_MOST = 6;
/** Whoever is not the lowest gives that one this long to make the new key. */
const NEW_AFTER = 1500;
/** Opening costs. After a box that brought nothing of use, the next one of the same person waits: twice as long each time. */
const REST = { least: 250, first: 1000, most: 32_000 };

/** The newer one, and of two as new the one with the lower name. */
const isBetter = (a: TableKey, b: TableKey): boolean => (a.gen === b.gen ? a.kid < b.kid : a.gen > b.gen);

type Box = { box?: string; busy: boolean; /** How many in a row were of no use. */ bad: number; /** Not before. */ at: number };

export type KeyKeeper = ReturnType<typeof keyKeeper>;

export function keyKeeper({ table, me, version, seat, others, sealTo, openFrom, say, got, now = Date.now, make = makeKey }: {
  table: string;
  me: string;
  /** The one of the table, as the server told this phone last. */
  version: () => number;
  /** Mine, null when I only watch. */
  seat: () => number | null;
  /** The others who are on the wire now, and where they sit. */
  others: () => readonly { who: string; seat: number | null }[];
  sealTo: (who: string, text: string) => Promise<string>;
  openFrom: (who: string, box: string) => Promise<string>;
  say: (talk: KeyTalk, to?: string) => void;
  /** There is a key to open with, which may not be the one to seal with. */
  got: (key: TableKey) => void;
  now?: () => number;
  make?: (gen: number) => TableKey;
}) {
  const known = new Map<string, TableKey>();
  let key: TableKey | null = null;
  let since = now();
  let askedAt = -Infinity;
  /** Which key each one is known to have, and when they are to be given ours. */
  const has = new Map<string, string>();
  const due = new Map<string, number>();
  const gaveAt = new Map<string, number>();
  const tries = new Map<string, number>();
  const giving = new Set<string>();
  /** Somebody left when the table had this version, and a key from before is not to stay. */
  let need = 0;
  let needAt = 0;
  /** What each one sent and was not opened yet: only the last one. */
  const boxes = new Map<string, Box>();
  /** Keys from a version of the table that has not come to this phone. */
  const early = new Map<string, TableKey>();

  /** How long I wait for the ones before me to do it. */
  const wait = (): number => {
    const mine = seat();
    return mine === null ? 0 : others().filter((o) => o.seat !== null && o.seat < mine).length * EACH_WAITS;
  };
  const owe = (who: string, at = now() + wait()) => {
    if (key && has.get(who) !== key.kid && !due.has(who)) due.set(who, at);
  };
  const adopt = (next: TableKey) => {
    if (known.has(next.kid)) return;
    known.set(next.kid, next);
    if (known.size > KEYS_MOST) {
      const worst = [...known.values()].reduce((a, b) => (isBetter(a, b) ? b : a));
      known.delete(worst.kid);
      if (worst === next) return;
    }
    if (!key || isBetter(next, key)) {
      key = next;
      due.clear();
      for (const { who } of others()) owe(who);
    }
    got(next);
  };
  const give = async (who: string) => {
    const mine = key!;
    giving.add(who);
    try {
      // With who else has it, or whoever comes would give it again to everybody who was there.
      const others = [...has].flatMap(([w, kid]) => (kid === mine.kid ? [w] : []));
      const box = await sealTo(who, JSON.stringify({ zwo: 'table-key', table, key: bytesToB64url(mine.key), gen: mine.gen, has: others }));
      say({ t: 'key', box }, who);
      say({ t: 'gave', to: who, kid: mine.kid });
      has.set(who, mine.kid);
      gaveAt.set(who, now());
      tries.delete(who);
    } catch {
      const n = tries.get(who) ?? 0;
      tries.set(who, n + 1);
      if (n < RETRIES.length) due.set(who, now() + RETRIES[n]);
    } finally {
      giving.delete(who);
    }
  };

  /** Opens the last box that somebody sent, one at a time for each. */
  const openOf = async (who: string): Promise<void> => {
    const it = boxes.get(who);
    const from = others().find((o) => o.who === who);
    if (!it?.box || it.busy || now() < it.at) return;
    const { box } = it;
    it.box = undefined;
    // Whoever only watches has it from others, and has nothing to give.
    if (!from || from.seat === null) return;
    it.busy = true;
    let useful = false;
    try {
      const m = JSON.parse(await openFrom(who, box)) as { zwo?: unknown; table?: unknown; key?: unknown; gen?: unknown; has?: unknown };
      const next = m.zwo === 'table-key' && m.table === table && typeof m.key === 'string' && typeof m.gen === 'number' ? keyFrom(b64urlToBytes(m.key), m.gen) : null;
      if (next) {
        // One that is as new as ours is no news, even if it is the one that stays. There is seldom more than one.
        useful = !key || known.has(next.kid) || next.gen > key.gen;
        has.set(who, next.kid);
        for (const w of Array.isArray(m.has) ? m.has.slice(0, 40) : []) if (typeof w === 'string' && !has.has(w)) has.set(w, next.kid);
        take(who, next);
      }
    } catch {
      // Not for this phone, or from before one of the two was installed again. It is asked for again.
    }
    it.busy = false;
    it.bad = useful ? 0 : it.bad + 1;
    it.at = now() + (useful ? REST.least : Math.min(REST.most, REST.first * 2 ** (it.bad - 1)));
  };
  const take = (who: string, next: TableKey) => {
    if (next.gen > version()) {
      early.set(who, next);
      return;
    }
    early.delete(who);
    adopt(next);
    // Theirs is not the one that stays.
    if (key && key.kid !== next.kid) owe(who);
  };

  return {
    /** The one to seal with. */
    get key() {
      return key;
    },
    /** One to open with. */
    find: (kid: string) => known.get(kid),
    /** I opened the table, and nobody else can have one. */
    begin() {
      if (!key) adopt(make(version()));
    },
    /** The wire is open, or open again. */
    open() {
      since = now();
      askedAt = -Infinity;
    },
    came(who: string) {
      // Whatever they had, it may be another phone, or one that was closed.
      has.delete(who);
      tries.delete(who);
      due.delete(who);
      owe(who);
    },
    went(who: string) {
      has.delete(who);
      due.delete(who);
    },
    /** Somebody left the table, and not only the wire. The table has a new version by now. */
    gone() {
      need = version();
      needAt = now();
    },
    /** Somebody seals with a key that is not here. They may have it from a person who tells everybody something else. */
    strange(who: string, kid: string) {
      if (!key || known.has(kid) || now() - (gaveAt.get(who) ?? -Infinity) < AGAIN_AFTER) return;
      has.set(who, kid);
      owe(who);
    },
    /** Somebody spoke, sealed with this key. */
    spoke(who: string, kid: string) {
      if (has.get(who) === kid) return;
      has.set(who, kid);
      if (key?.kid === kid) due.delete(who);
      else owe(who);
    },
    async hear(who: string, talk: KeyTalk) {
      if (!others().some((o) => o.who === who)) return;
      if (talk.t === 'none') {
        // Given a moment ago, it is on its way.
        if (now() - (gaveAt.get(who) ?? -Infinity) < AGAIN_AFTER) return;
        has.delete(who);
        owe(who);
        return;
      }
      if (talk.t === 'gave') {
        if (talk.kid !== key?.kid) return;
        has.set(talk.to, talk.kid);
        due.delete(talk.to);
        return;
      }
      const it: Box = boxes.get(who) ?? { busy: false, bad: 0, at: 0 };
      it.box = talk.box;
      boxes.set(who, it);
      await openOf(who);
    },
    /** A few times a second. */
    tick() {
      const t = now();
      for (const who of boxes.keys()) void openOf(who);
      for (const [who, next] of early) if (next.gen <= version()) take(who, next);
      const mine = seat();
      if (mine === null) return;
      if (!key) {
        const waited = t - since;
        const seated = others().filter((o) => o.seat !== null);
        if (seated.length && waited > ASKS_AFTER && t - askedAt > ASKS_EVERY) {
          askedAt = t;
          say({ t: 'none' });
        }
        // Whoever opened the table is not here, and the ones who are have none either.
        const lowest = !seated.some((o) => o.seat! < mine);
        if ((!seated.length && waited > ASKS_AFTER) || waited > MAKES_AFTER + (lowest ? 0 : wait())) adopt(make(version()));
        return;
      }
      if (key.gen < need) {
        const before = wait();
        if (t - needAt >= before + (before ? NEW_AFTER : 0)) adopt(make(version()));
      }
      for (const [who, at] of due) {
        if (t < at || giving.has(who)) continue;
        due.delete(who);
        void give(who);
      }
    },
  };
}
