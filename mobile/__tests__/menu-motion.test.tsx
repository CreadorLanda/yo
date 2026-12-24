import { afterEach, expect, mock, test } from 'bun:test';
import React from 'react';
import { act, create } from 'react-test-renderer';

/** The menu of a message: it opens out of the bubble it belongs to and goes back into it. */
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const went: number[] = [];
const waits: number[] = [];
mock.module('react-native', () => ({ Platform: { OS: 'ios' } }));
mock.module('react-native-reanimated', () => ({
  default: { View: 'Moving' },
  useSharedValue: (v: number) => React.useRef({ value: v }).current,
  useAnimatedStyle: (f: () => unknown) => f(),
  interpolate: (v: number, i: number[], o: number[]) => { const k = Math.min(1, Math.max(0, (v - i[0]) / (i[1] - i[0]))); return o[0] + k * (o[1] - o[0]); },
  withTiming: (v: number) => { went.push(v); return v; },
  withSpring: (v: number) => { went.push(v); return v; },
  withDelay: (ms: number, v: number) => { waits.push(ms); return v; },
  Easing: { in: () => 0, cubic: 0 },
}));
const { unfoldAt, cornerOf, useMenuMotion, Unfold, OneByOne } = await import('../components/chat/menu-motion');

let made: ReturnType<typeof create> | null = null;
afterEach(() => { act(() => made?.unmount()); made = null; went.length = 0; waits.length = 0; });

test('it grows from almost nothing to its size, and can be seen before it has finished', () => {
  expect(unfoldAt(0)).toEqual({ opacity: 0, scale: 0.3 });
  expect(unfoldAt(1)).toEqual({ opacity: 1, scale: 1 });
  expect(unfoldAt(0.5).opacity).toBe(1);
  expect(unfoldAt(1.02).opacity).toBe(1); // a spring goes a little past the end
});

test('it comes out of the corner that touches the bubble', () => {
  expect(cornerOf({ mine: true, above: false })).toBe('right top');
  expect(cornerOf({ mine: false, above: false })).toBe('left top');
  expect(cornerOf({ mine: true, above: true })).toBe('right bottom');
  expect(cornerOf({ mine: false, above: true })).toBe('left bottom');
});

test('closing plays the way back once, however many times it is asked, and only then lets go', async () => {
  let closed = 0;
  let close = () => {};
  function Menu() {
    const m = useMenuMotion(() => { closed += 1; });
    close = m.close;
    return <Unfold p={m.p} from="right top"><OneByOne at={3}>{null}</OneByOne></Unfold>;
  }
  act(() => { made = create(<Menu />); });
  expect(went).toEqual([1, 1]); // the reaction and the menu
  expect(waits[0]).toBeGreaterThan(0);
  went.length = 0;
  act(() => { close(); close(); });
  expect(went).toEqual([0]);
  expect(closed).toBe(0);
  await act(async () => { await new Promise((r) => setTimeout(r, 260)); });
  expect(closed).toBe(1);
});

test('what opens a window or the keyboard waits for the menu to be gone', async () => {
  const order: string[] = [];
  let closeThen = (_: () => void) => {};
  function Menu() {
    const m = useMenuMotion(() => { order.push('closed'); });
    closeThen = m.closeThen;
    return null;
  }
  act(() => { made = create(<Menu />); });
  act(() => { closeThen(() => order.push('asked')); closeThen(() => order.push('asked twice')); });
  expect(order).toEqual([]);
  await act(async () => { await new Promise((r) => setTimeout(r, 260)); });
  expect(order).toEqual(['closed', 'asked']);
});

test('in the chat, those are all the ones that do', async () => {
  const chat = await Bun.file(`${import.meta.dir}/../app/chat/[id].tsx`).text();
  const item = (name: string) => new RegExp(`\\{[^{}]*onPress: ${name},[^{}]*\\}`).exec(chat)?.[0] ?? '';
  for (const name of ['onForward', 'onEdit', 'onInfo', 'onReportWink', 'onDelete']) expect([name, /after: true/.test(item(name))]).toEqual([name, true]);
  for (const name of ['onReply', 'onCopy', 'onSelect']) expect([name, /after: true/.test(item(name))]).toEqual([name, false]);
});
