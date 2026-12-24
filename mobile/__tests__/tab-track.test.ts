import { expect, test } from 'bun:test';

import { tabTrack } from '../components/ui/tab-track';

/** The mark of the open tab travels with the finger between one tab and the next. */
test('it rests on each tab at its own size and stretches halfway', () => {
  expect(tabTrack(3, 100, 1.3)).toEqual({
    inputRange: [0, 0.5, 1, 1.5, 2],
    shift: [0, 50, 100, 150, 200],
    stretch: [1, 1.3, 1, 1.3, 1],
  });
});

test('with one tab, or before the bar has been measured, there is nothing to travel', () => {
  expect(tabTrack(1, 100, 1.3)).toBeNull();
  expect(tabTrack(4, 0, 1.3)).toBeNull();
});
