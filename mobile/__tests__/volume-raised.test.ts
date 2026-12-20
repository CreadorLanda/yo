import { describe, expect, test } from 'bun:test';

import { volumeRaised } from '@/data/volume-raised';

describe('volume up (#535)', () => {
  test('a real step up counts', () => {
    expect(volumeRaised(0.5, 0.56)).toBe(true);
    expect(volumeRaised(0, 0.0625)).toBe(true);
  });

  test('down, unchanged and rounding noise do not', () => {
    expect(volumeRaised(0.5, 0.44)).toBe(false);
    expect(volumeRaised(0.5, 0.5)).toBe(false);
    expect(volumeRaised(0.5, 0.5004)).toBe(false);
  });
});
