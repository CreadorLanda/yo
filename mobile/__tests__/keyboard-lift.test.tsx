import { afterEach, beforeEach, expect, mock, test } from 'bun:test';
import React from 'react';
import { act, create, type ReactTestInstance } from 'react-test-renderer';

/** The conversation above the keyboard or above the panel in its place: what moves, what stays, and what the finger can drag. */
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

type Event = { height: number; progress: number };
type Keyboard = Record<'onStart' | 'onMove' | 'onInteractive' | 'onEnd', (e: Event) => void>;
const platform = { OS: 'ios', Version: 18 as number | string, select: (o: Record<string, unknown>) => o.default };
let keyboard: Keyboard;
let back: (() => boolean) | null = null;
let dismissed = 0;
let shut: { height: { value: number }; progress: { value: number } };
type Pan = Record<string, (...a: never[]) => void>;
let pan: Pan;
/** Where something was sent by itself, and what happens when it gets there. */
const going = (to: unknown, _: unknown, there?: (done: boolean) => void) => { there?.(true); return to; };
mock.module('react-native', () => ({
  View: 'View', Platform: platform, StyleSheet: { create: (s: unknown) => s },
  Keyboard: { dismiss: () => { dismissed += 1; } },
  BackHandler: { addEventListener: (_: string, f: () => boolean) => { back = f; return { remove: () => { back = null; } }; } },
}));
mock.module('react-native-gesture-handler', () => ({
  GestureDetector: ({ children }: { children: React.ReactNode }) => children,
  Gesture: { Pan: () => {
    const calls: Pan = (pan = {});
    const g: unknown = new Proxy({}, { get: (_, k: string) => (f: unknown) => { if (typeof f === 'function') calls[k] = f as Pan[string]; return g; } });
    return g;
  } },
}));
mock.module('react-native-reanimated', () => ({
  default: { View: 'Moving' },
  useSharedValue: (v: unknown) => React.useRef({ value: v }).current,
  // Read when it is asked for, as the phone does on every frame.
  useAnimatedStyle: (f: () => object) => ({ now: f }),
  runOnUI: (f: unknown) => f, runOnJS: (f: unknown) => f, withSpring: going, withTiming: going,
  interpolate: (v: number, [a, b]: number[], [c, d]: number[]) => c + ((d - c) * (v - a)) / (b - a),
}));
mock.module('react-native-keyboard-controller', () => ({
  KeyboardGestureArea: 'Drag',
  useKeyboardHandler: (h: Keyboard) => { keyboard = h; },
  useReanimatedKeyboardAnimation: () => shut,
  useWindowDimensions: () => ({ height: 800, width: 400 }),
}));
mock.module('../hooks/use-theme', () => ({ useTheme: () => ({ colors: {} }) }));
const { KeyboardLift, FIELD_ID, dragsKeyboard, useDock } = await import('../components/chat/keyboard-lift');

let made: ReturnType<typeof create> | null = null;
let dock: ReturnType<typeof useDock>;
function Page() {
  dock = useDock();
  return (
    <KeyboardLift inset={34} bar={60} dock={dock} grows head={React.createElement('Head')} panel={React.createElement('Panel')} backdrop={React.createElement('Wallpaper')}>
      {React.createElement('Thread')}
    </KeyboardLift>
  );
}
const show = (): ReactTestInstance => {
  act(() => { made = create(<Page />); });
  const lift = made!.root.findAll((n) => n.props.testID === 'lift' && typeof n.type === 'string')[0];
  act(() => lift.props.onLayout({ nativeEvent: { layout: { x: 0, y: 0, width: 400, height: 800 } } }));
  return made!.root;
};
const one = (root: ReactTestInstance, type: string) => root.findAll((n) => (n.type as unknown) === type)[0];
const styleOf = (id: string) => {
  const it = made!.root.findAll((n) => n.props.testID === id && typeof n.type === 'string')[0];
  return Object.assign({}, ...[it.props.style].flat(5).filter(Boolean).map((s: { now?: () => object }) => s.now?.() ?? s)) as { paddingTop?: number; transform: { translateY: number }[] };
};
/** How far up the conversation is, and how much of the panel can be seen. */
const up = () => -styleOf('lift').transform[0].translateY;
const room = () => styleOf('lift').paddingTop;
const seen = () => 34 + 480 - styleOf('dock').transform[0].translateY;
/** The keyboard, with the 34 of the home bar in it, the way each phone tells of it. */
const comes = (height = 334) => { keyboard.onStart({ height, progress: 1 }); for (const progress of [0.3, 0.7, 1]) keyboard.onMove({ height: height * progress, progress }); };
const came = (height = 334) => { comes(height); keyboard.onEnd({ height, progress: 1 }); };
const leaves = (progress: number, height = 334) => { if (progress === 1) keyboard.onStart({ height: 0, progress: 0 }); keyboard.onMove({ height: height * progress, progress }); };

beforeEach(() => { platform.OS = 'android'; platform.Version = 34; dismissed = 0; shut = { height: { value: 0 }, progress: { value: 0 } }; });
afterEach(() => { act(() => made?.unmount()); made = null; });

test('the thread moves with the keyboard and the wallpaper stays where it is', () => {
  const root = show();
  const lift = root.findAll((n) => n.props.testID === 'lift')[0];
  expect(one(lift, 'Thread')).toBeDefined();
  expect(one(lift, 'Wallpaper')).toBeUndefined();
  expect(one(root, 'Wallpaper')).toBeDefined();
});

