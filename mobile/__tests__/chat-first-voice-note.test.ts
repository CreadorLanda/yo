import { expect, test } from 'bun:test';

import { recordingStart } from '@/data/voice-record-start';

test('with the microphone already allowed, the press records as a hold (#301)', () => {
  expect(recordingStart({ alreadyGranted: true })).toBe('hold');
});

test('the press that asks and is allowed records hands free, so one gesture is enough', () => {
  expect(recordingStart({ alreadyGranted: false, grantedNow: true })).toBe('locked');
});

test('a refusal records nothing, and so does a dialog that gave no answer', () => {
  expect(recordingStart({ alreadyGranted: false, grantedNow: false })).toBe('refused');
  expect(recordingStart({ alreadyGranted: false })).toBe('refused');
});

test('an allowed microphone never turns a later press into a locked one', () => {
  // The permission is remembered, so every press after the first is a hold.
  expect(recordingStart({ alreadyGranted: true, grantedNow: true })).toBe('hold');
});
