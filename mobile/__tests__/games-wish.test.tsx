import { afterEach, expect, mock, setSystemTime, test } from 'bun:test';
import React from 'react';
import { act, create } from 'react-test-renderer';

(globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true;
mock.module('react-native', () => ({ Platform: { select: (o: Record<string, unknown>) => o.default, OS: 'android' } }));

const { useGamesWish, WISH_MS } = await import('../hooks/use-games-wish');

afterEach(() => void setSystemTime());

let opened = 0;
let taken = 0;
function Call({ asked, can }: { asked: boolean; can: boolean }) {
  useGamesWish({ asked, can, onTaken: () => (taken += 1), onGrant: () => (opened += 1) });
  return null;
}
const mount = (props: { asked: boolean; can: boolean }) => {
  opened = taken = 0;
  let root!: ReturnType<typeof create>;
  act(() => void (root = create(<Call {...props} />)));
  return (next: { asked: boolean; can: boolean }) => act(() => root.update(<Call {...next} />));
};

test('the people of a call that is running arrive a moment after the screen: the list still opens, once', () => {
  const update = mount({ asked: true, can: false });
  // The address is cleared at once, so that coming back does not open it again.
  expect([taken, opened]).toEqual([1, 0]);
  update({ asked: false, can: false });
  update({ asked: false, can: true });
  expect(opened).toBe(1);
  update({ asked: false, can: false });
  update({ asked: false, can: true });
  expect(opened).toBe(1);
});

test('when somebody only answers much later, no list opens by itself', () => {
  const update = mount({ asked: true, can: false });
  setSystemTime(Date.now() + WISH_MS + 1);
  update({ asked: false, can: true });
  expect(opened).toBe(0);
});

test('asked for again on the same screen, it opens again; not asked for, never', () => {
  const update = mount({ asked: false, can: true });
  expect(opened).toBe(0);
  update({ asked: true, can: true });
  expect(opened).toBe(1);
  update({ asked: false, can: true });
  update({ asked: true, can: true });
  expect(opened).toBe(2);
});

test('the call uses it', async () => {
  expect(await Bun.file('app/call/[id].tsx').text()).toContain('useGamesWish({');
});
