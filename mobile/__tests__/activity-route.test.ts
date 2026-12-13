import { describe, expect, test } from 'bun:test';

import { activityLabelKey, activityRoute } from '@/data/activity-route';

describe('activity entries (#547)', () => {
  test('each kind opens where it happened', () => {
    expect(activityRoute({ kind: 'story_mention', story_id: 's1' })).toBe('/story/s1');
    expect(activityRoute({ kind: 'story_comment_reply', story_id: 's1' })).toBe('/story/s1?comments=1');
    expect(activityRoute({ kind: 'channel_comment_mention', channel_id: 'c1', post_id: 'p1' })).toBe(
      '/channel/c1?post=p1&comments=1',
    );
    expect(activityRoute({ kind: 'channel_post', channel_id: 'c1', post_id: 'p1' })).toBe('/channel/c1?post=p1');
    expect(activityRoute({ kind: 'channel_live', channel_id: 'c1', live_id: 'l1' })).toBe('/live/l1');
    expect(activityRoute({ kind: 'group_mention', chat_id: 'g1', message_id: 42 })).toBe('/chat/g1?message=42');
  });

  test('an entry missing its target, or of an unknown kind, opens nothing', () => {
    expect(activityRoute({ kind: 'channel_post', channel_id: 'c1' })).toBeNull();
    expect(activityRoute({ kind: 'story_mention' })).toBeNull();
    expect(activityRoute({ kind: 'something_new', story_id: 's1' })).toBeNull();
    expect(activityLabelKey('something_new')).toBe('activity.generic');
  });
});
