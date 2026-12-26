import { describe, expect, mock, test } from 'bun:test';

import type { CommentDTO } from '@/data/api/stories';

mock.module('@/i18n', () => ({ t: (k: string) => k }));
const { commentTree } = await import('@/data/comment-tree');

const comment = (id: number, over: Partial<CommentDTO> = {}): CommentDTO => ({
  id,
  body: `c${id}`,
  author_id: 'u',
  author_name: 'Ana',
  author_username: 'ana',
  author_avatar: '',
  is_anonymous: false,
  is_mine: false,
  created_at: new Date().toISOString(),
  ...over,
});

/** One flat list from the server, a tree on screen: the same for stories and posts. */
describe('comments as a tree', () => {
  test('replies go under what they answer, in order', () => {
    const tree = commentTree([comment(1), comment(2), comment(3, { parent_id: 1 }), comment(4, { parent_id: 1 })]);
    expect(tree.map((c) => [c.id, (c.replies ?? []).map((r) => r.id)])).toEqual([['1', ['3', '4']], ['2', []]]);
  });

  test('a reply to one that is not there stands on its own', () => {
    expect(commentTree([comment(3, { parent_id: 1 })]).map((c) => c.id)).toEqual(['3']);
  });

  test('someone anonymous has no name, whatever came with it', () => {
    expect(commentTree([comment(1, { is_anonymous: true, author_name: 'Ana' })])[0].author).toBe('stories.anonymous_author');
    expect(commentTree([comment(1, { author_name: '' })])[0].author).toBe('ana');
  });
});
