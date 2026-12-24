import { afterEach, beforeEach, expect, mock, test } from 'bun:test';
import React from 'react';
import { act, create } from 'react-test-renderer';

/** A card in my hand under the finger: thrown on the table, which it goes to by itself, or put back. */
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

type Pan = Record<string, (...a: never[]) => void>;
let pan: Pan;
let waits: number[] = [];
/** Where the card was sent by itself: 1 is the table. */
let went: unknown[] = [];
/** Everything the card remembers. */
const kept = new Set<{ value: unknown }>();
mock.module('react-native', () => ({ View: 'View', Platform: { OS: 'android', select: (o: Record<string, unknown>) => o.default }, StyleSheet: { create: (s: unknown) => s, absoluteFill: {} } }));
mock.module('react-native-gesture-handler', () => ({
  GestureDetector: ({ children }: { children: React.ReactNode }) => children,
  Gesture: { Pan: () => {
    const calls: Pan = (pan = {});
    const g: unknown = new Proxy({}, { get: (_, k: string) => (f: unknown) => { if (typeof f === 'function') calls[k] = f as Pan[string]; return g; } });
    return g;
  } },
}));
mock.module('react-native-reanimated', () => ({
  default: { View: 'Moving' }, LinearTransition: { duration: () => 0 },
  useSharedValue: (v: unknown) => { const it = React.useRef({ value: v }).current; kept.add(it); return it; }, useAnimatedStyle: (f: () => object) => f(), runOnUI: (f: unknown) => f, Easing: { out: () => 0, cubic: 0 }, withTiming: (v: unknown) => { went.push(v); return v; },
  runOnJS: (f: unknown) => f, withSpring: (v: unknown) => v, withDelay: (ms: number, v: unknown) => { waits.push(ms); return v; },
}));
mock.module('expo-haptics', () => ({ selectionAsync: async () => {}, impactAsync: async () => {}, ImpactFeedbackStyle: {} }));
mock.module('../components/play/french-card', () => ({ CardBack: 'Back' }));
const { HandCard, useFlying } = await import('../components/play/hand-card');

let thrown: { x: number; y: number; at: number }[] = [];
let made: ReturnType<typeof create> | null = null;
let press: () => void = () => {};
const show = (more: { can?: boolean; sideways?: boolean; to?: undefined } = {}) =>
  act(() => { made = create(<HandCard left={40} top={10} z={1} width={80} height={120} can raised={false} to={{ x: 200, y: -300, scale: 1.4, turn: 3 }} onThrow={(at) => thrown.push(at)} {...more}>{(go) => { press = go; return null; }}</HandCard>); });
beforeEach(() => { thrown = []; waits = []; went = []; });
afterEach(() => { act(() => made?.unmount()); });

let state = '';
const touch = { activate: () => { state ||= 'on'; }, fail: () => { state ||= 'off'; } };
const at = (x: number, y: number) => ({ absoluteX: 100 + x, absoluteY: 600 + y });
function drag(x: number, y: number, velocityY = 0) {
  state = '';
  act(() => {
    pan.onTouchesDown({ allTouches: [at(0, 0)] } as never, touch as never);
    pan.onTouchesMove({ allTouches: [at(x / 4, y / 4)] } as never, touch as never);
    if (state !== 'on') return;
    pan.onStart?.({ ...at(x / 4, y / 4) } as never);
    pan.onUpdate({ ...at(x, y) } as never);
    pan.onEnd({ ...at(x, y), velocityY } as never, true as never);
  });
}

test('taken up onto the table it is played, from where it was let go', () => {
  show();
  drag(30, -140);
  expect(thrown).toEqual([{ x: 40 + 40 + 30, y: 10 + 60 - 140, at: expect.any(Number) }]);
  // It sets off from under the finger, before anything is drawn again.
  expect(went).toEqual([1]);
});

test('a flick is enough, a little way is not, and down is never', () => {
  show();
  drag(0, -40);
  drag(60, 0);
  drag(0, 90, 1500);
  expect(thrown).toHaveLength(0);
  drag(0, -40, -1200);
  expect(thrown).toHaveLength(1);
});

test('one that cannot be played stays in the hand', () => {
  show({ can: false });
  drag(0, -200);
  expect([state, thrown.length]).toEqual(['off', 0]);
});

test('in a hand that scrolls, going sideways is scrolling', () => {
  show({ sideways: true });
  drag(120, -20);
  expect([state, thrown.length]).toEqual(['off', 0]);
  drag(10, -160);
  expect(thrown).toHaveLength(1);
});

test('a tap sends it there too', () => {
  show();
  act(() => press());
  expect([thrown.length, went]).toEqual([1, [1]]);
});

test('with a colour still to be chosen it goes nowhere: it waits where it was let go, and then goes home', () => {
  show({ to: undefined });
  drag(0, -200);
  expect([thrown.length, went]).toEqual([1, []]);
  expect(Math.min(...waits)).toBeGreaterThan(200);
});

test('one that has left the hand is drawn until it has landed', async () => {
  let fly: (item: { id: number }) => void = () => {};
  let seen: number[] = [];
  function Hand({ ids }: { ids: number[] }) {
    const { drawn, send } = useFlying(ids.map((id) => ({ id })), 30);
    fly = send;
    seen = drawn.map((x) => (x.away ? -x.item.id : x.item.id));
    return null;
  }
  act(() => { made = create(<Hand ids={[1, 2, 3]} />); });
  act(() => fly({ id: 2 }));
  expect(seen).toEqual([1, 2, 3]);
  act(() => made!.update(<Hand ids={[1, 3]} />));
  expect(seen).toEqual([1, 3, -2]);
  await act(async () => { await new Promise((r) => setTimeout(r, 50)); });
  expect(seen).toEqual([1, 3]);
});

test('refused, it comes home to its place and not to where it was let go', async () => {
  kept.clear();
  show();
  drag(30, -140);
  const heights = () => [...kept].map((k) => (k.value as { y?: number } | null)?.y).filter((y) => y !== undefined);
  expect(heights()).toContain(-140);
  await act(async () => { await new Promise((r) => setTimeout(r, 720)); });
  expect(heights()).not.toContain(-140);
});
