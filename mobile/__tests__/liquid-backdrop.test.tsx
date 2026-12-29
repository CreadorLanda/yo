import { afterEach, beforeEach, expect, mock, test } from 'bun:test';
import React from 'react';
import { act, create } from 'react-test-renderer';

/** The ground of the theme that everybody begins with. It drew without an end behind each open screen, also a covered one (#846). */
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
let focused = true;
let active = true;
let calm = false;
let strength = 'strong';
mock.module('react-native', () => ({ View: 'View', StyleSheet: { create: (s: unknown) => s, absoluteFill: {} } }));
mock.module('@react-navigation/native', () => ({ useIsFocused: () => focused }));
mock.module('@shopify/react-native-skia', () => ({ Canvas: 'Canvas', Fill: 'Fill', Shader: 'Shader', Skia: { RuntimeEffect: { Make: () => ({}) } } }));
mock.module('react-native-reanimated', () => ({ useSharedValue: (v: number) => React.useRef({ value: v }).current, useDerivedValue: (f: () => object) => ({ derived: f }) }));
mock.module('../data/phone-strength', () => ({ phoneStrength: () => strength }));
mock.module('../hooks/use-app-active', () => ({ useAppActive: () => active }));
mock.module('../hooks/use-reduce-motion', () => ({ useReduceMotion: () => calm }));
const { LiquidBackdrop } = await import('../components/ui/liquid-backdrop');

const every = globalThis.setInterval;
const clear = globalThis.clearInterval;
let running = new Set<number>();
let made: ReturnType<typeof create> | null = null;
beforeEach(() => {
  [focused, active, calm, strength] = [true, true, false, 'strong'];
  running = new Set();
  let n = 0;
  globalThis.setInterval = (() => (running.add(++n), n)) as never;
  globalThis.clearInterval = ((id: number) => running.delete(id)) as never;
});
afterEach(() => {
  act(() => made?.unmount());
  made = null;
  globalThis.setInterval = every;
  globalThis.clearInterval = clear;
});
const ground = (moves?: boolean) => <LiquidBackdrop tint="#5B3DF5" accent="#3B82F6" base="#FFFFFF" dark={false} moves={moves} />;
function show(moves?: boolean) {
  act(() => { made = create(ground(moves)); });
  act(() => made!.root.findByType('View' as never).props.onLayout({ nativeEvent: { layout: { width: 390, height: 844 } } }));
}
const shader = () => made!.root.findByType('Shader' as never).props.uniforms;

test('it is one picture that stays, at a third of the size', () => {
  show();
  expect(running.size).toBe(0);
  expect(shader().u_time).toBeGreaterThan(0);
  const [style, size] = made!.root.findByType('Canvas' as never).props.style;
  expect([size.width, size.height]).toEqual([130, 282]);
  expect(style.transform).toEqual([{ scale: 3 }]);
});

test('where it may flow it does, and stops as soon as nobody sees it', () => {
  show(true);
  expect(running.size).toBe(1);
  expect(shader().derived).toBeDefined();
  for (const hide of [() => (focused = false), () => (active = false), () => (calm = true)]) {
    [focused, active, calm] = [true, true, false];
    act(() => made!.update(ground(true)));
    expect(running.size).toBe(1);
    hide();
    act(() => made!.update(ground(true)));
    expect(running.size).toBe(0);
    expect(shader().derived).toBeUndefined();
  }
});

test('a weak phone keeps its strength for the conversation', () => {
  strength = 'weak';
  show(true);
  expect(running.size).toBe(0);
});
