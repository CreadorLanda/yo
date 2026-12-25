import { afterEach, expect, mock, test } from 'bun:test';
import React from 'react';
import { act, create } from 'react-test-renderer';

/** A sheet that comes up, is thrown down with the finger and leaves in its own time. */
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const phone = { OS: 'android', select: (o: Record<string, unknown>) => o.default ?? o.android };
type Move = { to: number; done?: (ok: boolean) => void };
const moves: Move[] = [];
const go = (to: number, _: unknown, done?: (ok: boolean) => void) => { moves.push({ to, done }); return to; };
type Pan = Record<string, (...a: unknown[]) => void>;
let pan: Pan;
const at: { y?: { value: unknown } } = {};
const recorder = () => {
  const calls: Pan = {};
  const g: Record<string, unknown> = {};
  for (const k of ['manualActivation', 'onTouchesDown', 'onTouchesMove', 'onStart', 'onUpdate', 'onEnd', 'onFinalize', 'maxPointers', 'enabled']) {
    g[k] = (f: unknown) => { if (typeof f === 'function') calls[k] = f as Pan[string]; return g; };
  }
  pan = calls;
  return g;
};
mock.module('react-native', () => ({
  Platform: phone,
  Keyboard: { isVisible: () => false, metrics: () => undefined, dismiss() {} },
  Modal: 'Modal', View: 'View', ScrollView: 'ScrollView', FlatList: 'FlatList',
  StyleSheet: { create: (s: unknown) => s, absoluteFill: {}, absoluteFillObject: {} },
  useWindowDimensions: () => ({ width: 400, height: 800 }),
}));
mock.module('react-native-gesture-handler', () => ({
  Gesture: { Pan: recorder }, GestureDetector: ({ children }: { children: React.ReactNode }) => children, GestureHandlerRootView: 'Root',
}));
mock.module('react-native-reanimated', () => ({
  default: { View: 'Moving' },
  Easing: { in: (e: unknown) => e, out: (e: unknown) => e, cubic: 0 },
  useSharedValue: (v: unknown) => {
    const held = React.useRef({ value: v }).current;
    // The first one is where the sheet is.
    if (v === 800) at.y ??= held;
    return held;
  },
  useAnimatedStyle: () => ({}),
  runOnUI: (f: (...a: unknown[]) => void) => f,
  runOnJS: (f: (...a: unknown[]) => void) => f,
  withTiming: go, withSpring: go, cancelAnimation() {},
}));
const { SheetModal } = await import('../components/ui/sheet');
const { SheetEdge } = await import('../components/ui/sheet-edge');

let made: ReturnType<typeof create> | null = null;
let asked = 0;
function Page({ open, word }: { open: boolean; word: string | null }) {
  return (
    <SheetModal visible={open} onRequestClose={() => { asked++; }}>
      <SheetEdge />
      {word ? React.createElement('Words', null, word) : null}
    </SheetModal>
  );
}
const show = (open: boolean, word: string | null) =>
  act(() => { const page = <Page open={open} word={word} />; if (made) made.update(page); else made = create(page); });
const words = () => made!.root.findAll((n) => n.type === ('Words' as never)).map((n) => n.props.children);
const modal = () => made!.root.findAll((n) => n.type === ('Modal' as never))[0]?.props;
/** What the phone answers once it has laid the sheet out. */
const lay = (h: number) =>
  act(() => { made!.root.findAll((n) => n.type === ('View' as never) && !!n.props.onLayout).at(-1)!.props.onLayout({ nativeEvent: { layout: { height: h } } }); });
afterEach(() => { act(() => made?.unmount()); made = null; asked = moves.length = 0; at.y = undefined; phone.OS = 'android'; });

test('it comes up once it is known how tall it is', () => {
  show(true, 'a');
  expect(moves).toHaveLength(0);
  lay(300);
  expect(moves.map((m) => m.to)).toEqual([0]);
  lay(340); // it grew with what came from the server
  expect(moves).toHaveLength(1);
});

test('told to close, it keeps what it said until it is gone', () => {
  show(true, 'a');
  lay(300);
  moves.length = 0;
  show(false, null);
  expect(words()).toEqual(['a']);
  expect(moves[0].to).toBeGreaterThanOrEqual(300);
  act(() => moves[0].done?.(true));
  expect(modal()).toBeUndefined();
});

test('opened again on the way out, it comes back with the new words', () => {
  show(true, 'a');
  lay(300);
  show(false, null);
  const out = moves.at(-1)!;
  show(true, 'b');
  expect(words()).toEqual(['b']);
  expect(moves.at(-1)!.to).toBe(0);
  act(() => out.done?.(false)); // the way out was cut short
  expect(words()).toEqual(['b']);
});

test('thrown down, it leaves first and tells the page after', () => {
  show(true, 'a');
  lay(300);
  moves.length = 0;
  pan.onStart({ translationY: 0 });
  pan.onUpdate({ translationY: 160 });
  pan.onEnd({ velocityY: 0 }, true);
  expect(moves[0].to).toBeGreaterThanOrEqual(300);
  expect(asked).toBe(0);
  act(() => moves[0].done?.(true));
  expect(asked).toBe(1);
  show(false, null);
  expect(modal()).toBeUndefined();
});

test('a page that will not have it closed gets it back', async () => {
  show(true, 'a');
  lay(300);
  pan.onUpdate({ translationY: 160 });
  pan.onEnd({ velocityY: 0 }, true);
  act(() => moves.at(-1)!.done?.(true));
  await act(async () => { await new Promise((r) => setTimeout(r, 450)); });
  expect(moves.at(-1)!.to).toBe(0);
});

test('nudged, it comes back up', () => {
  show(true, 'a');
  lay(300);
  moves.length = 0;
  pan.onUpdate({ translationY: 30 });
  pan.onEnd({ velocityY: 0 }, true);
  expect(moves.map((m) => m.to)).toEqual([0]);
  expect(asked).toBe(0);
});

test('an iPhone takes it down itself, so that what opens next can open', () => {
  phone.OS = 'ios';
  show(true, 'a');
  lay(300);
  expect(modal().animationType).toBe('none');
  show(false, null);
  expect(modal()).toMatchObject({ visible: false, animationType: 'slide' });
  expect(words()).toEqual(['a']);
});

test('it says when it has left, and only then', () => {
  let left = 0;
  const page = (open: boolean) => <SheetModal visible={open} onRequestClose={() => {}} onGone={() => { left++; }}><SheetEdge /></SheetModal>;
  act(() => { made = create(page(true)); });
  lay(300);
  moves.length = 0;
  act(() => made!.update(page(false)));
  act(() => made!.update(page(false))); // the page drew itself again on the way
  expect([left, moves.length]).toEqual([0, 1]);
  act(() => moves[0].done?.(true));
  expect(left).toBe(1);
});

const moving = () => made!.root.findAll((n) => n.type === ('Moving' as never)).at(-1)!.props;

test('opened a second time, it starts from below again', () => {
  phone.OS = 'ios';
  show(true, 'a');
  lay(300);
  show(false, null);
  act(() => modal().onDismiss());
  expect(at.y!.value).toBe(800);
});

test('on its way out it takes no more touches', () => {
  show(true, 'a');
  lay(300);
  expect(moving().pointerEvents).toBe('auto');
  show(false, null);
  expect(moving().pointerEvents).toBe('none');
});
