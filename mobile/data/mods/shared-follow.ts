import type { Placed } from '@/data/mods/host';
import { bytesOf } from '@/data/mods/bytes';
import { answers, beginning, told, unanswered, writeAsk, writeStates, type Opened, type SharedLog, type Worked } from '@/data/mods/shared-log';

/**
 * How one mod, on this phone, follows what a chat shares (docs/tech/creators.md, 7.4).
 * Every phone works out the same by itself, from the first action. One that does not
 * have the first ones needs somebody to say how things were, and must know that it does,
 * or it would go on with something else than the others and tell it to whoever comes
 * after. So nothing here is remembered that can be looked up: what is missing is read
 * each time from the log and from what was kept. Pure: the log, the disk, the mod and
 * the time are given.
 */
export type FollowDoors = {
  id: string;
  /** Whoever is signed in. */
  me: string;
  log: Pick<SharedLog, 'load' | 'sync' | 'of' | 'begins' | 'lost' | 'now' | 'upto' | 'shut' | 'awaits' | 'tell'>;
  read: () => Promise<Worked | null>;
  /** Null: what was kept is of no use any more. */
  save: (it: Worked | null) => void;
  /** To the mod: `from` takes the place of everything that it had, and `round` comes back with what it works out from there. */
  give: (list: Placed[], from?: Worked, round?: number) => void;
  /** The mod is to say now how things are. */
  handOver: () => void;
  person: (userId: string) => string;
  /** Whether something of this mod may be written in the chat. */
  mayWrite: () => boolean;
  warn: (words: string) => void;
  later: (f: () => void, ms: number) => void;
  now?: () => number;
  luck?: () => number;
};
export type Following = {
  /** Gives the mod what is on this phone. */
  begin: () => Promise<void>;
  /** From the log. `opened`: some that came before and could not be opened until now. */
  heard: (list: Opened[], opened: boolean) => void;
  /** The server was asked, so it is known what is missing. */
  settle: () => void;
  /** What the mod worked out. */
  keep: (it: Worked, round: number) => void;
  whole: () => boolean;
};

/** An answer goes in one entry, and those have an end. In bytes. */
const TOLD_MOST = 44 * 1024;
const ASKS_EVERY = 60_000;
/**
 * After this long without an answer, whoever asked tells the best that they have, and all go on from there. Somebody who has
 * it all and comes back later says so, and then everybody goes on from that instead.
 */
const NOBODY = 10 * 60_000;
const ANSWERS_EVERY = 20_000;
/** Whoever is missing something lets the others speak first. */
const WEAK_WAITS = 20_000;
/** For the mod to hand over what it has. */
const HANDS_OVER = 400;
/** After so many entries, of any mod, it hands over: the log lets go of old ones, and what they did has to be kept by then. */
const HANDS_EVERY = 500;

