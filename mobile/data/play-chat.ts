import { useEffect, useSyncExternalStore } from 'react';
import { AppState } from 'react-native';

import { chatTables, isWebTable, type PlayCard, type WebTableCard } from '@/data/api/play';
import { knownGames } from '@/data/play-model';

/**
 * The tables open in the chat on screen, for the game cards in it. One look
 * serves every card, however many there are.
 */

let chat: string | null = null;
let cards: PlayCard[] = [];
/** Of the games that run in a page. Null until the server has said. */
let pages: WebTableCard[] | null = null;
let watching = 0;
let timer: ReturnType<typeof setInterval> | undefined;
const NONE: PlayCard[] = [];
const listeners = new Set<() => void>();

export async function refreshChatTables(): Promise<void> {
  const asked = chat;
  if (!asked || AppState.currentState === 'background') return;
  try {
    const { tables } = await chatTables(asked);
    if (chat !== asked) return;
    cards = knownGames(tables.filter((t): t is PlayCard => !isWebTable(t)));
    pages = tables.filter((t): t is WebTableCard => isWebTable(t));
    listeners.forEach((l) => l());
  } catch {
    // The card still opens a table; it only cannot say who is there.
  }
}

export function useChatTables(chatId: string | undefined): PlayCard[] {
  useWatched(chatId);
  const read = () => (chatId && chat === chatId ? cards : NONE);
  return useSyncExternalStore(subscribe, read, read);
}

/** The tables of web games open in a chat, or null while that is not known. */
export function useChatWebTables(chatId: string | undefined): readonly WebTableCard[] | null {
  useWatched(chatId);
  const read = () => (chatId && chat === chatId ? pages : null);
  return useSyncExternalStore(subscribe, read, read);
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

/** Keeps asking for as long as somebody looks. */
function useWatched(chatId: string | undefined): void {
  useEffect(() => {
    if (!chatId) return;
    if (chat !== chatId) {
      chat = chatId;
      cards = NONE;
      pages = null;
    }
    watching += 1;
    if (watching === 1) {
      void refreshChatTables();
      timer = setInterval(() => void refreshChatTables(), 15000);
    }
    return () => {
      watching -= 1;
      if (watching === 0) {
        clearInterval(timer);
        chat = null;
        cards = NONE;
        pages = null;
      }
    };
  }, [chatId]);
}
