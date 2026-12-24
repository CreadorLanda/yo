import { expect, test } from 'bun:test';

import type { MomentVisibility } from '../data/api/stories';
import type { StoryVisibility } from '../data/mock';
import { momentAudiences, momentReach, momentRequest } from '../data/moment-audience';
import en from '../i18n/locales/en';
import pt from '../i18n/locales/pt';

const STORIES: StoryVisibility[] = ['public', 'contacts', 'close', 'custom'];
const MOMENTS: MomentVisibility[] = ['public', 'contacts', 'private'];

test('only a public story can be kept for everyone', () => {
  for (const story of STORIES) {
    expect(momentAudiences(story).includes('public')).toBe(story === 'public');
    expect(momentAudiences(story)).toContain('private');
  }
});

test('the choice shown is always one of those offered, whatever was picked before', () => {
  for (const story of STORIES) {
    for (const moment of MOMENTS) {
      expect(momentAudiences(story)).toContain(momentReach(story, moment));
    }
  }
});

test('picking a choice and reading it back gives the same choice', () => {
  for (const story of STORIES) {
    for (const reach of momentAudiences(story)) {
      expect(momentReach(story, momentRequest(reach))).toBe(reach);
    }
  }
});

test('changing who sees the story keeps "only me"', () => {
  for (const story of STORIES) expect(momentReach(story, 'private')).toBe('private');
});

test('every choice has its words in both languages', () => {
  for (const reach of new Set(STORIES.flatMap(momentAudiences))) {
    const key = `moments_audience_${reach}` as const;
    expect(pt.stories[key].length).toBeGreaterThan(0);
    expect(en.stories[key].length).toBeGreaterThan(0);
  }
});
