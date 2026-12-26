import { useEffect, useState, useSyncExternalStore } from 'react';

import { isFace, myFace, onMyLook, setMyFace } from '@/data/character/store';

/**
 * Faces of characters. The one of this person is kept with their look; any other
 * is made when it is asked for and held while the app runs. They are drawn by the
 * mirror (games/espelho), in a page that nobody sees, one at a time: whoever shows
 * a face that is not there yet takes a place in a line, and the first one draws.
 */
const MOST = 40;
const made = new Map<string, string>();
/** Asked for and never came. Once is enough while the app runs. */
const failed = new Set<string>();
let line: object[] = [];
const listeners = new Set<() => void>();
const tell = () => listeners.forEach((l) => l());
const listen = (l: () => void) => {
  listeners.add(l);
  const off = onMyLook(l);
  return () => {
    off();
    listeners.delete(l);
  };
};

export const faceOf = (look: string): string | undefined => myFace(look) ?? made.get(look);

export function faceMade(look: string, face: unknown): void {
  if (!isFace(face)) return faceFailed(look);
  if (made.size >= MOST) made.delete(made.keys().next().value!);
  made.set(look, face);
  setMyFace(look, face);
  tell();
}
export function faceFailed(look: string): void {
  if (faceOf(look)) return;
  failed.add(look);
  tell();
}

/** The face of a look, and whether it is for whoever asks to draw it now. */
export function useFace(look: string): { face?: string; draws: boolean } {
  const face = useSyncExternalStore(listen, () => faceOf(look), () => undefined);
  const lost = useSyncExternalStore(listen, () => failed.has(look), () => false);
  const [place] = useState(() => ({}));
  const wants = !face && !lost;
  useEffect(() => {
    if (!wants) return;
    line = [...line, place];
    tell();
    return () => {
      line = line.filter((p) => p !== place);
      tell();
    };
  }, [wants, look, place]);
  const first = useSyncExternalStore(listen, () => line[0] === place, () => false);
  return { face, draws: wants && first };
}

/** Sign-out. */
export function resetFaces(): void {
  made.clear();
  failed.clear();
  tell();
}
