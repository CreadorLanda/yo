import { describe, expect, test } from 'bun:test';

import { declare, WAITS, yearOf } from '@/data/creations/age';
import en from '@/i18n/locales/en';
import pt from '@/i18n/locales/pt';

type Words = Record<string, Record<string, string>>;
const SECTIONS = ['gallery', 'creations', 'developer', 'testing', 'review'];

/** The same words for one and for many. */
const SAME = new Set(['developer.best_day', 'developer.frames_limit', 'developer.per_second', 'developer.room_to', 'developer.strikes', 'developer.testers_of', 'review.sample_count', 'review.waiting_count']);
/** The one of these is called another way. */
const BESIDE: Record<string, string> = { 'developer.errors_count': 'errors_one', 'review.strikes': 'strike', 'testing.invites_count': 'one_invite' };

describe('a number is said as people say it', () => {
  for (const [lang, all] of [['pt', pt], ['en', en]] as [string, Words][]) {
    test(`every count has a form for one, in ${lang}`, () => {
      const missing = SECTIONS.flatMap((section) =>
        Object.entries(all[section]).flatMap(([key, words]) => (words.includes('{{count}}') && !key.endsWith('_one') && !SAME.has(`${section}.${key}`) && !((BESIDE[`${section}.${key}`] ?? `${key}_one`) in all[section]) ? [`${section}.${key}: ${words}`] : [])),
      );
      expect(missing).toEqual([]);
    });
    test(`and no sentence counts two things at once, in ${lang}`, () => {
      const two = SECTIONS.flatMap((section) => Object.entries(all[section]).flatMap(([key, words]) => (/\{\{users\}\} (pessoas|people)/.test(words) ? [`${section}.${key}`] : [])));
      expect(two).toEqual([]);
    });
  }
});

test('the year that counts is the one that holds, and not the one before it', () => {
  const now = Date.UTC(2026, 11, 26);
  const said = declare(declare(null, 2016, now), 1998, now);
  expect(yearOf(said, now)).toBe(2016);
  expect(yearOf(said, now + WAITS)).toBe(1998);
});
