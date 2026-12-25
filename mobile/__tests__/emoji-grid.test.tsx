import { expect, mock, test } from 'bun:test';
import React from 'react';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let width = 411;
type List = { data: { emoji: string }[]; numColumns: number; initialNumToRender: number; getItemLayout: (d: unknown, i: number) => { length: number; offset: number }; renderItem: (i: { item: { emoji: string } }) => React.ReactNode };
let list!: List;
mock.module('react-native', () => ({
  View: 'View',
  StyleSheet: { create: (s: unknown) => s },
  Platform: { OS: 'android', select: (o: Record<string, unknown>) => o.android ?? o.default },
  useWindowDimensions: () => ({ width, height: 800 }),
}));
mock.module('@/components/ui/sheet', () => ({
  FlatList: (p: List) => { list = p; return null; },
}));
mock.module('@/components/ui/keyboard-away', () => ({ DRAG_AWAY: 'on-drag' }));

const { EmojiGrid } = await import('../components/ui/emoji-grid');

let made: ReactTestRenderer | undefined;
const show = (query = '') => {
  act(() => { made?.unmount(); });
  act(() => { made = create(<EmojiGrid query={query}>{(emoji) => emoji}</EmojiGrid>); });
};

test('a page of it is drawn, not the thousands there are', () => {
  show();
  expect(list.data.length).toBeGreaterThan(1000);
  expect(list.initialNumToRender * list.numColumns).toBeLessThan(120);
});

test('it is as tall as it will be from the start, so the sheet does not grow on the way up', () => {
  show();
  const a = list.getItemLayout(list.data, 0);
  const b = list.getItemLayout(list.data, 3);
  expect([a.offset, b.offset]).toEqual([0, a.length * 3]);
});

test('as many to a row as fit', () => {
  width = 411; show();
  expect(list.numColumns).toBe(7);
  width = 320; show();
  expect(list.numColumns).toBe(5);
  width = 1000; show();
  expect(list.numColumns).toBe(18);
  width = 411;
});

test('it looks for what is written', () => {
  show('heart');
  expect(list.data.length).toBeGreaterThan(5);
  expect(list.data.length).toBeLessThan(200);
});
