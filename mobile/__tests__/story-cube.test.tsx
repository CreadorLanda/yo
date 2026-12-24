import { afterEach, expect, mock, test } from 'bun:test';
import React from 'react';
import { act, create, type ReactTestInstance } from 'react-test-renderer';

/** The pages of the story viewer, one per person, turning like a cube. */
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const turns: { to: number; how: string }[] = [];
mock.module('react-native', () => ({
  StyleSheet: { create: (s: unknown) => s, absoluteFill: {} },
  View: 'View',
  useWindowDimensions: () => ({ width: 400, height: 800 }),
}));
mock.module('react-native-reanimated', () => ({
  default: { View: 'Moving' },
  Easing: { out: (e: unknown) => e, cubic: 0 },
  useSharedValue: (v: unknown) => React.useRef({ value: v }).current,
  useAnimatedStyle: () => ({}),
  cancelAnimation: () => {},
  runOnJS: (f: (...a: unknown[]) => void) => f,
  withTiming: (to: number) => { turns.push({ to, how: 'timed' }); return to; },
  withSpring: (to: number) => { turns.push({ to, how: 'thrown' }); return to; },
}));
const { StoryCube, useStoryCube } = await import('../components/story/story-cube');

type Run = { key: string; first: number; last: number };
const runs = (...keys: string[]): Run[] => keys.map((key, i) => ({ key, first: i, last: i }));
let made: ReturnType<typeof create> | null = null;
let cube: ReturnType<typeof useStoryCube>;
const asked: number[] = [];
function Viewer({ list, on, cut = false }: { list: Run[]; on: string; cut?: boolean }) {
  cube = useStoryCube({ runs: list, on, cut, onTurn: (way: number) => { asked.push(way); } });
  return <StoryCube cube={cube} face={(run: Run) => React.createElement('Face', { name: run.key })} />;
}
const show = (list: Run[], on: string, cut = false) => {
  const el = <Viewer list={list} on={on} cut={cut} />;
  act(() => { if (made) made.update(el); else made = create(el); });
};
const faces = (): string[] => made!.root.findAll((n: ReactTestInstance) => (n.type as unknown) === 'Face').map((n) => n.props.name);
const wait = (ms: number) => act(async () => { await new Promise((r) => setTimeout(r, ms)); });
afterEach(() => { act(() => made?.unmount()); made = null; turns.length = asked.length = 0; });

test('it opens with one face, and gets the ones beside it ready once it is still', async () => {
  show(runs('a', 'b', 'c', 'd'), 'b');
  expect(faces()).toEqual(['b']);
  await wait(500);
  expect(faces()).toEqual(['a', 'b', 'c']);
});

test('a sideways drag before that has a face to show', () => {
  show(runs('a', 'b', 'c'), 'b');
  act(() => cube.ready());
  expect(faces()).toEqual(['a', 'b', 'c']);
});

test('a tap turns to the next person at a steady pace', () => {
  show(runs('a', 'b'), 'a');
  show(runs('a', 'b'), 'b');
  expect(turns).toEqual([{ to: 1, how: 'timed' }]);
  expect(faces()).toContain('b');
});

test('the finger turns it, and the screen follows without turning it again', () => {
  show(runs('a', 'b', 'c'), 'b');
  act(() => cube.ready());
  cube.grab();
  cube.drag(-200);
  expect(cube.pos.value).toBe(0.5);
  act(() => cube.release(-200, 0));
  expect(asked).toEqual([1]);
  show(runs('a', 'b', 'c'), 'c');
  expect(turns).toEqual([{ to: 1, how: 'thrown' }]);
});

test('let go too soon it turns back and nobody is told', () => {
  show(runs('a', 'b'), 'a');
  cube.grab();
  cube.drag(-60);
  cube.release(-60, 0);
  expect(turns).toEqual([{ to: 0, how: 'thrown' }]);
  expect(asked).toEqual([]);
});

test('past the first one it only gives; past the last one the viewer is told', () => {
  show(runs('a', 'b'), 'a');
  cube.grab();
  cube.drag(200);
  expect(cube.pos.value).toBeGreaterThan(-0.3);
  cube.release(200, 0);
  expect(turns.pop()).toEqual({ to: 0, how: 'thrown' });
  expect(asked).toEqual([]);
  show(runs('a', 'b'), 'b');
  turns.length = 0;
  cube.grab();
  cube.drag(-200);
  cube.release(-200, 0);
  expect(asked).toEqual([1]); // nothing after: it is for the viewer to close
  expect(turns).toEqual([{ to: 1, how: 'thrown' }]);
});

test('stories that come in before this one move nothing on the glass', () => {
  show(runs('b', 'c'), 'b');
  show(runs('a', 'b', 'c'), 'b');
  expect(turns).toEqual([]);
  expect(cube.pos.value).toBe(0);
});

test('caught halfway through a turn, it goes on from there', () => {
  show(runs('a', 'b', 'c'), 'a');
  act(() => cube.ready());
  cube.grab();
  cube.drag(-200);
  cube.release(-200, 0);
  cube.pos.value = 0.6; // still on its way to b, and the screen has not caught up
  cube.grab();
  cube.drag(-40);
  expect(cube.pos.value).toBeCloseTo(0.7);
  cube.release(-40, -800);
  expect(turns.pop()).toEqual({ to: 2, how: 'thrown' });
});

test('between the moments of one person a tap does not turn anything', () => {
  show(runs('a', 'b'), 'a', true);
  show(runs('a', 'b'), 'b', true);
  expect(turns).toEqual([]);
  expect(cube.pos.value).toBe(1);
  expect(cube.turning.value).toBe(false);
});

test('a tap turns it at once when the next face is there, and the screen does not turn it again', () => {
  show(runs('a', 'b'), 'a');
  act(() => cube.ready());
  cube.go(1);
  expect(turns).toEqual([{ to: 1, how: 'timed' }]);
  show(runs('a', 'b'), 'b');
  expect(turns).toHaveLength(1);
});

test('with no face there yet it waits for it', () => {
  show(runs('a', 'b'), 'a');
  cube.go(1);
  expect(turns).toEqual([]);
});
