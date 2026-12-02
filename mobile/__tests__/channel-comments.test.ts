import { expect, test } from 'bun:test';

import { nestChannelComments } from '@/data/channel-comments';
import type { ChannelComment } from '@/data/mock';

const comment = (id: string, parentId?: string): ChannelComment => ({
  id,
  parentId,
  text: id,
  timestamp: 'now',
  anonymous: false,
});

test('flat API comments restore one-level replies after reload', () => {
  const tree = nestChannelComments([comment('reply', 'root'), comment('root'), comment('other')]);
  expect(tree.map((item) => item.id)).toEqual(['root', 'other']);
  expect(tree[0].replies?.map((item) => item.id)).toEqual(['reply']);
});

test('orphaned and over-deep comments remain visible as roots', () => {
  const tree = nestChannelComments([comment('orphan', 'missing'), comment('root'), comment('deep', 'orphan')]);
  expect(tree.map((item) => item.id)).toEqual(['orphan', 'root', 'deep']);
});
