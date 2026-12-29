import { expect, mock, test } from 'bun:test';

mock.module('react-native', () => ({ Platform: { OS: 'ios' } }));
mock.module('expo-device', () => ({ modelId: null, totalMemory: null, deviceYearClass: null }));
const { strengthOf } = await import('@/data/phone-strength');

const GB = 1024 ** 3;

test('an old iPhone is asked for less than a new one', () => {
  expect(strengthOf({ os: 'ios', model: 'iPhone8,1' })).toBe('weak');
  // The 7 Plus, and the X.
  expect(strengthOf({ os: 'ios', model: 'iPhone9,2' })).toBe('middle');
  expect(strengthOf({ os: 'ios', model: 'iPhone10,3' })).toBe('middle');
  // The 13 Pro.
  expect(strengthOf({ os: 'ios', model: 'iPhone14,2' })).toBe('strong');
  expect(strengthOf({ os: 'ios', model: 'iPad13,4', memory: 8 * GB })).toBe('strong');
  expect(strengthOf({ os: 'ios', model: null })).toBe('strong');
});

test('an Android phone is known by its memory first', () => {
  // The Galaxy J6, with 2 and with 3 GB.
  expect(strengthOf({ os: 'android', memory: 1.8 * GB, year: 2016 })).toBe('weak');
  expect(strengthOf({ os: 'android', memory: 2.8 * GB, year: 2016 })).toBe('weak');
  expect(strengthOf({ os: 'android', memory: 3.6 * GB, year: 2019 })).toBe('middle');
  expect(strengthOf({ os: 'android', memory: 7.5 * GB, year: 2016 })).toBe('middle');
  expect(strengthOf({ os: 'android', memory: 7.5 * GB, year: 2022 })).toBe('strong');
  expect(strengthOf({ os: 'web' })).toBe('strong');
});
