import { expect, test } from 'bun:test';

import { extFromMime, mediaExt } from '@/data/media-ext';

const bytes = (...parts: (string | number[])[]) =>
  new Uint8Array(parts.flatMap((p) => (typeof p === 'string' ? [...p].map((c) => c.charCodeAt(0)) : p)));

test('a song is named after its content, whatever type came with it', () => {
  // What production sends for an iPhone's song, with no type passed by the player.
  expect(mediaExt(bytes([0xff, 0xf1, 0x50, 0x80, 0, 0]), 'audio/aac')).toBe('.aac');
  expect(mediaExt(bytes([0xff, 0xf9, 0x50, 0x80, 0, 0]), '')).toBe('.aac');
  expect(mediaExt(bytes([0xff, 0xfb, 0x90, 0x64, 0, 0]), '')).toBe('.mp3');
  expect(mediaExt(bytes([0, 0, 0, 0x20], 'ftypM4A ', [0, 0, 0, 0]), 'audio/mpeg')).toBe('.m4a');
  expect(mediaExt(bytes('RIFF', [0, 0, 0, 0], 'WAVEfmt '), '')).toBe('.wav');
});

test('the tag in front of a song does not hide what it is', () => {
  const tag = ['ID3', [4, 0, 0, 0, 0, 0, 3], [9, 9, 9]] as (string | number[])[];
  expect(mediaExt(bytes(...tag, [0xff, 0xf1, 0, 0]), '')).toBe('.aac');
  expect(mediaExt(bytes(...tag, [0xff, 0xfb, 0, 0]), '')).toBe('.mp3');
});

test('videos and photos warmed ahead get their own names too', () => {
  expect(mediaExt(bytes([0, 0, 0, 0x20], 'ftypisom', [0, 0, 0, 0]), '')).toBe('.mp4');
  expect(mediaExt(bytes([0, 0, 0, 0x14], 'ftypqt  ', [0, 0, 0, 0]), '')).toBe('.mov');
  expect(mediaExt(bytes([0, 0, 0, 0x18], 'ftypheic', [0, 0, 0, 0]), '')).toBe('.heic');
  expect(mediaExt(bytes([0xff, 0xd8, 0xff, 0xe0]), '')).toBe('.jpg');
});

test('content nobody knows falls back to the type, then to .bin', () => {
  expect(mediaExt(bytes('PK', [3, 4, 0, 0]), 'application/zip')).toBe('.bin');
  expect(mediaExt(bytes([1, 2, 3, 4]), 'audio/mp4')).toBe('.mp4');
  expect(extFromMime('audio/aac')).toBe('.aac');
  expect(mediaExt(new Uint8Array(0), '')).toBe('.bin');
});
