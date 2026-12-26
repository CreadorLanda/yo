import { useEffect, useSyncExternalStore } from 'react';

import { ApiError } from '@/data/api/client';
import { getCurrentUser } from '@/data/auth-store';
import { holdAccount } from '@/data/creations/sitting';
import { useStableCallback } from '@/hooks/use-stable-callback';

/**
 * What the server answered to a question of one page. It is kept while the app
 * is open: coming back to the page shows it at once, and asks again behind it.
 *
 * `away`: nobody answered, and there is nothing from before to show. `missing`:
 * there is no such thing, or it is not this person's to see.
 */
export type Asked<T> = { value: T | null; state: 'loading' | 'ready' | 'away' | 'missing'; /** The word of the server, for what is missing. */ why?: string };

const LOADING: Asked<never> = { value: null, state: 'loading' };
let known = new Map<string, Asked<unknown>>();
const going = new Map<string, Promise<void>>();
const listeners = new Set<() => void>();
const MOST = 60;

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => void listeners.delete(l);
};
const whose = (key: string) => `${getCurrentUser()?.id ?? ''} ${key}`;

function put(key: string, asked: Asked<unknown>): void {
  if (!known.has(key) && known.size >= MOST) known = new Map([...known].slice(MOST / 2));
  known.set(key, asked);
  listeners.forEach((l) => l());
}

function go<T>(key: string, ask: () => Promise<T>): Promise<void> {
  const already = going.get(key);
  if (already) return already;
  const held = holdAccount();
  const mine = ask()
    .then(
      (value) => {
        if (!held.aborted) put(key, { value, state: 'ready' });
      },
      (e: unknown) => {
        if (held.aborted) return;
        const gone = e instanceof ApiError && e.status >= 400 && e.status < 500 && e.status !== 429 && e.status !== 401;
        const had = known.get(key);
        // What was seen before stays on the glass: something a little old is better than nothing.
        if (gone) put(key, { value: null, state: 'missing', why: e.code });
        else if (!had?.value) put(key, { value: null, state: 'away' });
      },
    )
    .finally(() => {
      if (going.get(key) === mine) going.delete(key);
    });
  going.set(key, mine);
  return mine;
}

/** `again` asks at once, and `set` puts what this phone already knows in its place, without asking. */
export function useAsked<T>(name: string, ask: () => Promise<T>, wanted = true): Asked<T> & { again: () => Promise<void>; set: (change: (was: T) => T) => void } {
  const key = whose(name);
  const asks = useStableCallback(ask);
  useEffect(() => {
    if (wanted) void go(key, asks);
  }, [key, asks, wanted]);
  const read = () => (known.get(key) ?? LOADING) as Asked<T>;
  const now = useSyncExternalStore(subscribe, read, read);
  const again = useStableCallback(async () => {
    if (known.get(key)?.state === 'away' || known.get(key)?.state === 'missing') put(key, LOADING);
    // One that began before what was just changed would answer with how it was.
    await going.get(key);
    await go(key, asks);
  });
  const set = useStableCallback((change: (was: T) => T) => {
    const was = known.get(key)?.value as T | null | undefined;
    if (was) put(key, { value: change(was), state: 'ready' });
  });
  return { ...now, again, set };
}

/** Somebody told this phone that it is no longer theirs to see, before any page asked. */
export const tellMissing = (name: string, why: string): void => put(whose(name), { value: null, state: 'missing', why });

/** Sign-out. */
export function forgetAsked(): void {
  known = new Map();
  going.clear();
  listeners.forEach((l) => l());
}
