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

test('two chats open at once each keep their game', () => {
  // A chat with a game over it, and another opened on top from a notification.
  setGameBridge(bridge('chat-a'));
  setGameBridge(bridge('chat-b'));
  expect(getGameBridge('chat-a')?.chatId).toBe('chat-a');
  expect(getGameBridge('chat-b')?.chatId).toBe('chat-b');
  clearGameBridge('chat-b');
  expect(getGameBridge('chat-a')?.chatId).toBe('chat-a');
  clearGameBridge('chat-a');
  expect(getGameBridge('chat-a')).toBeNull();
});

test('the same chat open twice still has a game when one of them closes', () => {
  const [full, small] = [{}, {}];
  setGameBridge({ ...bridge('chat-a'), title: 'full' }, full);
  setGameBridge({ ...bridge('chat-a'), title: 'small' }, small);
  expect(getGameBridge('chat-a')?.title).toBe('small');
  clearGameBridge('chat-a', small);
  expect(getGameBridge('chat-a')?.title).toBe('full');
  clearGameBridge('chat-a', full);
  expect(getGameBridge('chat-a')).toBeNull();
});