export function follow(d: FollowDoors): Following {
  const now = d.now ?? Date.now;
  const luck = d.luck ?? (() => Math.random());
  let kept: Worked | null = null;
  /** What the mod was given to go on from. */
  let stands: Worked = { upto: 0, states: {} };
  let ready = false;
  /** The server was asked at least once. Before that, an empty log says nothing. */
  let sure = false;
  let whole = false;
  /** Up to where the mod was given everything. */
  let reached = 0;
  let round = 0;
  let asking = false;
  let askedAt = -Infinity;
  let waiting = false;
  let handedAt = 0;
  /** What the mod worked out while something was missing. */
  let best: Worked | null = null;
  let answering = false;
  let answeredAt = -Infinity;
  let warned = false;

  const own = (): Opened[] => d.log.of(d.id);
  /** What everything that this phone has can be done on top of, or null when something before it is missing. */
  function base(): Worked | null {
    const least = Math.max(d.log.begins() - 1, d.log.lost(d.id));
    // One that it was worked out without may have opened since, also while this mod was resting.
    if (kept?.without?.length && own().some((it) => it.entry && kept!.without!.includes(it.seq))) {
      kept = null;
      d.save(null);
    }
    const mine = kept && kept.upto >= least ? kept : least === 0 ? { upto: 0, states: {} } : null;
    if (mine && !mine.partial) return mine;
    return told(own(), d.me, least, false) ?? mine ?? told(own(), d.me, least, true);
  }
  /** The mod may be further than what was kept of it, and what it has is as good. */
  const holds = (): boolean => whole && d.log.begins() - 1 <= reached;

  function anew(from: Worked): void {
    whole = true;
    reached = d.log.upto();
    stands = from;
    best = null;
    if (from !== kept && from.upto > 0) {
      kept = from;
      d.save(from);
    }
    // Those of this person go too when they are already in it: the mod may still be showing them as on their way.
    d.give(beginning(own(), from, d.person, d.me), from, ++round);
  }

  /** The last action that is in `upto`, or everything until now when there is none after it. */
  function covers(upto: number): number {
    const next = own().find((it) => it.entry && it.seq > upto);
    return next ? next.seq - 1 : Math.max(upto, d.log.upto());
  }

  /** Those that did not open and are not in what the mod has. */
  const without = (upto: number): number[] => [...(stands.without ?? []), ...d.log.shut().filter((seq) => seq > stands.upto && seq <= upto)];
  /** What this phone has is not all that there was. */
  const isWeak = (): boolean => !!stands.partial || without(d.log.upto()).length > 0;

  function ask(): void {
    if (asking || !d.mayWrite()) return;
    const list = own();
    const last = list.findLast((it) => it.asks && it.by === d.me);
    // One that was answered, or may have been in what is missing here, is of no use any more.
    if (last && last.seq >= d.log.begins() && !list.some((it) => it.seq > last.seq && answers(it, last.seq))) {
      const left = last.at + NOBODY - d.log.now();
      if (left <= 0) return tellBest();
      if (waiting) return;
      waiting = true;
      return d.later(() => {
        waiting = false;
        if (!whole) settle();
      }, left + 1000 + luck() * 30_000);
    }
    if (now() - askedAt < ASKS_EVERY) return;
    asking = true;
    askedAt = now();
    void d.log
      .tell(writeAsk(d.id))
      .then(() => d.log.sync())
      .catch(() => {})
      .then(() => {
        asking = false;
        settle();
      });
  }

  /** Nobody who has it all is there any more. It comes back as an answer to the question of this phone, and of everybody who asks. */
  function tellBest(): void {
    if (now() - answeredAt < ANSWERS_EVERY) return;
    answeredAt = now();
    d.handOver();
    d.later(() => {
      if (whole || !d.mayWrite()) return;
      const upto = Math.max(d.log.begins() - 1, covers(best?.upto ?? 0));
      const words = writeStates(d.id, { upto, states: best?.states ?? {}, partial: true });
      if (bytesOf(words) <= TOLD_MOST) d.log.tell(words).catch(() => {});
    }, HANDS_OVER);
  }

  /** One phone answers, whichever is first: each one waits a little, and says nothing if somebody else already did. */
  function answer(): void {
    if (answering) return;
    answering = true;
    d.later(
      () => {
        if (!whole || !unanswered(own(), isWeak())) return void (answering = false);
        d.handOver();
        d.later(() => {
          answering = false;
          const question = unanswered(own(), isWeak());
          if (!whole || !question || !d.mayWrite() || d.log.awaits()) return;
          const is = kept ?? (stands.upto === 0 && !own().some((it) => it.entry) ? stands : null);
          const upto = is ? covers(is.upto) : 0;
          // It did not hand over in time.
          if (!is || upto < question - 1) return answer();
          const words = writeStates(d.id, { upto, states: is.states, ...(isWeak() ? { partial: true } : {}) });
          if (bytesOf(words) > TOLD_MOST) return;
          answeredAt = now();
          d.log.tell(words).catch(() => {});
        }, HANDS_OVER);
      },
      Math.max(0, answeredAt + ANSWERS_EVERY - now()) + (isWeak() ? WEAK_WAITS : 0) + 800 + luck() * 4000,
    );
  }

  function settle(): void {
    if (!ready) return;
    sure = true;
    if (!holds()) {
      const from = base();
      whole = false;
      if (from) anew(from);
    }
    if (!whole) return ask();
    reached = d.log.upto();
    if (unanswered(own(), isWeak())) answer();
  }

  return {
    async begin() {
      const [it] = await Promise.all([d.read().catch(() => null), d.log.load()]);
      kept = it;
      // From here on nothing is waited for, so nothing falls between what is given now and what is heard next.
      ready = true;
      const from = base();
      if (from) return anew(from);
      const nothing = { upto: 0, states: {} };
      d.give(beginning(own(), nothing, d.person, d.me), nothing, ++round);
    },
    heard(list, opened) {
      // What comes before `begin` is over is in the log, and goes with everything else.
      if (!ready) return;
      const mine = list.filter((it) => it.id === d.id);
      // What the mod has was worked out without them. What somebody told this phone was not.
      if (opened && mine.some((it) => it.seq > stands.upto || stands.without?.includes(it.seq))) whole = false;
      // Somebody who has it all is back.
      if (stands.partial && mine.some((it) => it.states && !it.states.partial)) whole = false;
      if (!holds()) {
        whole = false;
        const from = base();
        if (from) anew(from);
        else if (mine.length) d.give(beginning(mine, null, d.person));
        if (!whole && sure) ask();
      } else {
        reached = d.log.upto();
        const placed = beginning(mine, null, d.person);
        if (placed.length) d.give(placed);
      }
      if (whole && mine.some((it) => it.asks)) answer();
      if (d.log.upto() - handedAt < HANDS_EVERY) return;
      handedAt = d.log.upto();
      d.handOver();
    },
    settle,
    keep(it, of) {
      // What it says may be from before it was given something else.
      if (of !== round) return;
      const upto = covers(it.upto);
      if (!whole) return void (best = { upto, states: it.states });
      if (!(sure || kept) || (kept && upto <= kept.upto)) return;
      const missing = without(upto);
      kept = { upto, states: it.states, ...(missing.length ? { without: missing } : {}), ...(stands.partial ? { partial: true } : {}) };
      d.save(kept);
      if (warned || bytesOf(writeStates(d.id, kept)) <= TOLD_MOST) return;
      warned = true;
      d.warn('What is shared here is larger than 44 KB, so whoever comes to the chat later cannot be told how things are. Keep less in it.');
    },
    whole: () => whole,
  };
}
