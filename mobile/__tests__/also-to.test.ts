import { expect, test } from 'bun:test';

import type { SocialDTO, ToolkitDTO } from '@/data/api/integrations';
import { cannotShare, chosenApps, REASONS, shareApps, shareReason, socialToConnect, type ShareFacts } from '@/data/also-to';
import en from '@/i18n/locales/en';
import pt from '@/i18n/locales/pt';

/** Publishing at Instagram and Facebook what is published here (#337). */

const social = (over: Partial<SocialDTO> = {}): SocialDTO => ({
  needs_page: false, auto_stories: false, auto_posts: false, auto_channels: false, inbox: true, inbox_refused: false, can_share: true, ...over,
});
const app = (slug: string, over: Partial<SocialDTO> | null = {}, status: 'active' | 'expired' = 'active'): ToolkitDTO => ({
  slug, name: slug, available: true, group: 'social', connection: over ? { status, account: `@${slug}`, bots: [] } : undefined, social: over ? social(over) : undefined,
});
const story = (over: Partial<ShareFacts> = {}): ShareFacts => ({ kind: 'story', photos: 1, videos: 0, ...over });

test('only an app that is ready can be chosen', () => {
  const slugs = (...list: ToolkitDTO[]) => shareApps(list).map((a) => a.slug);
  expect(slugs(app('instagram'), app('facebook'))).toEqual(['instagram', 'facebook']);
  expect(slugs(app('instagram', null))).toEqual([]);
  expect(slugs(app('instagram', {}, 'expired'))).toEqual([]);
  expect(slugs(app('facebook', { needs_page: true }))).toEqual([]);
  // A server that cannot publish says so.
  expect(slugs(app('instagram', { can_share: false }))).toEqual([]);
  // One of an older server, and one that is not social.
  expect(slugs({ slug: 'gmail', name: 'Gmail', available: true, connection: { status: 'active', account: 'me', bots: [] } })).toEqual([]);
  expect(shareApps(null)).toEqual([]);
  // The page is who it goes out as.
  expect(shareApps([app('facebook', { page: { id: '1', name: 'Loja da Ana' } })])[0].account).toBe('Loja da Ana');
});

test('connecting one is offered only when none is connected and one could be', () => {
  expect(socialToConnect([app('instagram', null), app('facebook', null)])).toBe(true);
  expect(socialToConnect([app('instagram'), app('facebook', null)])).toBe(false);
  // Connected once and expired: its own screen says so, this would not help.
  expect(socialToConnect([app('instagram', {}, 'expired')])).toBe(false);
  expect(socialToConnect([{ ...app('instagram', null), available: false }])).toBe(false);
  expect(socialToConnect(null)).toBe(false);
});

test('what cannot go is said before anyone asks', () => {
  expect(cannotShare('instagram', story({ photos: 0, videos: 1 }))).toBeNull();
  expect(cannotShare('facebook', story({ photos: 0, videos: 1 }))).toBe('video_story');
  // Words on a colour are taken as a picture.
  expect(cannotShare('facebook', story({ photos: 0 }))).toBeNull();
  const post = (photos: number, videos: number, caption?: string): ShareFacts => ({ kind: 'post', photos, videos, caption });
  expect(cannotShare('instagram', post(0, 0, 'olá'))).toBe('needs_photo');
  expect(cannotShare('facebook', post(0, 0, 'olá'))).toBeNull();
  expect(cannotShare('facebook', post(2, 1))).toBe('mixed');
  expect(cannotShare('facebook', post(0, 2))).toBe('mixed');
  expect(cannotShare('instagram', post(2, 1))).toBeNull();
  expect(cannotShare('facebook', { kind: 'reel', photos: 0, videos: 1 })).toBeNull();
});

test('it goes where it was tapped, or by itself where that was asked for', () => {
  const apps = shareApps([app('instagram', { auto_stories: true }), app('facebook', { auto_posts: true })]);
  expect(chosenApps(apps, 'stories', story(), {}, false)).toEqual(['instagram']);
  expect(chosenApps(apps, 'posts', { kind: 'post', photos: 1, videos: 0 }, {}, false)).toEqual(['facebook']);
  expect(chosenApps(apps, 'channels', { kind: 'post', photos: 1, videos: 0 }, {}, false)).toEqual([]);
  expect(chosenApps(apps, 'stories', story(), { instagram: false, facebook: true }, false)).toEqual(['facebook']);
  // For a few people here: only when it is asked for each time.
  expect(chosenApps(apps, 'stories', story(), {}, true)).toEqual([]);
  expect(chosenApps(apps, 'stories', story(), { instagram: true }, true)).toEqual(['instagram']);
  // A tap from before the story became a video does not send it.
  expect(chosenApps(apps, 'stories', story({ photos: 0, videos: 1 }), { facebook: true }, false)).toEqual(['instagram']);
});

test('every reason has words, in both languages, and so does one from a newer server', () => {
  for (const words of [pt, en]) {
    for (const r of REASONS) expect((words.connections as Record<string, string>)[`reason_${r}`]).toBeTruthy();
  }
  expect(shareReason('teleported')).toBe('refused');
  expect(shareReason('mixed')).toBe('mixed');
  expect(shareReason(undefined)).toBe('refused');
});
