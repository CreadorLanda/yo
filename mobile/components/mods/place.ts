import { createContext, useContext, useSyncExternalStore } from 'react';

import type { View } from '@/data/mods/host';
import type { ModNode } from '@/data/mods/nodes';
import type { Paint } from '@/data/mods/style';

/** What the pieces of a mod need to know of where they are. */
export type Place = {
  view: View;
  color: Paint;
  /** Where a file of the package, or something the person gave, is on this phone. */
  file: (src: string) => string | undefined;
  /** The picture of somebody of the chat, by the id that this mod knows. */
  face: (id: string) => { id?: string; uri?: string | null; username?: string } | undefined;
  /** What a canvas writes and which pictures it draws, by number. */
  word: (id: number) => string | undefined;
  /** Nobody is looking: nothing moves. */
  still: boolean;
  /** How long a picture of a canvas took, for whoever is making the mod. */
  onFrame?: (ms: number) => void;
};
export const ModPlace = createContext<Place | null>(null);
export const usePlace = (): Place => {
  const place = useContext(ModPlace);
  if (!place) throw new Error('This piece belongs inside a ModView.');
  return place;
};

export function useNode(id: number): ModNode | undefined {
  const { tree } = usePlace().view;
  return useSyncExternalStore(
    (changed) => tree.listen(id, changed),
    () => tree.get(id),
    () => tree.get(id),
  );
}
