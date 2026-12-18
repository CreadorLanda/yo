import { describe, expect, test } from 'bun:test';

import { parseStoryCaption, readForwarded, withForwarded } from '@/data/story-composition';

describe('forwarded sign on a story (#602)', () => {
  test('is a field of its own, apart from the caption', () => {
    const c = withForwarded('olá');
    expect(readForwarded(c)).toBe(true);
    expect(parseStoryCaption('image', c).displayCaption).toBe('olá');
    expect(parseStoryCaption('image', c).forwarded).toBe(true);
  });

  test('stays when the caption is deleted', () => {
    const c = withForwarded('');
    expect(parseStoryCaption('image', c).displayCaption).toBe('');
    expect(parseStoryCaption('image', c).forwarded).toBe(true);
  });

  test('is added to a caption that is already structured, keeping it', () => {
    const c = withForwarded(JSON.stringify({ v: 1, text: 'x', color: '#FF0000' }));
    expect(JSON.parse(c)).toMatchObject({ text: 'x', color: '#FF0000', forwarded: true });
  });

  test('a story that is not forwarded reads as not forwarded', () => {
    expect(readForwarded('olá')).toBe(false);
    expect(readForwarded('{not json')).toBe(false);
    expect(parseStoryCaption('image', 'olá').forwarded).toBeUndefined();
  });
});
