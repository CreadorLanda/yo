import { describe, expect, test } from 'bun:test';

import { activityLabelKey, activityRoute } from '@/data/activity-route';
import { mentionWhereKey, reshareMediaId, reshareRoute } from '@/data/story-reshare-policy';
import { storyRequest } from '@/data/story-request';

const MEDIA = '0b8a4c1e-9d2f-4a7b-8c3e-1f2a3b4c5d6e';

describe('resharing a mention (#655)', () => {
  test('only a story you may reshare gives its file', () => {
    const story = { kind: 'image' as const, coverUri: `https://api.example/api/media/${MEDIA}/file`, canReshare: true };
    expect(reshareMediaId(story)).toBe(MEDIA);
    expect(reshareMediaId({ ...story, canReshare: false })).toBeNull();
    expect(reshareMediaId({ ...story, kind: 'text' })).toBeNull();
    expect(reshareMediaId({ ...story, coverUri: 'file:///local.jpg' })).toBeNull();
  });

  test('the editor opens on the same picture, with the caption and whose it is', () => {
    const route = reshareRoute(
      { id: 's1', kind: 'video', caption: ' look @me ', user: 'Ana', username: '@ana' },
      'file:///cache/m.mp4',
    );
    const params = new URLSearchParams(route.split('?')[1]);
    expect(route.startsWith('/camera?')).toBe(true);
    expect(params.get('forwardMedia')).toBe('file:///cache/m.mp4');
    expect(params.get('forwardKind')).toBe('video');
    expect(params.get('forwardText')).toBe('look @me');
    expect(params.get('reshareId')).toBe('s1');
    expect(params.get('reshareName')).toBe('Ana');
    // Not a forward: no forwarded sign on a reshare.
    expect(params.get('forwarded')).toBeNull();
  });

  test('the sheet says where the story names you', () => {
    expect(mentionWhereKey('sticker')).toBe('stories.mention_where_sticker');
    expect(mentionWhereKey('comment')).toBe('stories.mention_where_comment');
    expect(mentionWhereKey('caption')).toBe('stories.mention_where_caption');
    expect(mentionWhereKey(undefined)).toBe('stories.mention_where_caption');
  });

  test('a reshare is never sent as anonymous or as a moment', () => {
    const body = storyRequest(
      {
        kind: 'image',
        caption: '',
        visibility: 'close',
        isAnonymous: true,
        momentVisibility: 'public',
        ttlHours: 24,
        resharedFromStoryId: 's1',
      },
      '/api/media/x/file',
    );
    expect(body.reshared_from_story_id).toBe('s1');
    expect(body.visibility).toBe('close');
    expect(body.is_anonymous).toBeUndefined();
    expect(body.moment_visibility).toBeUndefined();
  });

  test('the author choice goes only when made', () => {
    expect(storyRequest({ kind: 'image', caption: '' }, 'm').allow_mention_reshare).toBeUndefined();
    expect(storyRequest({ kind: 'image', caption: '', allowMentionReshare: false }, 'm').allow_mention_reshare).toBe(
      false,
    );
  });

  test('the original author is told, and the entry opens the reshare', () => {
    expect(activityRoute({ kind: 'story_reshared', story_id: 'r1' })).toBe('/story/r1');
    expect(activityRoute({ kind: 'story_reshared' })).toBeNull();
    expect(activityLabelKey('story_reshared')).toBe('activity.story_reshared');
  });
});
