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
let tap: Pan & { set: Record<string, unknown> };
/** What was sent by itself, and not put there at once. */
let sent: unknown[] = [];
/** Where something was sent by itself, and what happens when it gets there. */
const going = (to: unknown, _: unknown, there?: (done: boolean) => void) => { sent.push(to); there?.(true); return to; };
/** Work for the other thread, held until it is let through. */
let held: (() => void)[] | null = null;
const across = (f: (...a: unknown[]) => void) => (...a: unknown[]) => { if (held) held.push(() => f(...a)); else f(...a); };
let tallness = 800;
/** Another page has been opened over the conversation. */
let covered = false;
mock.module('react-native', () => ({
  View: 'View', Platform: platform, StyleSheet: { create: (s: unknown) => s },
  Keyboard: { dismiss: () => { dismissed += 1; } }, useWindowDimensions: () => ({ height: 640, width: 400 }),
  BackHandler: { addEventListener: (_: string, f: () => boolean) => { back = f; return { remove: () => { back = null; } }; } },
}));
mock.module('react-native-gesture-handler', () => ({
  GestureDetector: ({ children }: { children: React.ReactNode }) => children,
  Gesture: {
    Pan: () => {
      const calls: Pan = (pan = {});
      const g: unknown = new Proxy({}, { get: (_, k: string) => (f: unknown) => { if (typeof f === 'function') calls[k] = f as Pan[string]; return g; } });
      return g;
    },
    Tap: () => {
      const calls = (tap = { set: {} } as unknown as typeof tap);
      const g: unknown = new Proxy({}, { get: (_, k: string) => (f: unknown) => { if (typeof f === 'function') calls[k] = f as Pan[string]; else calls.set[k] = f; return g; } });
      return g;
    },
  },
}));
mock.module('expo-router', () => ({ useFocusEffect: (f: () => void) => { const over = covered; React.useEffect(() => (over ? undefined : f()), [f, over]); } }));
mock.module('react-native-reanimated', () => ({
  default: { View: 'Moving' },
  useSharedValue: (v: unknown) => React.useRef({ value: v }).current,
  // Read when it is asked for, as the phone does on every frame.
  useAnimatedStyle: (f: () => object) => ({ now: f }),
  runOnUI: (f: unknown) => f, runOnJS: across, withSpring: going, withTiming: going,
  interpolate: (v: number, [a, b]: number[], [c, d]: number[]) => c + ((d - c) * (v - a)) / (b - a),
}));
mock.module('react-native-keyboard-controller', () => ({
  KeyboardGestureArea: 'Drag',
  useKeyboardHandler: (h: Keyboard) => { keyboard = h; },
  useReanimatedKeyboardAnimation: () => shut,
  useWindowDimensions: () => ({ height: tallness, width: 400 }),
}));
mock.module('../hooks/use-theme', () => ({ useTheme: () => ({ colors: {} }) }));
const { AwayOnTap, KeyboardLift, FIELD_ID, dragsKeyboard, useDock } = await import('../components/chat/keyboard-lift');

