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
 * - Two may have made one. The one with the lower name is the key, for
 *   everybody, and nobody has to agree on it.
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
/** Nobody makes a new one so often. */
const KEYS_MOST = 6;

export type KeyKeeper = ReturnType<typeof keyKeeper>;

export function keyKeeper({ table, me, seat, others, sealTo, openFrom, say, got, now = Date.now, make = makeKey }: {
  table: string;
  me: string;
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
  make?: () => TableKey;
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

  /** How long I wait for the ones before me to do it. */
  const wait = (): number => {
    const mine = seat();
    return mine === null ? 0 : others().filter((o) => o.seat !== null && o.seat < mine).length * EACH_WAITS;
  };
  const owe = (who: string, at = now() + wait()) => {
    if (key && has.get(who) !== key.kid && !due.has(who)) due.set(who, at);
  };
  const adopt = (next: TableKey) => {
    if (known.has(next.kid) || known.size >= KEYS_MOST) return;
    known.set(next.kid, next);
    if (!key || next.kid < key.kid) {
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
      const box = await sealTo(who, JSON.stringify({ zwo: 'table-key', table, key: bytesToB64url(mine.key), has: others }));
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

  return {
    /** The one to seal with. */
    get key() {
      return key;
    },
    /** One to open with. */
    find: (kid: string) => known.get(kid),
    /** I opened the table, and nobody else can have one. */
    begin() {
      if (!key) adopt(make());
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
    /** Somebody spoke, sealed with this key. */
    spoke(who: string, kid: string) {
      if (has.get(who) === kid) return;
      has.set(who, kid);
      if (key?.kid === kid) due.delete(who);
      else owe(who);
    },
    async hear(who: string, talk: KeyTalk) {
      const from = others().find((o) => o.who === who);
      if (!from) return;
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
      // Whoever only watches has it from others, and has nothing to give.
      if (from.seat === null) return;
      try {
        const m = JSON.parse(await openFrom(who, talk.box)) as { zwo?: unknown; table?: unknown; key?: unknown; has?: unknown };
        const next = m.zwo === 'table-key' && m.table === table && typeof m.key === 'string' ? keyFrom(b64urlToBytes(m.key)) : null;
        if (!next) return;
        has.set(who, next.kid);
        for (const w of Array.isArray(m.has) ? m.has.slice(0, 40) : []) if (typeof w === 'string' && !has.has(w)) has.set(w, next.kid);
        adopt(next);
        // Theirs is not the one that stays.
        if (key && key.kid !== next.kid) owe(who);
      } catch {
        // Not for this phone, or from before one of the two was installed again. It is asked for again.
      }
    },
    /** A few times a second. */
    tick() {
      const t = now();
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
        if ((!seated.length && waited > ASKS_AFTER) || waited > MAKES_AFTER + (lowest ? 0 : wait())) adopt(make());
        return;
      }
      for (const [who, at] of due) {
        if (t < at || giving.has(who)) continue;
        due.delete(who);
        void give(who);
      }
    },
  };
}
