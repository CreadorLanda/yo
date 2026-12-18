import { describe, expect, test } from 'bun:test';

import {
  countComments,
  insertComment,
  nestComments,
  removeComment,
  settleComment,
  updateCommentText,
} from '../data/channel-comments';
import type { ChannelComment } from '../data/mock';

const c = (id: string, parentId?: string): ChannelComment => ({
  id,
  ...(parentId ? { parentId } : {}),
  text: id,
  timestamp: 'now',
  anonymous: false,
});

describe('channel comment threads (#553)', () => {
  test('nests flat API replies under their parent and counts them', () => {
    const tree = nestComments([c('a'), c('b'), c('a1', 'a'), c('orphan', 'gone')]);
    expect(tree.map((x) => x.id)).toEqual(['a', 'b', 'orphan']);
    expect(tree[0].replies!.map((x) => x.id)).toEqual(['a1']);
    expect(countComments(tree)).toBe(4);
  });

  test('a realtime comment lands once, replies under the parent', () => {
    let tree = nestComments([c('a')]);
    tree = insertComment(tree, c('a1', 'a'));
    tree = insertComment(tree, c('a1', 'a'));
    tree = insertComment(tree, c('b'));
    expect(tree.map((x) => x.id)).toEqual(['a', 'b']);
    expect(tree[0].replies!.map((x) => x.id)).toEqual(['a1']);
  });

  test('the saved copy replaces the placeholder, or drops it if the echo came first', () => {
    const withPlaceholder = insertComment(nestComments([c('a')]), c('tmp', 'a'));
    const settled = settleComment(withPlaceholder, 'tmp', c('real', 'a'));
    expect(settled[0].replies!.map((x) => x.id)).toEqual(['real']);

    const echoed = insertComment(withPlaceholder, c('real', 'a'));
    const afterEcho = settleComment(echoed, 'tmp', c('real', 'a'));
    expect(afterEcho[0].replies!.map((x) => x.id)).toEqual(['real']);
    expect(countComments(afterEcho)).toBe(2);
  });

  test('a refused comment is removed', () => {
    const tree = insertComment(insertComment([c('a')], c('tmp')), c('tmp2', 'a'));
    expect(countComments(removeComment(removeComment(tree, 'tmp'), 'tmp2'))).toBe(1);
  });

  test('an edit changes the comment or reply wherever it sits (#555)', () => {
    const tree = nestComments([c('a'), c('a1', 'a'), c('b')]);
    const at = '2026-12-12T00:00:00Z';
    const reply = updateCommentText(tree, 'a1', 'fixed', at);
    expect(reply[0].replies![0]).toMatchObject({ text: 'fixed', editedAt: at });
    expect(reply[0].text).toBe('a');
    const top = updateCommentText(tree, 'b', 'also', at);
    expect(top[1]).toMatchObject({ text: 'also', editedAt: at });
  });
});
