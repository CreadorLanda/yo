import { expect, test } from 'bun:test';
import {
  appendPinDigit,
  canSubmitPin,
  formatPinSetAt,
  normalizePinStatus,
  normalizeSessions,
  pinDotCount,
  pinReminderStage,
  removePinDigit,
  sortSessionsCurrentFirst,
} from '../data/pin-pad-policy';

test('pad entry: append digits only, cap length, remove last', () => {
  expect(appendPinDigit('', '1')).toBe('1');
  expect(appendPinDigit('12', 'a')).toBe('12');
  expect(appendPinDigit('12', '34')).toBe('12');
  expect(appendPinDigit('123456789012', '3')).toBe('123456789012');
  expect(removePinDigit('123')).toBe('12');
  expect(removePinDigit('')).toBe('');
});

test('submit needs at least 6 digits; dots grow with entry', () => {
  expect(canSubmitPin('12345')).toBe(false);
  expect(canSubmitPin('123456')).toBe(true);
  expect(canSubmitPin('12345a')).toBe(false);
  expect(pinDotCount(0)).toBe(6);
  expect(pinDotCount(8)).toBe(8);
  expect(pinDotCount(4, 6)).toBe(6);
});

test('pin status normalization: pin_set / pin_set_at', () => {
  expect(normalizePinStatus({ pin_set: true, pin_set_at: '2026-03-12T00:00:00Z' }).pinSet).toBe(true);
  expect(normalizePinStatus({ pin_set: false }).pinSet).toBe(false);
  expect(normalizePinStatus(null).pinSet).toBe(false);
  expect(formatPinSetAt('2026-03-12T00:00:00Z', 'en')).toContain('2026');
  expect(formatPinSetAt(undefined, 'en')).toBe('');
  expect(formatPinSetAt('junk', 'en')).toBe('');
});

test('sessions normalization + current first', () => {
  const list = normalizeSessions({
    sessions: [
      { id: 'a', device_name: 'Phone', platform: 'android', created_at: '2026-01-01T00:00:00Z', last_used_at: '2026-01-02T00:00:00Z', current: false },
      { id: 'b', device_name: 'Tablet', platform: 'ios', created_at: '2026-01-03T00:00:00Z', current: true },
      { nope: true },
    ],
  });
  expect(list).toHaveLength(2);
  const sorted = sortSessionsCurrentFirst(list);
  expect(sorted[0].id).toBe('b');
  expect(sorted[1].label).toBe('Phone');
});

test('reminders: day3/day14 once each, never when PIN set or unknown', () => {
  const created = '2026-01-01T00:00:00Z';
  const day3 = new Date('2026-01-04T00:00:00Z');
  const day20 = new Date('2026-01-21T00:00:00Z');
  expect(pinReminderStage(created, false, new Set(), day3)).toBe('day3');
  expect(pinReminderStage(created, false, new Set(['day3']), day20)).toBe('day14');
  expect(pinReminderStage(created, false, new Set(['day3', 'day14']), day20)).toBeNull();
  expect(pinReminderStage(created, true, new Set(), day20)).toBeNull();
  expect(pinReminderStage(created, null, new Set(), day20)).toBeNull();
  expect(pinReminderStage('junk', false, new Set(), day20)).toBeNull();
});
