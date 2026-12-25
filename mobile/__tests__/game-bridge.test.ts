import { expect, test } from 'bun:test';

import { clearGameBridge, getGameBridge, setGameBridge } from '../data/game-bridge';

const bridge = (chatId: string) => ({
  chatId, title: 'Bairro', players: [], payloads: [], chat: [], meId: null, send: () => {}, sendText: () => {},
  bowling: [], sendBowling: () => {},
});

test('a call reads the game of its own chat only', () => {
  setGameBridge(bridge('chat-a'));
  expect(getGameBridge('chat-a')?.chatId).toBe('chat-a');
  expect(getGameBridge('chat-b')).toBeNull();
});

test('a chat only clears its own bridge', () => {
  setGameBridge(bridge('chat-a'));
  setGameBridge(bridge('chat-b'));
  clearGameBridge('chat-a');
  expect(getGameBridge('chat-b')).not.toBeNull();
  clearGameBridge('chat-b');
  expect(getGameBridge('chat-b')).toBeNull();
});
