import { createContext, useContext } from 'react';

import { useModDraws } from '@/data/mods/crew';
import type { ModRef } from '@/data/mods/message';

/** Whether mods may be in the chat that this is drawn in. No, until a chat says yes: one that is locked, blocked or not accepted never does. */
export const ModsInChat = createContext(false);

/** Whether a message is drawn by its mod here, and not read as words. */
export function useDrawnByMod(ref: ModRef | undefined): boolean {
  const allowed = useContext(ModsInChat);
  return useModDraws(ref) && allowed;
}
