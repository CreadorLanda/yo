import { expect, test } from 'bun:test';

import {
  addIncomingStickerFile,
  fileNameOf,
  isStickerFileUrl,
  takeIncomingStickerFiles,
} from '@/data/incoming-sticker-files';

test('only local sticker files are taken, never a link or another kind of file', () => {
  expect(isStickerFileUrl('file:///var/mobile/Inbox/Cats.wastickers')).toBe(true);
  expect(isStickerFileUrl('file:///var/mobile/Inbox/a%20b.WEBP')).toBe(true);
  expect(isStickerFileUrl('file:///x/y.jpeg')).toBe(true);
  expect(isStickerFileUrl('https://example.com/cats.wastickers')).toBe(false);
  expect(isStickerFileUrl('file:///x/doc.pdf')).toBe(false);
  expect(isStickerFileUrl('zwosocial://chat/1')).toBe(false);
});

test('the name is the last part of the path, decoded', () => {
  expect(fileNameOf('file:///var/Inbox/My%20Pack.wastickers')).toBe('My Pack.wastickers');
});

test('files wait for the import screen once, in order, without repeats', () => {
  takeIncomingStickerFiles();
  addIncomingStickerFile('file:///a/one.webp');
  addIncomingStickerFile('file:///a/one.webp');
  addIncomingStickerFile('file:///a/two.zip');
  addIncomingStickerFile('https://nope.example/x.webp');
  expect(takeIncomingStickerFiles().map((f) => f.name)).toEqual(['one.webp', 'two.zip']);
  expect(takeIncomingStickerFiles()).toEqual([]);
});
