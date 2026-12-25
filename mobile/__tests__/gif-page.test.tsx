import { afterEach, beforeEach, expect, mock, test } from 'bun:test';
import React from 'react';
import { act, create, type ReactTestInstance } from 'react-test-renderer';

import type { GifHit, GifPage as Page } from '../data/gif/klipy';

/** The page of GIFs as someone meets it: their own, and the search with everything that can be missing from it. */
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const FlatList = ({ data, renderItem, keyExtractor, ListHeaderComponent: head, ListFooterComponent: foot, ...rest }: { data: unknown[]; renderItem: (o: { item: unknown; index: number }) => React.ReactNode; keyExtractor: (it: unknown, i: number) => string; ListHeaderComponent?: React.ReactNode; ListFooterComponent?: React.ReactNode }) =>
  React.createElement('List', rest, head, ...data.map((item, index) => React.createElement(React.Fragment, { key: keyExtractor(item, index) }, renderItem({ item, index }))), foot);
mock.module('react-native', () => ({
  View: 'View', Pressable: 'Pressable', ScrollView: 'ScrollView', ActivityIndicator: 'Busy', FlatList, TextInput: 'Input',
  Platform: { OS: 'android', select: (o: Record<string, unknown>) => o.default },
  StyleSheet: { create: (s: unknown) => s, absoluteFill: {}, absoluteFillObject: {}, hairlineWidth: 1 },
  useWindowDimensions: () => ({ width: 400, height: 800 }),
}));
mock.module('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0 }) }));
mock.module('expo-haptics', () => ({ selectionAsync: async () => {} }));
mock.module('expo-image', () => ({ Image: 'Image' }));
mock.module('expo-secure-store', () => ({ getItemAsync: async () => null, setItemAsync: async () => {}, deleteItemAsync: async () => {} }));
mock.module('@expo/vector-icons/Ionicons', () => ({ default: 'Icon' }));
mock.module('../components/ui/text', () => ({ Text: 'Text', TextInput: 'Input' }));
mock.module('../components/ui/sheet', () => ({ SheetModal: ({ visible, children }: { visible: boolean; children: React.ReactNode }) => (visible ? children : null), FlatList }));
mock.module('../components/ui/sheet-edge', () => ({ SheetEdge: 'Edge' }));
mock.module('../components/ui/cached-image', () => ({ Still: ({ children }: { children: React.ReactNode }) => children, MovingImage: ({ uri }: { uri: string }) => React.createElement('Image', { source: { uri } }) }));
mock.module('../hooks/use-theme', () => ({ useTheme: () => ({ colors: {} }) }));
mock.module('../hooks/use-reduce-motion', () => ({ useReduceMotion: () => false }));
mock.module('../i18n', () => ({ t: (k: string) => k, getLocale: () => 'pt-PT' }));
mock.module('../data/dialog-store', () => ({ appAlert: (_: string, __: string, b: { text: string; onPress?: () => void }[]) => b.find((x) => x.onPress)?.onPress?.() }));
let owned: { id: string; file: string; w: number; h: number; mime: string }[] = [];
let forgotten: string[] = [];
mock.module('../data/gif/my-gifs', () => ({ useMyGifs: () => owned, gifFileUri: (g: { file: string }) => `file:///${g.file}`, forgetGif: (id: string) => forgotten.push(id) }));
let key: () => Promise<string | null> = async () => 'key';
mock.module('../data/gif/provider', () => ({ gifKey: () => key() }));
type Ask = { q: string; page: number; lang: string };
let asks: (Ask & { signal: AbortSignal; answer: (p: Page) => void; fail: () => void })[] = [];
mock.module('../data/gif/klipy', () => ({
  findGifs: (_: string, ask: Ask, signal: AbortSignal) => new Promise<Page>((answer, reject) => asks.push({ ...ask, signal, answer, fail: () => reject(new Error('x')) })),
}));
const { GifPage } = await import('../components/chat/gif-page');
const { setGifConsent } = await import('../data/gif/consent');

const hit = (id: string): GifHit => ({ id, title: `um ${id}`, w: 100, h: 100, small: `https://static.klipy.com/${id}-s.webp`, send: { url: `https://static.klipy.com/${id}.webp`, w: 300, h: 300 } });
let made: ReturnType<typeof create> | null = null;
let sent: string[] = [];
const show = async (shown = true) => {
  const it = <GifPage shown={shown} below={0} onPickPhone={() => sent.push('phone')} onMine={(g) => sent.push(g.id)} onFound={(g) => sent.push(g.send.url)} />;
  await act(async () => { if (made) made.update(it); else made = create(it); });
  return made!.root;
};
const all = (type: string) => made!.root.findAll((n) => (n.type as unknown) === type);
const words = () => all('Text').map((n) => [n.props.children].flat().join('')).join(' / ');
const button = (label: string): ReactTestInstance | undefined => all('Pressable').find((n) => String(n.props.accessibilityLabel ?? '').includes(label));
const press = async (label: string) => { const it = button(label); if (!it) throw new Error(`no ${label} in ${all('Pressable').map((n) => n.props.accessibilityLabel).join(' | ')}`); await act(async () => { it.props.onPress(); }); };
const settle = async (ms = 0) => { await act(async () => { await new Promise((r) => setTimeout(r, ms)); }); };
const answer = async (i: number, ids: string[], more = false) => { await act(async () => { asks[i].answer({ gifs: ids.map(hit), more }); }); };
const pictures = () => all('Image').map((n) => (n.props.source as { uri: string }).uri);

beforeEach(() => { asks = []; sent = []; owned = []; forgotten = []; key = async () => 'key'; });
afterEach(async () => { act(() => made?.unmount()); made = null; await setGifConsent(false); });

test('the provider is not asked for anything until the person allows it', async () => {
  await show();
  await settle();
  expect(asks).toHaveLength(0);
  expect(words()).toContain('gifs.ask_body');
  await press('gifs.allow');
  await settle();
  expect(asks.map(({ q, page, lang }) => ({ q, page, lang }))).toEqual([{ q: '', page: 1, lang: 'pt' }]);
  await answer(0, ['a', 'b']);
  expect(pictures()).toEqual(['https://static.klipy.com/a-s.webp', 'https://static.klipy.com/b-s.webp']);
  await press('um b');
  expect(sent).toEqual(['https://static.klipy.com/b.webp']);
});

test('without a provider there are still the GIFs of the phone, and nothing is said of a search', async () => {
  key = async () => null;
  owned = [{ id: 'm1', file: 'm1.gif', w: 100, h: 50, mime: 'image/gif' }];
  await show();
  await settle();
  expect(button('gifs.search')).toBeUndefined();
  expect(words()).not.toContain('gifs.ask_body');
  expect(pictures()).toEqual(['file:///m1.gif']);
  await press('gifs.from_phone');
  await press('gifs.send_mine');
  expect(sent).toEqual(['phone', 'm1']);
  await act(async () => { button('gifs.send_mine')!.props.onLongPress(); });
  expect(forgotten).toEqual(['m1']);
});

test('with the search there, the way to the phone is beside it, and the strip only shows when there is something in it', async () => {
  await setGifConsent(true);
  await show();
  await settle();
  expect(words()).not.toContain('gifs.mine');
  await press('gifs.from_phone');
  expect(sent).toEqual(['phone']);
  owned = [{ id: 'm1', file: 'm1.gif', w: 100, h: 50, mime: 'image/gif' }];
  await act(async () => { made!.unmount(); made = null; });
  await show();
  await settle();
  expect(words()).toContain('gifs.mine');
  expect(all('Pressable').filter((n) => n.props.accessibilityLabel === 'gifs.from_phone')).toHaveLength(1);
});

test('a failure can be tried again, for the key as for the search', async () => {
  await setGifConsent(true);
  key = async () => { throw new Error('x'); };
  await show();
  await settle();
  expect(words()).toContain('gifs.failed');
  key = async () => 'key';
  await press('gifs.retry');
  await settle();
  await act(async () => { asks[0].fail(); });
  expect(words()).toContain('gifs.failed');
  await press('gifs.retry');
  await settle();
  await answer(1, ['a']);
  expect(words()).not.toContain('gifs.failed');
  expect(pictures()).toHaveLength(1);
});

test('the end of the list brings the next ones once, after those already there', async () => {
  await setGifConsent(true);
  await show();
  await settle();
  const end = () => act(async () => { all('List')[0].props.onEndReached(); });
  await end();
  expect(asks).toHaveLength(1);
  await answer(0, ['a', 'b'], true);
  await end();
  await end();
  await settle();
  expect(asks.map((a) => a.page)).toEqual([1, 2]);
  // The provider can repeat one as its list moves.
  await answer(1, ['b', 'c']);
  expect(pictures().map((u) => u.at(-8))).toEqual(['a', 'b', 'c'].map((x) => `${x}-s.webp`.at(-8)));
  expect(pictures()).toHaveLength(3);
  await end();
  await settle();
  expect(asks).toHaveLength(2);
});

test('the search waits for the fingers to stop, and an older answer does not take the place of a newer one', async () => {
  await setGifConsent(true);
  await show();
  await settle();
  await answer(0, ['t']);
  await press('gifs.search');
  await settle();
  const input = all('Input')[0];
  const type = (q: string) => act(async () => { input.props.onChangeText(q); });
  const before = asks.length;
  // What is popular was asked for already: the search opens with it.
  expect([before, pictures()]).toEqual([1, Array(2).fill('https://static.klipy.com/t-s.webp')]);
  for (const q of ['o', 'ol', 'olá']) await type(q);
  await settle(450);
  expect(asks.slice(before).map((a) => a.q)).toEqual(['olá']);
  await type('olá mundo');
  expect(asks[before].signal.aborted).toBe(true);
  await settle(450);
  await answer(before + 1, ['new']);
  await answer(before, ['old']);
  expect(pictures().filter((u) => /new|old/.test(u))).toEqual(['https://static.klipy.com/new-s.webp']);
  await press('um new');
  expect(sent).toEqual(['https://static.klipy.com/new.webp']);
  // Sent: back to the conversation.
  expect(all('Input')).toHaveLength(0);
});

test('nothing found says so', async () => {
  await setGifConsent(true);
  await show();
  await settle();
  await press('gifs.search');
  await act(async () => { all('Input')[0].props.onChangeText('xyzzy'); });
  await settle(450);
  await answer(asks.length - 1, []);
  expect(words()).toContain('gifs.none');
});

test('a page that nobody opened yet asks for nothing', async () => {
  await setGifConsent(true);
  await show(false);
  await settle();
  expect(asks).toHaveLength(0);
});
