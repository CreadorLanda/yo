import { describe, expect, test } from 'bun:test';

import { shouldPreviewWhileRinging } from '@/data/ringing-preview';

const base = {
  mode: 'video' as const,
  incoming: false,
  isGroup: false,
  cameraAvailable: true,
  roomConnected: true,
  connected: false,
  away: false,
  alreadyTried: false,
};

describe('own camera while a video call rings (#507)', () => {
  test('starts for the caller on a video call, once the room is up', () => {
    expect(shouldPreviewWhileRinging(base)).toBe(true);
  });

  test('not on a voice call, not for the person answering, not in a group', () => {
    expect(shouldPreviewWhileRinging({ ...base, mode: 'voice' })).toBe(false);
    expect(shouldPreviewWhileRinging({ ...base, incoming: true })).toBe(false);
    expect(shouldPreviewWhileRinging({ ...base, isGroup: true })).toBe(false);
  });

  test('waits for the room and for a camera the phone really has', () => {
    expect(shouldPreviewWhileRinging({ ...base, roomConnected: false })).toBe(false);
    expect(shouldPreviewWhileRinging({ ...base, cameraAvailable: false })).toBe(false);
  });

  test('stops once the call connects, while the app is away, and after one try', () => {
    expect(shouldPreviewWhileRinging({ ...base, connected: true })).toBe(false);
    expect(shouldPreviewWhileRinging({ ...base, away: true })).toBe(false);
    expect(shouldPreviewWhileRinging({ ...base, alreadyTried: true })).toBe(false);
  });
});
