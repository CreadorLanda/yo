import { useSyncExternalStore } from 'react';

/** The messages that are on the screen now. What a mod draws in the others stands still: a list keeps many more than it shows. */
let shown: ReadonlySet<string> = new Set();
const ears = new Set<() => void>();
const listen = (f: () => void) => {
  ears.add(f);
  return () => void ears.delete(f);
};

export function setInSight(ids: readonly string[]): void {
  if (ids.length === shown.size && ids.every((id) => shown.has(id))) return;
  shown = new Set(ids);
  ears.forEach((f) => f());
}
export const useInSight = (id: string): boolean => useSyncExternalStore(listen, () => shown.has(id), () => true);
