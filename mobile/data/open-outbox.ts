import { useSyncExternalStore } from 'react';

/** Written here and not there yet. */
export type OnItsWay = {
  /** `tmp_<ms>`, as any message on its way. */
  id: string;
  /** When it was written. */
  at: string;
  failed: boolean;
};

export type Outbox<W, S> = {
  waiting: W[];
  /** What went out from here, for as long as something of it is of use. */
  sent: S[];
  /** The row each of those had before: see data/land-sent.ts. */
  rows: ReadonlyMap<string, string>;
};

/** How many that went out are remembered. */
const KEPT = 30;

/**
 * What was written in conversations outside the encrypted chats (a channel,
 * someone on Instagram) and is on its way. It is here and not in the screen, so
 * leaving does not lose what did not go out, which stays to be tried again.
 *
 * `go` sends one. It says what it became, and what to do once it is no longer
 * on its way. `keep` writes down what it already got done, so another try does
 * not do it twice, and is false when whoever wrote it is gone.
 */
export function makeOutbox<W extends OnItsWay, S extends { id: string }>({
  go,
  onFail,
  disk,
}: {
  go: (place: string, what: W, keep: (done: Partial<W>) => boolean) => Promise<{ sent: S; after?: () => void }>;
  onFail?: (place: string, error: unknown) => void;
  /** Where it is written down as well, for when the system closes the app. Without it, closing is losing it. */
  disk?: {
    keep: (id: string, it: { place: string; what: W }) => Promise<{ place: string; what: W }>;
    forget: (id: string) => Promise<void>;
    left: () => Promise<{ id: string; what: { place: string; what: W } }[]>;
  };
}) {
  const EMPTY: Outbox<W, S> = { waiting: [], sent: [], rows: new Map() };
  const boxes = new Map<string, Outbox<W, S>>();
  /** One at a time in each place, or they would arrive out of order. */
  const lines = new Map<string, Promise<void>>();
  const listeners = new Set<() => void>();
  /** Changes on sign-out: what was on its way is nobody's by then. */
  let session = 0;
  let last = 0;
  /** Written down already, or never to be. */
  const written = new Set<string>();

  const of = (place: string) => boxes.get(place) ?? EMPTY;
  const put = (place: string, how: (box: Outbox<W, S>) => Partial<Outbox<W, S>>) => {
    const box = of(place);
    boxes.set(place, { ...box, ...how(box) });
    listeners.forEach((l) => l());
  };
  const change = (place: string, id: string, how: Partial<W>) =>
    put(place, (b) => ({ waiting: b.waiting.map((w) => (w.id === id ? { ...w, ...how } : w)) }));

  const send = async (place: string, id: string): Promise<void> => {
    const mine = session;
    let what = of(place).waiting.find((w) => w.id === id);
    if (!what || what.failed) return;
    const live = () => mine === session;
    try {
      if (disk && !written.has(id)) {
        written.add(id);
        ({ what } = await disk.keep(id, { place, what }));
        if (!live()) return;
        change(place, id, what);
      }
      const { sent, after } = await go(place, what, (done) => {
        if (live()) change(place, id, done);
        return live();
      });
      if (!live()) return;
      put(place, (b) => ({
        waiting: b.waiting.filter((w) => w.id !== id),
        sent: [...b.sent.filter((s) => s.id !== sent.id), sent].slice(-KEPT),
        rows: new Map([...b.rows, [sent.id, id] as [string, string]].slice(-KEPT)),
      }));
      void disk?.forget(id);
      after?.();
    } catch (e) {
      if (!live()) return;
      change(place, id, { failed: true } as Partial<W>);
      onFail?.(place, e);
    }
  };
  const line = (place: string, id: string) => {
    lines.set(place, (lines.get(place) ?? Promise.resolve()).then(() => send(place, id)));
  };

  return {
    use: (place: string): Outbox<W, S> =>
      useSyncExternalStore(
        (l) => {
          listeners.add(l);
          return () => listeners.delete(l);
        },
        () => of(place),
        () => EMPTY,
      ),
    add(place: string, what: Omit<W, keyof OnItsWay>): void {
      last = Math.max(last + 1, Date.now());
      const w = { ...what, id: `tmp_${last}`, at: new Date(last).toISOString(), failed: false } as unknown as W;
      put(place, (b) => ({ waiting: [...b.waiting, w] }));
      line(place, w.id);
    },
    retry(place: string, id: string): void {
      if (!of(place).waiting.some((w) => w.id === id && w.failed)) return;
      change(place, id, { failed: false } as Partial<W>);
      line(place, id);
    },
    drop(place: string, ids: string[]): void {
      for (const id of ids) void disk?.forget(id);
      if (ids.length > 0) put(place, (b) => ({ waiting: b.waiting.filter((w) => !ids.includes(w.id)) }));
    },
    /** What was on its way when the app was closed, each to be tried again. `arrived` says of one that it did, all the same. How many are left. */
    async restore(arrived: (place: string, what: W) => Promise<boolean>): Promise<number> {
      const mine = session;
      let left = 0;
      for (const { id, what: it } of (await disk?.left()) ?? []) {
        if (of(it.place).waiting.some((w) => w.id === id)) continue;
        const there = await arrived(it.place, it.what);
        if (mine !== session) return 0;
        if (there) {
          await disk?.forget(id);
          continue;
        }
        written.add(id);
        put(it.place, (b) => ({ waiting: [{ ...it.what, failed: true }, ...b.waiting] }));
        left += 1;
      }
      return left;
    },
    reset(): void {
      session += 1;
      written.clear();
      boxes.clear();
      lines.clear();
      listeners.forEach((l) => l());
    },
  };
}

/** Thrown by a `go` whose person signed out meanwhile: nobody is told. */
export class Gone extends Error {}
