import { describe, expect, test } from 'bun:test';

import { fromLocal, fromServer, mergeActivity } from '@/data/activity-entries';

describe('activity list (#547)', () => {
  test('a person, an anonymous comment and a channel each read right', () => {
    const reply = fromServer(
      {
        id: 3, kind: 'channel_comment_reply', created_at: '2026-12-12T10:00:00Z', read: false,
        actor: { id: 'u1', name: 'Bia', username: 'bia', avatar_url: 'a.jpg' },
        channel_id: 'c1', channel_title: 'News', post_id: 'p1', preview: 'yes!',
      },
      'Anonymous',
    );
    expect([reply.name, reply.avatarUri, reply.where, reply.key]).toEqual(['Bia', 'a.jpg', 'News', 's3']);

    const anon = fromServer(
      { id: 4, kind: 'story_comment_mention', created_at: '2026-12-12T10:00:00Z', read: true, actor: null, story_id: 's', preview: '' },
      'Anonymous',
    );
    expect(anon.name).toBe('Anonymous');

    const post = fromServer(
      {
        id: 5, kind: 'channel_post', created_at: '2026-12-12T10:00:00Z', read: false, actor: null,
        channel_id: 'c1', channel_title: 'News', channel_avatar: 'n.jpg', post_id: 'p2', preview: 'hello',
      },
      'Anonymous',
    );
    expect([post.name, post.avatarUri, post.where]).toEqual(['News', 'n.jpg', '']);
  });

  test('group mentions from the device merge in by time', () => {
    const server = [
      fromServer({ id: 1, kind: 'story_mention', created_at: '2026-12-12T09:00:00Z', read: false, actor: null, story_id: 's', preview: '' }, 'A'),
    ];
    const local = [
      fromLocal({ chatId: 'g', messageId: 9, senderName: 'Ana', chatTitle: 'Team', snippet: '@me look', createdAt: '2026-12-12T09:30:00Z', read: false }),
    ];
    const merged = mergeActivity(server, local);
    expect(merged.map((e) => e.key)).toEqual(['lg:9', 's1']);
    expect(merged[0].target).toEqual({ kind: 'group_mention', chat_id: 'g', message_id: 9 });
  });
});
