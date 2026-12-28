import { expect, test } from 'bun:test';

import { appleSession, outputFor, preferred, pressSpeaker } from '@/data/call-output';

const phone = ['speaker', 'earpiece'];

test('headphones and Bluetooth come before the speaker and the ear, whatever the call (#815)', () => {
  expect(outputFor(phone, true, false)).toBe('speaker');
  expect(outputFor(phone, false, false)).toBe('earpiece');
  for (const speaker of [true, false]) {
    expect(outputFor([...phone, 'bluetooth'], speaker, false)).toBe('bluetooth');
    // With a wire in there is no ear to go to.
    expect(outputFor(['speaker', 'headset'], speaker, false)).toBe('headset');
  }
  expect(outputFor([], true, false)).toBeUndefined();
  expect(preferred(true).slice(0, 3)).toEqual(['bluetooth', 'headset', 'speaker']);
});

test('the speaker is used with headphones on only by whoever asks for it, and is given back', () => {
  const on = [...phone, 'bluetooth'];
  const asked = pressSpeaker({ speaker: true, asked: false }, true);
  expect(asked).toEqual({ speaker: true, asked: true });
  expect(outputFor(on, asked.speaker, asked.asked)).toBe('speaker');
  const back = pressSpeaker(asked, true);
  expect(back.speaker).toBe(false);
  expect(outputFor(on, back.speaker, back.asked)).toBe('bluetooth');
  expect(pressSpeaker({ speaker: true, asked: false }, false).speaker).toBe(false);
  expect(pressSpeaker({ speaker: false, asked: false }, false).speaker).toBe(true);
});

test('an iPhone is told where the sound goes with nothing on, and never kept from Bluetooth', () => {
  expect(appleSession(true).audioCategoryOptions).toContain('defaultToSpeaker');
  expect(appleSession(false).audioCategoryOptions).not.toContain('defaultToSpeaker');
  for (const s of [true, false]) expect(appleSession(s).audioCategoryOptions).toContain('allowBluetooth');
});
