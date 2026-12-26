/** What a mod keeps on this phone: up to 1 MB, sealed with the rest of the app, and gone when the mod is removed. */
import { log, tell } from './runtime/app';
import { here } from './runtime/here';
import { useMemo, useOutside, type Setter } from './runtime/tree';

const MOST = 1 << 20;
let warned = false;
function may(): boolean {
  if (here.grants.includes('storage.local')) return true;
  if (!warned) log('warn', 'Nothing is kept: "storage.local" is not in the permissions of zwo-mod.json.');
  warned = true;
  return false;
}

const ears = new Set<() => void>();
/** How many times each one changed. */
const turns = new Map<string, number>();
const changed = (key: string): void => {
  turns.set(key, (turns.get(key) ?? 0) + 1);
  for (const f of ears) f();
};
const listen = (f: () => void): (() => void) => {
  ears.add(f);
  return () => void ears.delete(f);
};

export const storage = {
  /** What was kept, or `other`. */
  get<T>(key: string, other: T): T {
    const v = here.kept[key];
    return (v === undefined ? other : JSON.parse(JSON.stringify(v))) as T;
  },
  set(key: string, value: unknown): void {
    if (value === undefined) return storage.remove(key);
    const text = JSON.stringify(value);
    if (text === undefined) throw new TypeError(`"${key}" cannot be kept: only what JSON can say.`);
    const next = { ...here.kept, [key]: JSON.parse(text) as unknown };
    if (JSON.stringify(next).length > MOST) throw new RangeError('A mod keeps up to 1 MB, and this does not fit any more.');
    here.kept = next;
    if (may()) tell('keep', key, next[key]);
    changed(key);
  },
  remove(key: string): void {
    if (!(key in here.kept)) return;
    const { [key]: _gone, ...rest } = here.kept;
    here.kept = rest;
    if (may()) tell('keep', key, null);
    changed(key);
  },
  keys: (): string[] => Object.keys(here.kept),
  clear(): void {
    for (const key of storage.keys()) storage.remove(key);
  },
};

/** Like `useState`, and it is still there the next time. Every component that uses the same key shows the same. */
export function useStored<T>(key: string, initial: T): [T, Setter<T>] {
  const turn = useOutside(listen, () => turns.get(key) ?? 0);
  const value = useMemo(() => storage.get(key, initial), [key, turn]);
  const set: Setter<T> = (next) => storage.set(key, typeof next === 'function' ? (next as (was: T) => T)(storage.get(key, initial)) : next);
  return [value, set];
}
