import { afterEach, expect, mock, test } from 'bun:test';
import React from 'react';
import { act, create, type ReactTestInstance } from 'react-test-renderer';

/** On a page, what is out of sight in the panel has to be out of the way of the Tab key too. */
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

mock.module('react-native', () => ({
  View: 'View', Pressable: 'Pressable', FlatList: 'FlatList',
  Platform: { OS: 'web', select: (o: Record<string, unknown>) => o.web ?? o.default }, StyleSheet: { create: (s: unknown) => s, absoluteFill: {}, hairlineWidth: 1 },
  useWindowDimensions: () => ({ width: 400, height: 800 }), Keyboard: { dismiss: () => {} }, BackHandler: {},
}));
mock.module('react-native-reanimated', () => ({
  default: { View: 'Moving' },
  useSharedValue: (v: unknown) => React.useRef({ value: v }).current,
  useAnimatedStyle: (f: () => object) => ({ now: f }),
  withSpring: (v: unknown) => v, withTiming: (v: unknown) => v, runOnJS: (f: unknown) => f, runOnUI: (f: unknown) => f,
}));
const gesture: unknown = new Proxy({}, { get: () => () => gesture });
mock.module('react-native-gesture-handler', () => ({ GestureDetector: ({ children }: { children: React.ReactNode }) => children, Gesture: { Pan: () => gesture, Tap: () => gesture } }));
mock.module('react-native-keyboard-controller', () => ({
  KeyboardGestureArea: 'Drag', useKeyboardHandler: () => {}, useWindowDimensions: () => ({ width: 400, height: 1080 }),
  useReanimatedKeyboardAnimation: () => ({ height: { value: 0 }, progress: { value: 0 } }),
}));
mock.module('expo-router', () => ({ useFocusEffect: () => {} }));
mock.module('expo-haptics', () => ({ selectionAsync: () => Promise.resolve() }));
mock.module('expo-secure-store', () => ({ getItemAsync: async () => null, setItemAsync: async () => {} }));
mock.module('../data/auth-store', () => ({ getCurrentUser: () => ({ id: 'me' }) }));
mock.module('../hooks/use-theme', () => ({ useTheme: () => ({ colors: {} }) }));
mock.module('../i18n', () => ({ t: (k: string) => k }));
mock.module('../components/ui/text', () => ({ Text: 'Text' }));
mock.module('@expo/vector-icons/Ionicons', () => ({ default: 'Icon' }));
const { DockPages } = await import('../components/chat/dock-pages');
const { TrayPages } = await import('../components/chat/emoji-tray');
const { KeyboardLift, useDock } = await import('../components/chat/keyboard-lift');

let made: ReturnType<typeof create> | null = null;
const show = (it: React.ReactElement) => { act(() => { if (made) made.update(it); else made = create(it); }); return made!.root; };
afterEach(() => { act(() => made?.unmount()); made = null; });
/** Whether what is around `type` can be reached. */
const reached = (root: ReactTestInstance, type: string) => {
  for (let at = root.findAll((n) => (n.type as unknown) === type)[0].parent; at; at = at.parent) {
    const style = Object.assign({}, ...[at.props.style].flat(5).filter(Boolean).map((s: { now?: () => object }) => s.now?.() ?? s)) as { visibility?: string };
    if (style.visibility === 'hidden') return false;
  }
  return true;
};
const one = (type: string) => React.createElement(type);

test('of the two pages of the panel, only the one in front', () => {
  const draw = (page: string) => one(page === 'attach' ? 'Attach' : 'Tray');
  show(<DockPages page="attach" draw={draw} />);
  const root = show(<DockPages page="tray" draw={draw} />);
  expect([reached(root, 'Attach'), reached(root, 'Tray')]).toEqual([false, true]);
});

test('of emojis, GIFs and stickers, only the one that is chosen', () => {
  const pages = { emojis: one('Emojis'), gifs: one('Gifs'), stickers: one('Stickers') };
  const all = (root: ReactTestInstance) => ['Emojis', 'Gifs', 'Stickers'].map((type) => reached(root, type));
  for (const tray of ['emojis', 'gifs', 'stickers'] as const) show(<TrayPages tray={tray} {...pages} />);
  expect(all(made!.root)).toEqual([false, false, true]);
  expect(all(show(<TrayPages tray="gifs" {...pages} />))).toEqual([false, true, false]);
  expect(all(show(<TrayPages tray="emojis" {...pages} />))).toEqual([true, false, false]);
});

test('on the way between two pages both are seen, and the one in the middle is not made until it is asked for', () => {
  const pages = { emojis: one('Emojis'), gifs: one('Gifs'), stickers: one('Stickers') };
  show(<TrayPages tray="emojis" {...pages} />);
  const root = show(<TrayPages tray="stickers" {...pages} />);
  expect(root.findAll((n) => (n.type as unknown) === 'Gifs')).toHaveLength(0);
  expect([reached(root, 'Emojis'), reached(root, 'Stickers')]).toEqual([false, true]);
});

test('of a panel that is closed, nothing; and it is as tall as its window allows, not the monitor', () => {
  let dock: ReturnType<typeof useDock>;
  function Page() {
    dock = useDock();
    return <KeyboardLift inset={0} bar={60} dock={dock} panel={one('Panel')} backdrop={null}>{one('Thread')}</KeyboardLift>;
  }
  const root = show(<Page />);
  expect(reached(root, 'Panel')).toBe(false);
  act(() => dock.open());
  expect(reached(root, 'Panel')).toBe(true);
  expect(dock!.tall).toBe(480);
});
