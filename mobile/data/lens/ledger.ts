/**
 * What a filter of somebody else did to this phone. A card has bugs of its own,
 * and one of them can close the app before anything can be said, so the name of
 * a filter is written down before the card is given it, in whatever way, and
 * taken away once that went well. A name that is still there when the app opens
 * is one that closed it. Pure; where it is written is for `trying.ts`.
 */
export type Shelf = {
  /** Null when there is nothing. */
  read: (what: 'now' | 'known') => string | null;
  /** At once, and not when the phone finds the time: what may come next waits for nothing. */
  write: (what: 'now' | 'known', text: string | null) => void;
};

/** `over`: it is not on the card any more. `fine`: it was worn for a while, and is not one that closes the app. */
export type Trial = { over: () => void; fine: () => void };

/** Once may have been a coincidence. */
const ENOUGH = 2;
/** The names of the last ones that went well: a new version is another name. */
const FINE_MOST = 100;

type Known = { closed: Record<string, number>; fine: string[] };

export function makeLedger(shelf: Shelf) {
  let known: Known | null = null;
  const now = new Map<string, number>();

  const parsed = (text: string | null): unknown => {
    try {
      return text ? JSON.parse(text) : null;
    } catch {
      return null;
    }
  };
  // It is a precaution, and neither the camera nor anybody waits for it: a phone that keeps nothing goes on.
  const put = (what: 'now' | 'known', text: string | null) => {
    try {
      shelf.write(what, text);
    } catch {
      /* as above */
    }
  };
  const take = (what: 'now' | 'known'): unknown => {
    try {
      return parsed(shelf.read(what));
    } catch {
      return null;
    }
  };
  const keep = () => put('known', JSON.stringify(known));
  const tell = () => put('now', now.size ? JSON.stringify([...now.keys()]) : null);

  function read(): Known {
    if (known) return known;
    const had = take('known') as Partial<Known> | null;
    known = { closed: { ...had?.closed }, fine: Array.isArray(had?.fine) ? had.fine : [] };
    const left = take('now');
    if (Array.isArray(left) && left.length) {
      for (const name of left as string[]) {
        known.closed[name] = (known.closed[name] ?? 0) + 1;
        known.fine = known.fine.filter((n) => n !== name);
      }
      // In this order: closed in between, it is counted twice and not forgotten.
      keep();
      put('now', null);
    }
    return known;
  }

  return {
    /** Whether it closed the app the last times it was on the card. `name`: with its version, since the next one may be right. */
    closedApp: (name: string): boolean => (read().closed[name] ?? 0) >= ENOUGH,
    /** It was worn for a while here, and nothing happened. */
    isFine: (name: string): boolean => read().fine.includes(name),
    /** It is about to be on the card. */
    tryOn(name: string): Trial {
      read();
      now.set(name, (now.get(name) ?? 0) + 1);
      tell();
      let on = true;
      const over = () => {
        if (!on) return;
        on = false;
        const others = (now.get(name) ?? 1) - 1;
        if (others > 0) now.set(name, others);
        else now.delete(name);
        if (others <= 0) tell();
      };
      return {
        over,
        fine() {
          if (!on) return;
          over();
          const all = read();
          if (!all.closed[name] && all.fine.includes(name)) return;
          delete all.closed[name];
          all.fine = [...all.fine.filter((n) => n !== name), name].slice(-FINE_MOST);
          keep();
        },
      };
    },
  };
}
