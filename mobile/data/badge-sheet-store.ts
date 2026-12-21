import { useSyncExternalStore } from 'react';

import type { BadgeKind } from '@/data/verification';

/**
 * The badge whose explanation is open, if any. Imperative like the dialog
 * store, so a badge anywhere opens the same sheet without plumbing.
 */
export type BadgeSheetRequest = { kind: BadgeKind; name?: string };

let current: BadgeSheetRequest | null = null;
const listeners = new Set<() => void>();

function emit() {
  for (const l of listeners) l();
}

export function openBadgeSheet(kind: BadgeKind, name?: string): void {
  current = { kind, ...(name ? { name } : {}) };
  emit();
}

export function closeBadgeSheet(): void {
  if (!current) return;
  current = null;
  emit();
}

export function getBadgeSheet(): BadgeSheetRequest | null {
  return current;
}

function subscribe(l: () => void) {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
}

export function useBadgeSheet(): BadgeSheetRequest | null {
  return useSyncExternalStore(subscribe, getBadgeSheet, getBadgeSheet);
}
