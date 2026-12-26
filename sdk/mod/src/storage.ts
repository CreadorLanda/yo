/** What a mod keeps on this phone: up to 1 MB, sealed with the rest of the app, and gone when the mod is removed. */
import { log, tell } from './runtime/app';
import { here } from './runtime/here';
import { useState, type Setter } from './runtime/tree';

const MOST = 1 << 20;
let warned = false;
function may(): boolean {
  if (here.grants.includes('storage.local')) return true;
  if (!warned) log('warn', 'Nothing is kept: "storage.local" is not in the permissions of zwo-mod.json.');
  warned = true;
  return false;
}

const ears = new Map<string, Set<(v: unknown) => void>>();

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
    ears.get(key)?.forEach((f) => f(next[key]));
  },
  remove(key: string): void {
    if (!(key in here.kept)) return;
    const { [key]: _gone, ...rest } = here.kept;
    here.kept = rest;
    if (may()) tell('keep', key, null);
    ears.get(key)?.forEach((f) => f(undefined));
  },
  keys: (): string[] => Object.keys(here.kept),
  clear(): void {
    for (const key of storage.keys()) storage.remove(key);
  },
};

/** Like `useState`, and it is still there the next time. */
export function useStored<T>(key: string, initial: T): [T, Setter<T>] {
  const [value, show] = useState<T>(() => storage.get(key, initial));
  const set: Setter<T> = (next) => {
    const v = typeof next === 'function' ? (next as (was: T) => T)(storage.get(key, initial)) : next;
    storage.set(key, v);
    show(v);
  };
  return [value, set];
}