let made: ReturnType<typeof create> | null = null;
let dock: ReturnType<typeof useDock>;
function Page() {
  dock = useDock();
  return (
    <KeyboardLift inset={34} bar={60} dock={dock} grows head={React.createElement('Head')} panel={React.createElement('Panel')} backdrop={React.createElement('Wallpaper')}>
      <AwayOnTap dock={dock} top={90} bottom={60}>{React.createElement('Thread')}</AwayOnTap>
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

const later = (ms: number) => act(async () => { await new Promise((r) => setTimeout(r, ms)); });

beforeEach(() => { platform.OS = 'android'; platform.Version = 34; dismissed = 0; sent = []; held = null; tallness = 800; covered = false; shut = { height: { value: 0 }, progress: { value: 0 } }; });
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

test('a keyboard that comes for something else takes the panel away', async () => {
  show();
  act(() => dock.open());
  await later(450);
  act(() => came());
  expect([dock.shown, seen()]).toEqual([false, 0]);
});

test('one that turns back halfway leaves nothing behind: neither the panel nor the conversation held up', () => {
  show();
  came(); act(() => dock.open()); leaves(1); leaves(0); keyboard.onEnd({ height: 0, progress: 0 });
  act(() => dock.leaveToKeyboard());
  act(() => {
    keyboard.onStart({ height: 334, progress: 1 });
    keyboard.onMove({ height: 150, progress: 0.45 });
    leaves(1, 150); leaves(0); keyboard.onEnd({ height: 0, progress: 0 });
  });
  expect([up(), room(), seen(), dock.shown]).toEqual([0, 0, 0, false]);
});

test('and if the phone says nothing more about it, the panel goes by itself', async () => {
  show();
  came(); act(() => dock.open()); leaves(0); keyboard.onEnd({ height: 0, progress: 0 });
  await later(450);
  act(() => keyboard.onStart({ height: 334, progress: 1 }));
  expect(seen()).toBeGreaterThan(0);
  await later(750);
  expect([up(), seen(), dock.shown]).toEqual([0, 0, false]);
});

test('tapped twice in a hurry, what was asked for last is what there is', () => {
  show();
  came(); act(() => dock.open()); leaves(0); keyboard.onEnd({ height: 0, progress: 0 });
  // The keyboard, and the panel again before the keyboard has said it is coming.
  act(() => { dock.leaveToKeyboard(); dock.open(); });
  act(() => { keyboard.onStart({ height: 334, progress: 1 }); keyboard.onMove({ height: 40, progress: 0.1 }); leaves(1, 40); leaves(0); keyboard.onEnd({ height: 0, progress: 0 }); });
  expect([up(), seen(), dock.shown]).toEqual([300, 334, true]);
  // The panel, and the keyboard before the panel has sent it away.
  act(() => dock.close());
  dismissed = 0;
  held = [];
  act(() => { dock.open(); dock.leaveToKeyboard(); });
  act(() => { const now = held!; held = null; now.forEach((f) => f()); });
  expect(dismissed).toBe(0);
});

test('a keyboard lower than the panel takes the conversation down with it, and not in one step at the end', () => {
  show();
  came(); act(() => dock.open()); leaves(0); keyboard.onEnd({ height: 0, progress: 0 });
  act(() => {
    pan.onStart({ absoluteY: 500 } as never);
    pan.onUpdate({ absoluteY: 330 } as never);
    pan.onEnd({ absoluteY: 330, velocityY: 0 } as never, true as never);
  });
  expect(up()).toBe(480);
  act(() => dock.leaveToKeyboard());
  sent = [];
  act(() => keyboard.onStart({ height: 334, progress: 1 }));
  expect(sent).toEqual([300]);
  act(() => { keyboard.onMove({ height: 334, progress: 1 }); keyboard.onEnd({ height: 334, progress: 1 }); });
  expect([up(), room(), seen()]).toEqual([300, 300, 0]);
});

test('an iPhone that says it is up before it is does not make it shorter', () => {
  platform.OS = 'ios';
  show();
  keyboard.onStart({ height: 334, progress: 1 });
  keyboard.onEnd({ height: 200, progress: 0.6 });
  expect(up()).toBe(300);
});

test('a tap on the conversation puts the panel away, and only while it is there', () => {
  show();
  expect(tap.set.enabled).toBe(false);
  act(() => dock.open());
  expect(tap.set.enabled).toBe(true);
  // A message held for its menu, or a flick of the list, is not a tap.
  expect(tap.set.maxDuration as number).toBeLessThan(260);
  expect(tap.set.maxDistance as number).toBeLessThan(20);
  // The conversation runs under the header and the composer: a tap on them is theirs.
  expect(tap.set.hitSlop).toEqual({ top: -90, bottom: -60 });
  act(() => tap.onEnd({} as never, true as never));
  expect([dock.shown, up()]).toEqual([false, 0]);
});

test('a window that changes height with the panel open settles it again', () => {
  show();
  came(); act(() => dock.open()); leaves(0); keyboard.onEnd({ height: 0, progress: 0 });
  expect(up()).toBe(300);
  tallness = 400;
  act(() => made!.update(<Page />));
  expect(up()).toBe(240);
});

test('what the keyboard is at is read once, and not with every letter written', () => {
  let reads = 0;
  shut = { height: { get value() { reads += 1; return 0; } }, progress: { get value() { reads += 1; return 0; } } } as never;
  show();
  const first = reads;
  for (let i = 0; i < 3; i += 1) act(() => made!.update(<Page />));
  expect(reads).toBe(first);
});

test('with a keyboard plugged in none comes up: the panel goes by itself', async () => {
  show();
  act(() => dock.open());
  act(() => dock.leaveToKeyboard(20));
  expect(seen()).toBeGreaterThan(0);
  await later(40);
  expect([up(), seen()]).toEqual([0, 0]);
});

test('back closes the panel before it leaves the conversation', () => {
  show();
  expect(back).toBeNull();
  act(() => dock.open());
  act(() => { expect(back!()).toBe(true); });
  expect([dock.shown, back]).toEqual([false, null]);
});

test('and with another page over the conversation, back belongs to that page', () => {
  show();
  act(() => dock.open());
  covered = true;
  act(() => made!.update(<Page />));
  expect(back).toBeNull();
  expect(dock.shown).toBe(true);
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

test('what is in the panel is in the same place with a strip at the top and without: one page fades into the other', () => {
  const root = show();
  act(() => dock.open());
  const over = (type: string) => {
    const ids: string[] = [];
    for (let at = one(root, type).parent; at && at.props.testID !== 'dock'; at = at.parent) if (at.props.style?.position === 'absolute') ids.push('over');
    return ids.length > 0;
  };
  expect([over('Head'), over('Panel')]).toEqual([true, false]);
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
