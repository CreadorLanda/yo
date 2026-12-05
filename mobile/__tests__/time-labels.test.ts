import { describe, expect, test } from 'bun:test';

import { callTime, dayBucket, listTime } from '@/data/time-labels';

// Wednesday 2 December 2026, 15:00 local time.
const now = new Date(2026, 11, 2, 15, 0, 0);
const at = (days: number, h: number, m: number) => new Date(2026, 11, 2 - days, h, m, 30).toISOString();

describe('dayBucket', () => {
  test('today, yesterday, earlier by calendar day, not by 24 hours', () => {
    expect(dayBucket(at(0, 0, 5), now)).toBe('today');
    expect(dayBucket(at(1, 23, 59), now)).toBe('yesterday');
    expect(dayBucket(at(2, 10, 0), now)).toBe('earlier');
  });
  test('an unreadable time is earlier rather than a crash', () => {
    expect(dayBucket('Today, 21:18', now)).toBe('earlier');
  });
});

describe('listTime', () => {
  test('today is a clock without seconds', () => {
    expect(listTime(at(0, 9, 7), now, 'pt-PT', 'Ontem')).toBe('09:07');
  });
  test('yesterday is the word, then the weekday, then a short date', () => {
    expect(listTime(at(1, 9, 7), now, 'pt-PT', 'Ontem')).toBe('Ontem');
    expect(listTime(at(3, 9, 7), now, 'en-GB', 'Yesterday')).toBe('Sun');
    expect(listTime(at(30, 9, 7), now, 'pt-PT', 'Ontem')).toBe('02/11/26');
  });
  test('nothing for a missing time', () => {
    expect(listTime('', now, 'pt-PT', 'Ontem')).toBe('');
  });
});

describe('callTime', () => {
  test('only the clock under Today and Yesterday, the date as well beyond', () => {
    expect(callTime(at(0, 21, 18), now, 'pt-PT')).toBe('21:18');
    expect(callTime(at(1, 21, 18), now, 'pt-PT')).toBe('21:18');
    expect(callTime(at(7, 21, 18), now, 'en-GB')).toBe('25 Nov, 21:18');
  });
});