test('it is carried, laid out once at the end, and the room for the home bar goes under the keyboard', () => {
  show();
  keyboard.onStart({ height: 334, progress: 1 });
  keyboard.onMove({ height: 167, progress: 0.5 });
  expect([up(), room()]).toEqual([150, 0]);
  keyboard.onMove({ height: 334, progress: 1 });
  keyboard.onEnd({ height: 334, progress: 1 });
  expect([up(), room()]).toEqual([300, 300]);
  // On the way down the room goes first, out of sight.
  keyboard.onStart({ height: 0, progress: 0 });
  expect([up(), room()]).toEqual([300, 0]);
});

test('a keyboard that grew on its way up is measured again when it stops', () => {
  show();
  keyboard.onStart({ height: 334, progress: 1 });
  keyboard.onMove({ height: 334, progress: 1 });
  keyboard.onEnd({ height: 360, progress: 1 });
  expect([up(), room()]).toEqual([326, 326]);
});

test('an iPhone is told where the keyboard is going, and goes there with it', () => {
  platform.OS = 'ios';
  show();
  keyboard.onStart({ height: 334, progress: 1 });
  expect(up()).toBe(300);
});

test('a page that opens with the keyboard already up starts over it', () => {
  shut = { height: { value: -334 }, progress: { value: 1 } };
  show();
  expect([up(), room()]).toEqual([300, 300]);
});

test('the panel takes the place of the keyboard and nothing moves', () => {
  show();
  came();
  act(() => dock.open());
  expect([dock.shown, dismissed]).toEqual([true, 1]);
  for (const progress of [1, 0.6, 0.2, 0]) {
    leaves(progress);
    expect([up(), room(), seen()]).toEqual([300, 300, 334]);
  }
  keyboard.onEnd({ height: 0, progress: 0 });
  expect([up(), room(), seen()]).toEqual([300, 300, 334]);
});

test('and gives it back: it is under the keyboard until that is up', () => {
  show();
  came();
  act(() => dock.open());
  leaves(1); leaves(0);
  act(() => dock.leaveToKeyboard());
  expect(dock.shown).toBe(false);
  comes();
  expect([up(), seen()]).toEqual([300, 334]);
  keyboard.onEnd({ height: 334, progress: 1 });
  expect([up(), room(), seen()]).toEqual([300, 300, 0]);
});

test('from nothing it comes up by itself, as tall as the last keyboard was', () => {
  show();
  came(284);
  leaves(1); keyboard.onEnd({ height: 0, progress: 0 });
  act(() => dock.open());
  expect([up(), room(), seen()]).toEqual([250, 250, 284]);
  act(() => dock.close());
  expect([up(), room(), seen(), dock.shown]).toEqual([0, 0, 0, false]);
});

test('a keyboard that comes for something else takes the panel away', () => {
  show();
  act(() => dock.open());
  act(() => came());
  expect([dock.shown, seen()]).toEqual([false, 0]);
});

test('with a keyboard plugged in none comes up: the panel goes by itself', async () => {
  show();
  act(() => dock.open());
  act(() => dock.leaveToKeyboard(20));
  expect(seen()).toBeGreaterThan(0);
  await act(async () => { await new Promise((r) => setTimeout(r, 40)); });
  expect([up(), seen()]).toEqual([0, 0]);
});

test('back closes the panel before it leaves the conversation', () => {
  show();
  expect(back).toBeNull();
  act(() => dock.open());
  act(() => { expect(back!()).toBe(true); });
  expect([dock.shown, back]).toEqual([false, null]);
});

test('the finger takes it down by its handle, and the conversation comes down with it', () => {
  show();
  came(); act(() => dock.open()); leaves(0); keyboard.onEnd({ height: 0, progress: 0 });
  act(() => {
    pan.onStart({ absoluteY: 500 } as never);
    pan.onUpdate({ absoluteY: 600 } as never);
  });
  expect(up()).toBe(200);
  act(() => {
    pan.onUpdate({ absoluteY: 700 } as never);
    pan.onEnd({ absoluteY: 700, velocityY: 0 } as never, true as never);
  });
  expect([up(), dock.shown]).toEqual([0, false]);
});

test('taken up it covers more, says so, and opened again it is as tall as the keyboard', () => {
  const root = show();
  came(); act(() => dock.open()); leaves(0); keyboard.onEnd({ height: 0, progress: 0 });
  expect(one(root, 'Head')).toBeDefined();
  const drag = (to: number) => act(() => {
    pan.onStart({ absoluteY: 500 } as never);
    pan.onUpdate({ absoluteY: to } as never);
    pan.onEnd({ absoluteY: to, velocityY: 0 } as never, true as never);
  });
  drag(330);
  expect([up(), dock.grown]).toEqual([480, true]);
  drag(620);
  expect([up(), dock.grown]).toEqual([300, false]);
  drag(330);
  act(() => dock.open());
  expect([up(), dock.grown]).toEqual([300, false]);
});

test('on Android 11 and up the finger takes the keyboard down, starting at the bar', () => {
  const drag = one(show(), 'Drag');
  expect(drag.props).toMatchObject({ interpolator: 'ios', offset: 60, textInputNativeID: FIELD_ID });
  expect(one(drag, 'Thread')).toBeDefined();
  expect(one(drag, 'Panel')).toBeUndefined();
});

test('nowhere else is the area there: an iPhone list does it by itself', () => {
  platform.Version = 29;
  expect(one(show(), 'Drag')).toBeUndefined();
  act(() => made?.unmount());
  platform.OS = 'ios';
  expect(one(show(), 'Drag')).toBeUndefined();
  expect(dragsKeyboard('ios')).toBe('interactive');
  expect(dragsKeyboard('android')).toBe('none');
  expect(dragsKeyboard('web')).toBe('none');
});
