import { expect, mock, test } from 'bun:test';

const files: string[] = [];
let keyboards = 0;
mock.module('react-native', () => ({ Keyboard: { dismiss: () => void keyboards++ } }));
mock.module('@/data/incoming-sticker-files', () => ({ isStickerFileUrl: (url: string) => url.startsWith('file://') && url.endsWith('.wasticker'), addIncomingStickerFile: (url: string) => void files.push(url) }));
mock.module('../data/incoming-sticker-files', () => ({ isStickerFileUrl: (url: string) => url.startsWith('file://') && url.endsWith('.wasticker'), addIncomingStickerFile: (url: string) => void files.push(url) }));
const { redirectSystemPath } = await import('../app/+native-intent');
const open = (path: string) => redirectSystemPath({ path, initial: false });

test('an address of ours opens the screen that it stands for, also with the app already open', () => {
  expect(open('zwosocial://z/ao.exemplo.corrida')).toBe('/gallery/ao.exemplo.corrida');
  expect(open('zwosocial://z/@exemplo')).toBe('/gallery/by/exemplo');
  expect(open('zwosocial://z/login/K7QD-93FM')).toBe('/developer/login/K7QD-93FM');
  expect(open('zwosocial://z/dev/075714e8-fe6a-4cd6-beaf-c935395b61d1')).toBe('/developer/preview/075714e8-fe6a-4cd6-beaf-c935395b61d1');
});

test('what is a screen already goes there, and a file of stickers to its own', () => {
  expect(open('zwosocial://developer')).toBe('zwosocial://developer');
  expect(open('zwosocial://chat/99999999-9999-4999-8999-999999999999')).toBe('zwosocial://chat/99999999-9999-4999-8999-999999999999');
  expect(open('file:///x/pack.wasticker')).toBe('/stickers');
  expect(files).toEqual(['file:///x/pack.wasticker']);
});

test('the keyboard of what was being written does not lie over the page that comes', () => {
  const was = keyboards;
  open('zwosocial://z/ao.exemplo.corrida');
  expect(keyboards).toBe(was + 1);
  redirectSystemPath({ path: 'zwosocial://z/ao.exemplo.corrida', initial: true });
  expect(keyboards).toBe(was + 1);
});
