import { expect, test } from 'bun:test';
import { mayPull, pullWay, sheetAt } from '../components/motion/sheet-pull';

/** When a finger moves the sheet and when it moves what is written on it. */
const at = { y: 500, top: 300, scrolled: 0, grip: 'all' as const };

test('a sheet goes down with the finger wherever it is taken', () => {
  expect(mayPull(at)).toBe(true);
});

test('with the list already scrolled, down is for the list', () => {
  expect(mayPull({ ...at, scrolled: 40 })).toBe(false);
  expect(mayPull({ ...at, scrolled: -3 })).toBe(true); // an iPhone list pulled past its top
});

test('its top edge always moves it, whatever the list is doing', () => {
  expect(mayPull({ ...at, y: 330, scrolled: 40 })).toBe(true);
  expect(mayPull({ ...at, y: 200, scrolled: 40 })).toBe(true); // the shade above it too
  expect(mayPull({ ...at, y: 330, grip: 'top' })).toBe(true);
});

test('a map or a field with a lot in it keeps the finger to itself', () => {
  expect(mayPull({ ...at, grip: 'top' })).toBe(false);
});

test('only a finger that goes down takes it', () => {
  expect(pullWay(1, 3)).toBe('wait');
  expect(pullWay(2, 7)).toBe('go');
  expect(pullWay(0, 40)).toBe('go'); // a flick arrives all at once
  expect(pullWay(9, 7)).toBe('stop');
  expect(pullWay(0, -7)).toBe('stop');
});

test('the shade goes with the sheet, and neither goes past its place', () => {
  expect(sheetAt(0, 400)).toEqual({ y: 0, shade: 1 });
  expect(sheetAt(-20, 400)).toEqual({ y: 0, shade: 1 });
  expect(sheetAt(100, 400)).toEqual({ y: 100, shade: 0.75 });
  expect(sheetAt(900, 400)).toEqual({ y: 900, shade: 0 });
});
