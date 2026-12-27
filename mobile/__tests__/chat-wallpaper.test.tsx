import { afterEach, expect, mock, test } from 'bun:test';
import React from 'react';
import { act, create, type ReactTestInstance } from 'react-test-renderer';

/** The wallpaper chosen for one chat, in the page of its details, is seen behind that chat, which is open under that page. */
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
mock.module('react-native', () => ({ View: 'View', Platform: { OS: 'ios' }, StyleSheet: { create: (s: unknown) => s, absoluteFill: {}, absoluteFillObject: {} } }));
mock.module('expo-image', () => ({ Image: 'Image' }));
mock.module('expo-secure-store', () => ({ getItemAsync: async () => null, setItemAsync: async () => {}, deleteItemAsync: async () => {} }));
mock.module('../data/auth-store', () => ({ bootstrapAuth: async () => null, getCurrentUser: () => ({ id: 'me' }) }));
mock.module('../data/theme-assets', () => ({ deleteThemeImage: () => {}, imagesFoundAgain: (stored: string) => stored }));
mock.module('../components/chat/animated-wallpaper', () => ({ AnimatedWallpaper: 'Moves' }));
mock.module('../hooks/use-theme', () => ({
  useTheme: () => ({ colors: { surfaceMuted: '#EEEEEE', primary: '#111111', info: '#222222' }, isDark: false, chat: { wallpaper: '#AAAAAA', wallpaperImage: 'theme.jpg' }, layout: { wallpaperAnimation: 'aurora', wallpaperBlur: false, wallpaperDim: 10 } }),
}));
const { ChatWallpaper } = await import('../components/chat/chat-wallpaper');
const { forgetChatPrefs, setChatWallpaper } = await import('../data/chat-prefs');

let made: ReturnType<typeof create> | null = null;
afterEach(() => { act(() => made?.unmount()); made = null; });
const all = (root: ReactTestInstance, type: string) => root.findAll((n) => (n.type as unknown) === type);
const seen = () => ({
  color: [all(made!.root, 'View')[0].props.style].flat(3).find((s: { backgroundColor?: string }) => s?.backgroundColor)?.backgroundColor,
  image: all(made!.root, 'Image')[0]?.props.source.uri,
  moves: all(made!.root, 'Moves')[0].props.animation,
});
const THEME = { color: '#AAAAAA', image: 'theme.jpg', moves: 'aurora' };

test('it changes while the chat is open, only in that chat, and goes back to the one of the theme', () => {
  act(() => { made = create(<ChatWallpaper chatId="ana" />); });
  expect(seen()).toEqual(THEME);
  act(() => setChatWallpaper('ana', { color: '#123456', dim: 35, blur: false, animation: 'none' }));
  // A colour is in place of the photo of the theme, and not under it.
  expect(seen()).toEqual({ color: '#123456', image: undefined, moves: 'none' });
  act(() => setChatWallpaper('ana', { color: '#123456', imageUri: 'mine.jpg', dim: 35, blur: true, animation: 'none' }));
  expect(seen().image).toBe('mine.jpg');
  expect(all(made!.root, 'Image')[0].props.blurRadius).toBeGreaterThan(0);
  act(() => setChatWallpaper('rui', { color: '#654321', dim: 0, blur: false, animation: 'none' }));
  expect(seen().image).toBe('mine.jpg');
  act(() => setChatWallpaper('ana', undefined));
  expect(seen()).toEqual(THEME);
  act(() => setChatWallpaper('ana', { color: '#123456', dim: 0, blur: false, animation: 'none' }));
  act(() => forgetChatPrefs('ana'));
  expect(seen()).toEqual(THEME);
});

test('where no chat is given it is the one of the theme', () => {
  act(() => { made = create(<ChatWallpaper />); });
  expect(seen()).toEqual(THEME);
});
