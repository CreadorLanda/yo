import { describe, expect, test } from 'bun:test';

import { fromLocal, fromServer, mentionsInPage, mergeActivity } from '@/data/activity-entries';
import type { MessageDTO } from '@/data/api/messages';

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

describe('lives, games, calls and the account', () => {
  const at = '2026-12-24T10:00:00Z';
  const ana = { id: 'u1', name: 'Ana', username: 'ana', avatar_url: 'a.jpg' };

  test('a live in a group says which group, and leads to the live', () => {
    const e = fromServer(
      { id: 1, kind: 'live_started', created_at: at, read: false, actor: ana, live_id: 'l1', chat_id: 'g1', chat_title: 'Turma', preview: 'Quiz' },
      'Anonymous',
    );
    expect([e.name, e.where, e.preview, e.target.live_id]).toEqual(['Ana', 'Turma', 'Quiz', 'l1']);
  });

  test('what nobody in particular did has no name, not "Anonymous"', () => {
    const login = fromServer({ id: 2, kind: 'new_login', created_at: at, read: false, actor: null, preview: 'iPhone 15' }, 'Anonymous');
    expect([login.name, login.preview]).toEqual(['', 'iPhone 15']);
    const wanted = fromServer({ id: 3, kind: 'game_wanted_anyone', created_at: at, read: false, actor: null, detail: 'chess', preview: '' }, 'Anonymous');
    expect([wanted.name, wanted.target.detail]).toEqual(['', 'chess']);
  });
});

describe('mentions found on the device', () => {
  const now = Date.parse('2026-12-24T12:00:00Z');
  const msg = (id: number, body: string, over: Partial<MessageDTO> = {}) => ({
    dto: { id, chat_id: 'g', sender_id: 'u1', sender_name: 'Ana', content: 'soc1.x', message_type: 'text', created_at: '2026-12-24T10:00:00Z', ...over } as MessageDTO,
    body,
  });
  const find = (...page: ReturnType<typeof msg>[]) =>
    mentionsInPage({ id: 'g', title: 'Turma' }, page, { id: 'me', username: 'rui' }, now).map((r) => r.messageId);

  test('mine and everyone\'s, never somebody else\'s or my own', () => {
    expect(find(msg(1, 'olá @rui'), msg(2, '@todos venham'), msg(3, '@maria olá'), msg(4, 'eu sou o @rui', { sender_id: 'me' }))).toEqual([1, 2]);
  });

  test('nothing outlives the message: deleted, disappearing and old ones stay out', () => {
    expect(find(
      msg(1, '@rui', { deleted_at: '2026-12-24T11:00:00Z' }),
      msg(2, '@rui', { expires_at: '2026-12-25T10:00:00Z' }),
      msg(3, '@rui', { created_at: '2026-06-01T10:00:00Z' }),
      msg(4, '@rui', { message_type: 'image' }),
    )).toEqual([]);
  });

  test('without the sender\'s name, the group stands for them', () => {
    const e = fromLocal({ chatId: 'g', messageId: 9, senderName: '', chatTitle: 'Turma', snippet: '@rui', createdAt: '2026-12-24T10:00:00Z', read: false });
    expect([e.name, e.where]).toEqual(['Turma', '']);
  });
});
