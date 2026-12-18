import { describe, expect, test } from 'bun:test';

import {
  FORWARD_MAX_TARGETS,
  forwardedStoryCaption,
  toggleForwardTarget,
} from '@/data/forward-targets';

describe('forward to several chats (#602)', () => {
  test('selects and unselects', () => {
    const a = toggleForwardTarget([], 'a');
    expect(a).toEqual({ selected: ['a'], full: false });
    expect(toggleForwardTarget(a.selected, 'a')).toEqual({ selected: [], full: false });
  });

  test('refuses a sixth chat and says so, but still lets one be removed', () => {
    let sel: string[] = [];
    for (const id of ['1', '2', '3', '4', '5']) sel = toggleForwardTarget(sel, id).selected;
    expect(sel).toHaveLength(FORWARD_MAX_TARGETS);
    const over = toggleForwardTarget(sel, '6');
    expect(over.full).toBe(true);
    expect(over.selected).toEqual(sel);
    expect(toggleForwardTarget(sel, '3').selected).toEqual(['1', '2', '4', '5']);
  });
});

describe('story forwarded sign (#602)', () => {
  test('leads the caption, then what was there', () => {
    expect(forwardedStoryCaption('Forwarded', 'hello')).toBe('↪ Forwarded\nhello');
  });

  test('stands alone when there is no text', () => {
    expect(forwardedStoryCaption('Forwarded')).toBe('↪ Forwarded');
    expect(forwardedStoryCaption('Forwarded', '   ')).toBe('↪ Forwarded');
  });
});
