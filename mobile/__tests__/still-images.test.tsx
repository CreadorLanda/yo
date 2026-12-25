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
mock.module('../data/media-cache', () => ({ ensureLocal: async () => {}, mediaIdFromURL: (url: string) => (url.startsWith('/media/') ? 'one' : null), useCacheState: () => ({ status: 'ready', uri: 'file:///one.webp' }) }));
const kept = new Map<string, string>();
mock.module('expo-secure-store', () => ({ getItemAsync: async (k: string) => kept.get(k) ?? null, setItemAsync: async (k: string, v: string) => void kept.set(k, v), deleteItemAsync: async (k: string) => void kept.delete(k) }));
let asked: { text: string; onPress?: () => void }[] | null = null;
mock.module('../data/dialog-store', () => ({ appAlert: (_: string, __: string, buttons: typeof asked) => { asked = buttons; } }));
const { CachedImage, Still } = await import('../components/ui/cached-image');
const { setGifConsent } = await import('../data/gif/consent');

let made: ReturnType<typeof create> | null = null;
const show = (still: boolean) => act(() => {
  const it = <Still value={still}><CachedImage url="/media/one" /></Still>;
  if (made) made.update(it); else made = create(it);
});
afterEach(() => { act(() => made?.unmount()); made = null; said = []; props = {}; asked = null; });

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

test('one that is not to move by itself shows its first picture', () => {
  act(() => { made = create(<CachedImage url="/media/one" paused />); });
  expect(props.autoplay).toBe(false);
});

const FOUND = 'https://static.klipy.com/a.webp';

test('a GIF of the provider is not fetched before the person says so, and then all of them are', async () => {
  await act(async () => { made = create(<><CachedImage url={FOUND} /><CachedImage url={FOUND} /></>); });
  // Nothing drew a picture: nothing was asked of anyone.
  expect(props).toEqual({});
  const waiting = made!.root.findAll((n) => (n.type as unknown) === 'Pressable');
  expect(waiting).toHaveLength(2);
  act(() => waiting[0].props.onPress());
  expect(asked).toHaveLength(2);
  expect(props).toEqual({});
  await act(async () => { asked!.find((b) => b.text === 'gifs.allow')!.onPress!(); });
  expect((props.source as { uri: string }).uri).toBe(FOUND);
  expect(made!.root.findAll((n) => (n.type as unknown) === 'Pressable')).toHaveLength(0);
  await act(() => setGifConsent(false));
  expect(made!.root.findAll((n) => (n.type as unknown) === 'Pressable')).toHaveLength(2);
});

test('held before it is seen, it is the message that answers', async () => {
  let held = 0;
  await act(async () => { made = create(<CachedImage url={FOUND} onLongPress={() => { held++; }} />); });
  act(() => made!.root.findAll((n) => (n.type as unknown) === 'Pressable')[0].props.onLongPress());
  expect(held).toBe(1);
});
