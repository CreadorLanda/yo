import { useSyncExternalStore } from 'react';

import type { GameChatMessage, GamePlayer } from '@/components/game/game-room';
import type { MatchEvent } from '@/data/bowling/match';
import type { GameMessagePayload } from '@/data/game';
import type { WebPlay } from '@/data/web-games/model';

/**
 * The game of the chat that is open, for whoever else wants to show it.
 *
 * A game lives in the chat's own message stream: the chat screen is the one
 * place that holds the decrypted messages and the encrypted send path. The
 * call screen sits on top of that chat in the navigation stack, so it plays
 * the same game through this bridge instead of keeping a second, unsynced
 * copy — game moves go out as ordinary E2EE chat messages either way.
 *
 * The chat screen registers on mount and clears on unmount. With no chat
 * underneath (a call answered from a notification, say) there is no bridge,
 * and the call screen opens the chat instead.
 */
export type GameBridge = {
  chatId: string;
  /** What the chat is called: a game says who a play goes to. */
  title: string;
  players: GamePlayer[];
  payloads: GameMessagePayload[];
  chat: GameChatMessage[];
  meId: string | null;
  send: (payload: GameMessagePayload) => void;
  sendText: (text: string) => void;
  /** The bowling match of the same chat (data/bowling/match.ts). */
  bowling: MatchEvent[];
  sendBowling: (event: MatchEvent) => void;
  /** Sends what was done in a web game, and answers with the message it is in. Absent where nothing can be written. */
  sendWeb?: (play: WebPlay) => string;
};

let current: GameBridge | null = null;
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function setGameBridge(bridge: GameBridge): void {
  current = bridge;
  listeners.forEach((l) => l());
}

/** Only clears the bridge it set: another chat may have registered since. */
export function clearGameBridge(chatId: string): void {
  if (current?.chatId !== chatId) return;
  current = null;
  listeners.forEach((l) => l());
}

export function getGameBridge(chatId: string): GameBridge | null {
  return current?.chatId === chatId ? current : null;
}

export function useGameBridge(chatId: string): GameBridge | null {
  return useSyncExternalStore(
    subscribe,
    () => getGameBridge(chatId),
    () => getGameBridge(chatId),
  );
}
