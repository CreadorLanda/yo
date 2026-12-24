import { expect, test } from 'bun:test';

import { pressTab } from '../components/ui/tab-press';

const bar = ({ front = true, prevented = false, parent = true } = {}) => {
  const log: string[] = [];
  return {
    log,
    navigation: {
      emit: (e: { type: string; target: string }) => { log.push(`${e.type} ${e.target}`); return { defaultPrevented: prevented }; },
      navigate: (name: string) => { log.push(`to ${name}`); },
      getParent: () => (parent ? { isFocused: () => front } : undefined),
    },
  };
};
const route = { key: 'index-1', name: 'index' };

test('a tab goes to its page', () => {
  const b = bar();
  pressTab(b.navigation, route, false);
  expect(b.log).toEqual(['tabPress index-1', 'to index']);
});

test('the one that is open already only says it was pressed', () => {
  const b = bar();
  pressTab(b.navigation, route, true);
  expect(b.log).toEqual(['tabPress index-1']);
});

test('a page may keep the press for itself', () => {
  const b = bar({ prevented: true });
  pressTab(b.navigation, route, false);
  expect(b.log).toEqual(['tabPress index-1']);
});

test('with another page coming in over the tabs, a press late on them does nothing', () => {
  const b = bar({ front: false });
  pressTab(b.navigation, route, false);
  expect(b.log).toEqual([]);
});

test('with nothing around the tabs it still works', () => {
  const b = bar({ parent: false });
  pressTab(b.navigation, route, false);
  expect(b.log).toEqual(['tabPress index-1', 'to index']);
});
