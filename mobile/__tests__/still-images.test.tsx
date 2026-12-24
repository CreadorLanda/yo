import { afterEach, expect, mock, test } from 'bun:test';
import React from 'react';
import { act, create } from 'react-test-renderer';

/** Animated stickers in a tray that is closed: kept, so that it opens at once, and not playing for nobody. */
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let said: string[] = [];
let props: Record<string, unknown> = {};
const PlayingImage = React.forwardRef(function PlayingImage(p: Record<string, unknown>, ref) {
  React.useImperativeHandle(ref, () => ({
    startAnimating: async () => void said.push('start'),
    stopAnimating: async () => void said.push('stop'),
  }));
  props = p;
  return null;
});
mock.module('react-native', () => ({
  View: 'View', Pressable: 'Pressable', ActivityIndicator: 'Busy',
  Platform: { OS: 'android', select: (o: Record<string, unknown>) => o.default }, StyleSheet: { create: (s: unknown) => s },
}));
mock.module('expo-image', () => ({ Image: PlayingImage }));
mock.module('@expo/vector-icons/Ionicons', () => ({ default: 'Icon' }));
mock.module('../components/ui/text', () => ({ Text: 'Text' }));
mock.module('../hooks/use-theme', () => ({ useTheme: () => ({ colors: {} }) }));
mock.module('../i18n', () => ({ t: (k: string) => k }));
mock.module('../data/media-cache', () => ({ ensureLocal: async () => {}, mediaIdFromURL: () => 'one', useCacheState: () => ({ status: 'ready', uri: 'file:///one.webp' }) }));
const { CachedImage, Still } = await import('../components/ui/cached-image');

let made: ReturnType<typeof create> | null = null;
const show = (still: boolean) => act(() => {
  const it = <Still value={still}><CachedImage url="/media/one" /></Still>;
  if (made) made.update(it); else made = create(it);
});
afterEach(() => { act(() => made?.unmount()); made = null; said = []; });

test('out of sight they stop, and go on when they are seen again', () => {
  show(false);
  expect([said, props.autoplay]).toEqual([[], true]);
  show(true);
  expect(said).toEqual(['stop']);
  show(false);
  expect(said).toEqual(['stop', 'start']);
});

test('one that comes in meanwhile waits', () => {
  show(true);
  expect(props.autoplay).toBe(false);
});
