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
};

const openers = new Map<Kind, Opener>();

export function opensWith(kind: Kind, opener: Opener): void {
  openers.set(kind, opener);
}

export const canOpen = (kind: Kind, id: string): boolean => {
  const opener = openers.get(kind);
  return !!opener && (opener.has?.(id) ?? true);
};
export const openCreation = (kind: Kind, id: string): void => openers.get(kind)?.open(id);
