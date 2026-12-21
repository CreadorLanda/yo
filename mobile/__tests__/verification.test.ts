import { describe, expect, test } from 'bun:test';

import { badgeKind } from '@/data/verification';

describe('badgeKind', () => {
  test('reads the kind the server sends', () => {
    expect(badgeKind({ verification: 'brand' })).toBe('brand');
    expect(badgeKind({ verification: 'official', verified: true })).toBe('official');
  });

  test('none is no badge, even beside an old verified flag', () => {
    expect(badgeKind({ verification: 'none', verified: true })).toBeNull();
  });

  test('an older server with only the flag shows the plain badge', () => {
    expect(badgeKind({ verified: true })).toBe('verified');
    expect(badgeKind({ verified: false })).toBeNull();
  });

  test('a kind this app does not know is not guessed', () => {
    expect(badgeKind({ verification: 'royal', verified: true })).toBeNull();
  });

  test('nothing to read', () => {
    expect(badgeKind(null)).toBeNull();
    expect(badgeKind(undefined)).toBeNull();
    expect(badgeKind({})).toBeNull();
  });
});
