import { expect, mock, test } from 'bun:test';

const values = new Map<string, string>();
mock.module('expo-secure-store', () => ({
  getItemAsync: async (key: string) => values.get(key) ?? null,
  setItemAsync: async (key: string, value: string) => { values.set(key, value); },
  deleteItemAsync: async (key: string) => { values.delete(key); },
}));

let currentUser: { id: string } | null = { id: 'settings-test-user' };
mock.module('@/data/auth-store', () => ({
  bootstrapAuth: async () => currentUser,
  getCurrentUser: () => currentUser,
}));
mock.module('@/data/theme-assets', () => ({ deleteThemeImage: () => {}, imagesFoundAgain: (stored: string) => stored }));

const prefs = await import('@/data/chat-prefs');

test('file visibility preferences hydrate for direct and group chats', async () => {
  await prefs.bootstrapChatPrefs();
  prefs.setChatPref('direct-chat', 'filesVisible', false);
  prefs.setChatPref('group-chat', 'filesVisible', false);
  await Promise.resolve();

  prefs.resetChatPrefsCache();
  await prefs.bootstrapChatPrefs();

  expect(prefs.getChatPrefs('direct-chat').filesVisible).toBe(false);
  expect(prefs.getChatPrefs('group-chat').filesVisible).toBe(false);
  expect(prefs.getChatPrefs('other-chat').filesVisible).toBe(true);
});
