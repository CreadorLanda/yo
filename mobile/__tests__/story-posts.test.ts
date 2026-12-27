import { expect, test } from 'bun:test';

import type { Post } from '@/data/post-store';
import { storyPosts } from '@/data/story-posts';

const now = Date.parse('2026-12-27T15:00:00Z');
const day = 86_400_000;
const post = (id: string, age: number, kind: Post['kind'] = 'post') => ({
  id,
  createdAt: new Date(now - age).toISOString(),
  kind,
  slides: kind === 'reel' ? [{ id: 'video' }] : [{ id: 'one' }, { id: 'two' }],
} as Post);

test('a carousel stays together for 24 hours, independently of the lifetime of the profile post', () => {
  const album = post('album', 0);
  const reel = post('clip', day - 1, 'reel');
  const feed = [album, reel, post('old', day)];
  const first = storyPosts(feed, now);
  expect(first.recent).toEqual([album, reel]);
  expect(first.recent[0]).toBe(album);
  expect(first.nextExpiry).toBe(now + 1);
  expect(first.reachedEnd).toBe(true);
  expect(storyPosts(feed, now + 1).recent).toEqual([album]);
  expect(storyPosts(feed, now + day).recent).toEqual([]);
  expect(feed).toHaveLength(3);
  expect(album.slides).toHaveLength(2);
});

test('unpublished posts and invalid dates cannot become permanent stories or block pagination', () => {
  const album = post('album', 1000);
  const pending = { ...album, uploadStatus: 'uploading' as const };
  const failed = { ...album, uploadStatus: 'failed' as const };
  expect(storyPosts([pending, failed, { ...album, createdAt: '' }, album], now)).toEqual({
    recent: [album], nextExpiry: now + day - 1000, reachedEnd: false,
  });
});

test('a shorter duration must not hide an older carousel or stop pagination', () => {
  const expired = { ...post('short', day / 4), storiesUntil: now };
  const older = { ...post('long', 2 * day), storiesUntil: now + day };
  expect(storyPosts([expired, older], now)).toEqual({
    recent: [older], nextExpiry: now + day, reachedEnd: false,
  });
});
