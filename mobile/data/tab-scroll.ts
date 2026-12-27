import { useSyncExternalStore } from 'react';

/**
 * Whether the big title of a tab has gone up out of sight. The bar over the
 * tabs then says it in small, so that one always knows where one is.
 */
export type Tab = 'index' | 'stories' | 'explore' | 'activity';

/** The title is gone once this much of it went by. */
export const TITLE_GONE = 44;

let gone: Partial<Record<Tab, boolean>> = {};
const listeners = new Set<() => void>();
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => void listeners.delete(l);
};

export function tabScrolled(tab: Tab, y: number): void {
  const now = y > TITLE_GONE;
  if (now === !!gone[tab]) return;
  gone = { ...gone, [tab]: now };
  listeners.forEach((l) => l());
}

export const useTitleGone = (tab: string): boolean => {
  const get = () => !!gone[tab as Tab];
  return useSyncExternalStore(subscribe, get, get);
};
