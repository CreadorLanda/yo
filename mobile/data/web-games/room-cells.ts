/**
 * What is kept under names, by a room or by one player in it: the last one
 * written wins, the same on every phone whatever the order it arrives in. Pure.
 *
 * What came in the numbered line of whoever wrote it is firm: it reaches
 * everybody. What came fast is loose: it may have reached some and not others,
 * so it is seen, and forgotten if nothing firm follows. The sum is of what is
 * firm, and two phones that heard the same lines have the same one.
 */

export type Written = {
  /** The time of the room when it was written, and never the same twice under one name from one phone. */
  n: number;
  by: string;
  /** As JSON. Without it, it was taken out. */
  text?: string;
  value?: unknown;
};
type Loose = Written & { at: number };
type Cell = { firm?: Written; loose?: Loose };
export type Cells = ReturnType<typeof cells>;

const later = (a: Written, b: Written) => a.n > b.n || (a.n === b.n && a.by > b.by);

/** FNV-1a. It finds what went wrong by itself, not what somebody made on purpose. */
export function hash(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193);
  return h >>> 0;
}

const seen = ({ firm, loose }: Cell): Written | undefined => (loose && (!firm || later(loose, firm)) ? loose : firm);
const sizeOf = (key: string, w?: Written) => (w ? key.length + (w.text?.length ?? 0) : 0);
const part = (key: string, w?: Written) => (w?.text === undefined ? 0 : hash(`${key}\n${w.n}\n${w.text}`));

/** `most`: letters of JSON and names, past which nothing more goes in. */
export function cells(most: { size: number; keys: number }) {
  const all = new Map<string, Cell>();
  const loose = new Set<string>();
  let size = 0;
  let sum = 0;

  const drop = (key: string, cell: Cell) => {
    size -= sizeOf(key, cell.loose);
    cell.loose = undefined;
    loose.delete(key);
    if (!cell.firm) all.delete(key);
  };
  const harden = (key: string, cell: Cell, w?: Written) => {
    size += sizeOf(key, w) - sizeOf(key, cell.firm);
    sum = (sum + part(key, w) - part(key, cell.firm)) >>> 0;
    cell.firm = w;
  };

  const it = {
    /** What is there now. Something that was taken out has no `text`. */
    get(key: string): Written | undefined {
      const cell = all.get(key);
      return cell && seen(cell);
    },
    /** What is there and not firm yet. */
    loose: (key: string): Written | undefined => all.get(key)?.loose,
    /** Whether something of this size still goes in. */
    fits: (key: string, text: string | undefined, within = most.size): boolean => {
      const was = all.get(key);
      if (!was && all.size >= most.keys) return false;
      return size - sizeOf(key, was?.firm) - sizeOf(key, was?.loose) + key.length + (text?.length ?? 0) <= within;
    },
    /** `new`: what is seen under this name changed. `full`: there was no room for it. */
    put(key: string, w: Written, firm: boolean, at: number): 'new' | 'old' | 'full' {
      const cell = all.get(key) ?? {};
      const was = seen(cell);
      if (firm ? cell.firm && !later(w, cell.firm) : was && !later(w, was)) return 'old';
      if (!it.fits(key, w.text)) return 'full';
      all.set(key, cell);
      if (firm) {
        harden(key, cell, w);
        if (cell.loose && !later(cell.loose, w)) drop(key, cell);
      } else {
        size += sizeOf(key, w) - sizeOf(key, cell.loose);
        cell.loose = { ...w, at };
        loose.add(key);
      }
      return seen(cell)?.text === was?.text ? 'old' : 'new';
    },
    /** Forgets what is loose, of those and from that time. Says which names look different now. */
    loosen(whose: (by: string) => boolean, before = Infinity): string[] {
      const changed: string[] = [];
      for (const key of loose) {
        const cell = all.get(key);
        if (!cell?.loose || !whose(cell.loose.by) || cell.loose.at >= before) continue;
        const was = seen(cell)?.text;
        drop(key, cell);
        if (seen(cell)?.text !== was) changed.push(key);
      }
      return changed;
    },
    /** Lets go of what was taken out before `n`: whoever still had it in mind has heard by now. */
    sweep(n: number): void {
      for (const [key, cell] of all) {
        if (!cell.firm || cell.firm.text !== undefined || cell.loose || cell.firm.n >= n) continue;
        harden(key, cell, undefined);
        all.delete(key);
      }
    },
    /** Takes what somebody else has for all that is firm. */
    swap(list: readonly [key: string, w: Written][]): void {
      for (const [key, cell] of [...all]) {
        harden(key, cell, undefined);
        if (!cell.loose) all.delete(key);
      }
      for (const [key, w] of list) it.put(key, w, true, 0);
    },
    /** Does something, and says which names look different after it. */
    changedBy(work: () => void): string[] {
      const was = new Map([...all].map(([key, cell]) => [key, seen(cell)?.text]));
      work();
      return [...new Set([...was.keys(), ...all.keys()])].filter((key) => it.get(key)?.text !== was.get(key));
    },
    /** What there is to see. */
    live: (): [key: string, value: unknown][] =>
      [...all].flatMap(([key, cell]): [string, unknown][] => {
        const w = seen(cell);
        return w?.text === undefined ? [] : [[key, w.value]];
      }),
    /** All that is firm, what was taken out a moment ago included. */
    firm: (): [key: string, w: Written][] => [...all].flatMap(([key, { firm }]): [string, Written][] => (firm ? [[key, firm]] : [])),
    sum: () => sum,
    size: () => size,
    empty: () => all.size === 0,
  };
  return it;
}
