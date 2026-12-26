import { useSyncExternalStore } from 'react';

import type { Kind } from '@/data/creations/model';

/**
 * What "Usar" and "Abrir" do for each kind, said by the part of the app that
 * runs that kind: the camera for filters, the engine for mods. A kind with
 * nobody here is installed and has no button of its own after that.
 */
export type Opener = {
  open: (id: string) => void;
  /** Whether there is somewhere to go to for this one. Without it there always is. */
  has?: (id: string) => boolean;
  /** Tells when `has` may answer something else. */
  listen?: (heard: () => void) => unknown;
};

const openers = new Map<Kind, Opener>();
const ears = new Set<() => void>();
const tell = () => ears.forEach((f) => f());

export function opensWith(kind: Kind, opener: Opener): void {
  if (openers.get(kind) === opener) return;
  openers.set(kind, opener);
  opener.listen?.(tell);
  tell();
}

export const canOpen = (kind: Kind, id: string): boolean => {
  const opener = openers.get(kind);
  return !!opener && (opener.has?.(id) ?? true);
};
const listen = (f: () => void) => {
  ears.add(f);
  return () => void ears.delete(f);
};
export const useCanOpen = (kind: Kind, id: string): boolean => {
  const now = () => canOpen(kind, id);
  return useSyncExternalStore(listen, now, now);
};
export const openCreation = (kind: Kind, id: string): void => openers.get(kind)?.open(id);
