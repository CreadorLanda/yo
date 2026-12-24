import { afterEach, beforeEach, expect, mock, test } from 'bun:test';
import React from 'react';
import { act, create, type ReactTestInstance } from 'react-test-renderer';

/** What "+" and the stickers open under the composer: each thing one tap away, and the panel still there after an emoji. */
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

type Row = { head?: string; emojis?: string[] };
const kept = new Map<string, string>();
let scrolledTo: { offset: number }[] = [];
let list: { onScroll: (e: object) => void };
mock.module('react-native', () => {
  const FlatList = React.forwardRef(function FlatList(p: { data: Row[]; renderItem: (o: object) => React.ReactNode; onScroll: (e: object) => void }, ref) {
    React.useImperativeHandle(ref, () => ({ scrollToOffset: (o: { offset: number }) => scrolledTo.push(o) }));
    list = p;
    return p.data.slice(0, 40).map((item, index) => React.createElement(React.Fragment, { key: index }, p.renderItem({ item, index })));
  });
  return {
    View: 'View', ScrollView: 'ScrollView', Pressable: 'Pressable', Text: 'Text', FlatList,
    Platform: { OS: 'android', select: (o: Record<string, unknown>) => o.default }, StyleSheet: { create: (s: unknown) => s, absoluteFill: {}, hairlineWidth: 1 },
    useWindowDimensions: () => ({ width: 400, height: 800, fontScale: 1 }),
  };
});
mock.module('react-native-reanimated', () => ({
  default: { View: 'Moving' },
  useSharedValue: (v: unknown) => React.useRef({ value: v }).current,
  useAnimatedStyle: (f: () => object) => f(),
  withSpring: (v: unknown) => v, withTiming: (v: unknown) => v, withDelay: (_: number, v: unknown) => v,
  interpolate: () => 1, runOnJS: (f: unknown) => f, Easing: { in: () => 0, cubic: 0 },
}));
mock.module('expo-haptics', () => ({ selectionAsync: () => Promise.resolve() }));
mock.module('expo-secure-store', () => ({
  getItemAsync: async (k: string) => kept.get(k) ?? null,
  setItemAsync: async (k: string, v: string) => void kept.set(k, v),
}));
mock.module('../data/auth-store', () => ({ getCurrentUser: () => ({ id: 'me' }) }));
mock.module('../hooks/use-theme', () => ({ useTheme: () => ({ colors: {}, layout: {} }) }));
mock.module('../i18n', () => ({ t: (k: string) => k }));
mock.module('../data/play-offered', () => ({ useOffered: () => ['burro', 'ludo'] }));
mock.module('../components/play/game-art', () => ({ GameMark: 'GameMark' }));
mock.module('../components/ui/text', () => ({ Text: 'Text' }));
mock.module('@expo/vector-icons/Ionicons', () => ({ default: 'Icon' }));
const { AttachPanel } = await import('../components/chat/attach-panel');
const { EmojiPage, TrayHead } = await import('../components/chat/emoji-tray');
const recents = await import('../data/emoji-recents');

let made: ReturnType<typeof create> | null = null;
const show = async (it: React.ReactElement) => {
  await act(async () => { if (made) made.update(it); else made = create(it); });
  return made!.root;
};
/** Time going by, with everything that is due in it drawn. */
const pass = async (ms: number) => { for (let i = 0; i < ms; i += 20) await act(async () => { await new Promise((r) => setTimeout(r, 20)); }); };
const labelled = (root: ReactTestInstance, label: string) => root.findAll((n) => (n.type as unknown) === 'Pressable' && n.props.accessibilityLabel === label);
const press = (root: ReactTestInstance, label: string, how = 'onPress') => act(() => labelled(root, label)[0].props[how]({}));

beforeEach(() => { kept.clear(); scrolledTo = []; recents.forgetEmojis(); });
afterEach(() => { act(() => made?.unmount()); made = null; });

test('every kind of attachment is one tap away, and says which it is', async () => {
  const picked: string[] = [];
  const root = await show(<AttachPanel shown onPick={(k) => picked.push(k)} />);
  for (const key of ['gallery', 'camera', 'document', 'location', 'make_sticker', 'poll']) press(root, `chat.attach_${key}`);
  expect(picked).toEqual(['gallery', 'camera', 'document', 'location', 'make_sticker', 'poll']);
});

test('the games are under them only where they can be played', async () => {
  const played: string[] = [];
  const root = await show(<AttachPanel shown onPick={() => {}} onGame={(g) => played.push(g)} />);
  await pass(600);
  const games = root.findAll((n) => (n.type as unknown) === 'GameMark');
  expect(games.map((g) => g.props.game)).toEqual(['burro', 'ludo']);
  act(() => made!.unmount());
  made = null;
  expect((await show(<AttachPanel shown onPick={() => {}} />)).findAll((n) => (n.type as unknown) === 'GameMark')).toHaveLength(0);
});

