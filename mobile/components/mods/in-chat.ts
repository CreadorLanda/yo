import { createContext, useContext } from 'react';

import { useModDraws } from '@/data/mods/crew';
import type { ModRef } from '@/data/mods/message';

/** The chat that this is drawn in, if mods may be in it. None, until a chat says so: one that is locked, blocked or not accepted never does. */
export const ModsInChat = createContext<string | null>(null);

/** Whether a message is drawn by its mod here, and not read as words. */
export function useDrawnByMod(ref: ModRef | undefined): boolean {
  const chat = useContext(ModsInChat);
  return useModDraws(ref) && chat !== null;
}
