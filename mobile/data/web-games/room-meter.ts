/**
 * What goes through a room, for whoever makes the game: how much of what may be sent
 * is being sent, and what was said. Pure.
 */
export type Said = { n: number; at: number; from: string; to: number | null; fast: boolean; text: string };
/** A second of it, over the last few. */
export type Rate = { said: number; packets: number; letters: number; heard: number };

/** What the room lets a phone send in a second (docs/tech/creators.md, 6.5). */
export const MOST: Pick<Rate, 'said' | 'packets' | 'letters'> = { said: 60, packets: 20, letters: 64 * 1024 };
const OVER = 4;
const WORDS_MOST = 100;
/** Of one word: it is to be read, and the size is said beside it. */
const TEXT_MOST = 400;

export function roomMeter(now: () => number = Date.now) {
  let words: readonly (Said & { size: number })[] = [];
  let n = 0;
  const seconds = new Map<number, Rate>();
  const at = (): Rate => {
    const s = Math.floor(now() / 1000);
    let it = seconds.get(s);
    if (!it) {
      seconds.set(s, (it = { said: 0, packets: 0, letters: 0, heard: 0 }));
      for (const old of seconds.keys()) if (old < s - OVER) seconds.delete(old);
    }
    return it;
  };
  const word = (from: string, data: unknown, to: unknown, fast: unknown) => {
    const text = JSON.stringify(data ?? null) ?? 'null';
    words = [...words, { n: ++n, at: now(), from, to: Array.isArray(to) ? to.length : null, fast: fast === true, text: text.slice(0, TEXT_MOST), size: text.length }].slice(-WORDS_MOST);
  };
  return {
    out(bytes: number): void {
      const s = at();
      s.packets++;
      s.letters += bytes;
    },
    in(bytes: number): void {
      at().heard += bytes;
    },
    /** What the game of this phone did (6.2). */
    did(me: string, ops: unknown): void {
      if (!Array.isArray(ops)) return;
      for (const op of ops as unknown[]) {
        if (!Array.isArray(op) || op[0] !== 'msg') continue;
        at().said++;
        const { to, fast } = (op[2] ?? {}) as { to?: unknown; fast?: unknown };
        word(me, op[1], to, fast);
      }
    },
    heard: (from: string, data: unknown): void => word(from, data, null, false),
    clear(): void {
      words = [];
    },
    read(): { rate: Rate; words: typeof words } {
      // The second that is going on is not one yet.
      const s = Math.floor(now() / 1000);
      const sum: Rate = { said: 0, packets: 0, letters: 0, heard: 0 };
      for (let i = 1; i <= OVER; i++) {
        const it = seconds.get(s - i);
        if (it) for (const key of Object.keys(sum) as (keyof Rate)[]) sum[key] += it[key] / OVER;
      }
      return { rate: sum, words };
    },
  };
}
