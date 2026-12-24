import { useEffect, useSyncExternalStore } from 'react';
import { AppState } from 'react-native';

import { chatTables, type PlayCard } from '@/data/api/play';
import { knownGames } from '@/data/play-model';

/**
 * The tables open in the chat on screen, for the game cards in it. One look
 * serves every card, however many there are.
 */

let chat: string | null = null;
let cards: PlayCard[] = [];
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
    cards = knownGames(tables);
    listeners.forEach((l) => l());
  } catch {
    // The card still opens a table; it only cannot say who is there.
  }
}

export function useChatTables(chatId: string | undefined): PlayCard[] {
  useEffect(() => {
    if (!chatId) return;
    if (chat !== chatId) {
      chat = chatId;
      cards = NONE;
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
      }
    };
  }, [chatId]);
  const read = () => (chatId && chat === chatId ? cards : NONE);
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    read,
    read,
  );
}
