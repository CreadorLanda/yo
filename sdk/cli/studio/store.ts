import { useSyncExternalStore } from 'react';

/** Something that changes and that parts of the page look at, as the stores of the app are. */
export type Store<T> = {
  get(): T;
  set(next: Partial<T> | ((was: T) => Partial<T>)): void;
  hear(ear: () => void): () => void;
};

export function store<T extends object>(first: T): Store<T> {
  let now = first;
  const ears = new Set<() => void>();
  return {
    get: () => now,
    set(next) {
      const more = typeof next === 'function' ? next(now) : next;
      if (Object.entries(more).every(([k, v]) => Object.is(now[k as keyof T], v))) return;
      now = { ...now, ...more };
      for (const ear of [...ears]) ear();
    },
    hear(ear) {
      ears.add(ear);
      return () => ears.delete(ear);
    },
  };
}

/** One thing out of a store. What it picks has to be the same object while nothing changed. */
export function use<T extends object, P>(from: Store<T>, pick: (now: T) => P): P {
  return useSyncExternalStore(from.hear, () => pick(from.get()));
}
