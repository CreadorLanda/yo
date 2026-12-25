import { beforeEach, expect, mock, test } from 'bun:test';

/** The keyboard after a menu: Android ignores the ask while the menu's window still has the focus. */
let os = 'android';
let up = false;
const asked: string[] = [];
mock.module('react-native', () => ({ Platform: { get OS() { return os; } }, Keyboard: { isVisible: () => up } }));
mock.module('react-native-keyboard-controller', () => ({ KeyboardController: { setFocusTo: (to: string) => asked.push(to) } }));
const { openKeyboard } = await import('../components/ui/open-keyboard');

const field = { focus: () => asked.push('focus') };
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
beforeEach(() => { os = 'android'; up = false; asked.length = 0; });

test('it asks again until the keyboard is there, even of a field that had the focus already', async () => {
  openKeyboard(() => field);
  await wait(200);
  expect(asked).toEqual(['focus']);
  await wait(200);
  expect(asked).toEqual(['focus', 'current']);
  up = true;
  await wait(500);
  expect(asked).toEqual(['focus', 'current']);
});

test('it gives up after a few', async () => {
  openKeyboard(() => field);
  await wait(1500);
  expect(asked.length).toBeLessThanOrEqual(5);
});

test('an iPhone is asked once', async () => {
  os = 'ios';
  openKeyboard(() => field);
  await wait(500);
  expect(asked).toEqual(['focus']);
});

test('a page that is gone is left alone', async () => {
  openKeyboard(() => null);
  await wait(500);
  expect(asked).toEqual([]);
});
