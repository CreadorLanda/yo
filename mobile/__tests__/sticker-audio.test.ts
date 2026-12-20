import { expect, test } from 'bun:test';

import {
  STICKER_AUDIO_MAX_BYTES,
  STICKER_AUDIO_MAX_MS,
  checkRecording,
  encodeStickerContent,
  nextPlayState,
  stickerAudioOf,
  stickerMediaIds,
} from '@/data/sticker-audio';

const IMG = '/api/media/11111111-1111-1111-1111-111111111111/file';
const SND = '/api/media/22222222-2222-2222-2222-222222222222/file';

test('a clip is accepted up to the limit, and refused when empty, long or heavy', () => {
  expect(checkRecording({ durationMs: 3000, bytes: 20_000 })).toBe('ok');
  expect(checkRecording({ durationMs: STICKER_AUDIO_MAX_MS })).toBe('ok');
  expect(checkRecording({ durationMs: STICKER_AUDIO_MAX_MS + 300 })).toBe('ok');
  expect(checkRecording({ durationMs: 0 })).toBe('empty');
  expect(checkRecording({ durationMs: STICKER_AUDIO_MAX_MS + 1000 })).toBe('too_long');
  expect(checkRecording({ durationMs: 2000, bytes: STICKER_AUDIO_MAX_BYTES + 1 })).toBe('too_big');
});

test('a sticker with sound carries both addresses; one without is exactly as before', () => {
  const withSound = encodeStickerContent(IMG, SND);
  expect(stickerAudioOf(withSound)).toBe(SND);
  expect(JSON.parse(encodeStickerContent(IMG))).toEqual({ url: IMG, caption: '' });
  expect(stickerAudioOf(encodeStickerContent(IMG))).toBeNull();
});

test('an old client reading a sticker with sound still gets the image, in the field it reads', () => {
  // decodeMediaContent reads `url` and ignores what it does not know.
  expect(JSON.parse(encodeStickerContent(IMG, SND)).url).toBe(IMG);
});

test('only a media address counts as a sound: nothing else is ever played', () => {
  for (const bad of ['https://evil.example/a.m4a', 'file:///etc/passwd', '/api/media/not-a-uuid/file', 42, null, '']) {
    expect(stickerAudioOf(JSON.stringify({ url: IMG, audio: bad }))).toBeNull();
  }
  expect(stickerAudioOf('plain text')).toBeNull();
  expect(stickerAudioOf('{broken')).toBeNull();
});

test('both files are linked to the message, the sound only when there is one', () => {
  expect(stickerMediaIds({ media_id: 'a' })).toEqual(['a']);
  expect(stickerMediaIds({ media_id: 'a', audio_media_id: 'b' })).toEqual(['a', 'b']);
  expect(stickerMediaIds({ media_id: 'a', audio_media_id: null })).toEqual(['a']);
});

test('the button plays on request, stops what plays, and replays when done', () => {
  expect(nextPlayState({ playing: false, finished: false })).toBe('play');
  expect(nextPlayState({ playing: true, finished: false })).toBe('stop');
  expect(nextPlayState({ playing: false, finished: true })).toBe('replay');
});
