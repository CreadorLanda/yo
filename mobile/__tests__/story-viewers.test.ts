import { expect, test } from 'bun:test';

import type { StoryViewer } from '@/data/api/stories';
import { busiestReactions, shownReaction } from '@/data/story-reactions';
import { emojisLeft, viewersToShow } from '@/data/story-viewers';

const v = (user_id: string, emojis?: string[]): StoryViewer => ({ user_id, username: user_id, viewed_at: '', ...(emojis ? { emojis } : {}) });
const list = [v('a'), v('b', ['🔥']), v('c'), v('d', ['❤️', '🔥']), { ...v('e'), emoji: '😂' }];

test('whoever reacted comes first, in the order they came', () => {
  expect(viewersToShow(list, null).map((x) => x.user_id)).toEqual(['b', 'd', 'e', 'a', 'c']);
});

test('one emoji leaves the people who used it', () => {
  expect(viewersToShow(list, '🔥').map((x) => x.user_id)).toEqual(['b', 'd']);
  expect(emojisLeft(list)[0]).toEqual({ emoji: '🔥', count: 2 });
});

test('the button shows the emoji I used last, not a heart', () => {
  expect(shownReaction(['❤️', '🔥'])).toBe('🔥');
  expect(shownReaction([])).toBeUndefined();
  expect(shownReaction(undefined)).toBeUndefined();
});

test('my own story shows the emoji it got the most', () => {
  expect(busiestReactions([{ emoji: '❤️', count: 1 }, { emoji: '🔥', count: 5 }, { emoji: '😂', count: 2 }], 2)).toEqual(['🔥', '😂']);
});