test('an emoji is written with one tap, and the list does not move under the finger', async () => {
  const written: string[] = [];
  const page = <EmojiPage shown below={0} onPick={(e) => written.push(e)} />;
  const root = await show(page);
  press(root, '😀'); press(root, '😀'); press(root, '😃');
  expect(written).toEqual(['😀', '😀', '😃']);
  // The last ones used are kept, and seen the next time it opens.
  expect(labelled(root, '😃')).toHaveLength(1);
  await show(<EmojiPage shown={false} below={0} onPick={() => {}} />);
  await show(page);
  expect(labelled(root, '😃')).toHaveLength(2);
  // And it opens on them.
  expect(labelled(root, 'emoji.recent')[0].props.accessibilityState).toEqual({ selected: true });
  expect(JSON.parse([...kept.values()][0])).toEqual(['😃', '😀']);
});

test('holding one with skin tones offers them, and the one chosen is what gets written', async () => {
  const written: string[] = [];
  const root = await show(<EmojiPage shown below={0} onPick={(e) => written.push(e)} />);
  act(() => list.onScroll({ nativeEvent: { contentOffset: { y: 0 } } }));
  // A face has none: it is simply written.
  press(root, '😀', 'onLongPress');
  expect(labelled(root, 'emoji.tones_close')).toHaveLength(0);
  act(() => recents.noteEmoji('👋'));
  await show(<EmojiPage shown={false} below={0} onPick={(e) => written.push(e)} />);
  await show(<EmojiPage shown below={0} onPick={(e) => written.push(e)} />);
  press(root, '👋', 'onLongPress');
  press(root, '👋🏿');
  expect(written).toEqual(['😀', '👋🏿']);
  expect(labelled(root, 'emoji.tones_close')).toHaveLength(0);
});

test('a group is gone to with one tap', async () => {
  const root = await show(<EmojiPage shown below={0} onPick={() => {}} />);
  press(root, 'emoji.food');
  expect(scrolledTo).toHaveLength(1);
  expect(scrolledTo[0].offset).toBeGreaterThan(1000);
  expect(labelled(root, 'emoji.food')[0].props.accessibilityState).toEqual({ selected: true });
});

test('emojis and stickers are one tap from each other, and only emojis have something to take away', async () => {
  const went: string[] = [];
  let erased = 0;
  const root = await show(<TrayHead tray="emojis" onTray={(to) => went.push(to)} onErase={() => { erased += 1; }} />);
  press(root, 'stickers.title');
  expect(went).toEqual(['stickers']);
  act(() => { labelled(root, 'emoji.erase')[0].props.onPressIn(); labelled(root, 'emoji.erase')[0].props.onPressOut(); });
  expect(erased).toBe(1);
  await show(<TrayHead tray="stickers" onTray={() => {}} onErase={() => {}} />);
  expect(labelled(root, 'emoji.erase')).toHaveLength(0);
});

test('held, it goes on taking away until it is let go', async () => {
  let erased = 0;
  const root = await show(<TrayHead tray="emojis" onTray={() => {}} onErase={() => { erased += 1; }} />);
  const button = () => labelled(root, 'emoji.erase')[0].props;
  await act(async () => { button().onPressIn(); await new Promise((r) => setTimeout(r, 700)); button().onPressOut(); });
  const then = erased;
  expect(then).toBeGreaterThan(3);
  await new Promise((r) => setTimeout(r, 150));
  expect(erased).toBe(then);
});

test('the drawings of the games come in one at a time, so the panel is up before them', async () => {
  const root = await show(<AttachPanel shown onPick={() => {}} onGame={() => {}} />);
  const drawn = () => root.findAll((n) => (n.type as unknown) === 'GameMark').length;
  // What each is called is there from the start, and can be tapped.
  expect(labelled(root, 'play.in_chat: play.game_burro')).toHaveLength(1);
  expect(drawn()).toBe(0);
  await pass(600);
  expect(drawn()).toBe(2);
});

test('writing in the field does not draw the panels again', async () => {
  const pick = () => {};
  const root = await show(<AttachPanel shown onPick={pick} />);
  const before = labelled(root, 'chat.attach_poll')[0].props.onPress;
  await show(<AttachPanel shown onPick={pick} />);
  expect(labelled(root, 'chat.attach_poll')[0].props.onPress).toBe(before);
});

test('a screen reader takes one away too: it never presses, it only says "activate"', async () => {
  let erased = 0;
  const root = await show(<TrayHead tray="emojis" onTray={() => {}} onErase={() => { erased += 1; }} />);
  const key = labelled(root, 'emoji.erase')[0].props;
  expect(key.accessibilityActions).toEqual([{ name: 'activate' }]);
  // Pressed as well, everyone else would take two away.
  expect(key.onPress).toBeUndefined();
  act(() => key.onAccessibilityAction({ nativeEvent: { actionName: 'activate' } }));
  expect(erased).toBe(1);
});

test('the skin tones do not wait there for the next time it opens', async () => {
  const page = (shown: boolean) => <EmojiPage shown={shown} below={0} onPick={() => {}} />;
  act(() => recents.noteEmoji('👋'));
  const root = await show(page(true));
  press(root, '👋', 'onLongPress');
  expect(labelled(root, 'emoji.tones_close')).toHaveLength(1);
  await show(page(false));
  await show(page(true));
  expect(labelled(root, 'emoji.tones_close')).toHaveLength(0);
});
