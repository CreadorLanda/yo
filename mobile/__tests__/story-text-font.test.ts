import { expect, test } from 'bun:test';

import { parseStoryCaption, withTextStyle } from '@/data/story-composition';
import { STORY_TEXT_FONTS, isStoryTextFont } from '@/data/story-text-font';
import { withDrawing } from '@/data/story-drawing';

test('the default typeface is not written, so plain text stays plain', () => {
  expect(withTextStyle('hello', { font: 'classic' })).toBe('hello');
  expect(withTextStyle('hello', {})).toBe('hello');
});

test('every other typeface survives a write and a read', () => {
  for (const font of STORY_TEXT_FONTS.filter((f) => f !== 'classic')) {
    const caption = withTextStyle('hello', { font });
    expect(parseStoryCaption('image', caption).textFont).toBe(font);
    expect(parseStoryCaption('image', caption).displayCaption).toBe('hello');
  }
});

test('a typeface keeps the colour, the pill and the drawing beside it', () => {
  const styled = withTextStyle('hi', { color: '#F43F5E', bg: 'solid', font: 'serif' });
  const drawn = withDrawing(styled, [{ color: '#FF3B30', width: 0.02, points: [[0.2, 0.2], [0.4, 0.4]] }]);
  const parsed = parseStoryCaption('image', drawn);
  expect(parsed.textFont).toBe('serif');
  expect(parsed.textColor).toBe('#F43F5E');
  expect(parsed.textBg).toBe('solid');
  expect(parsed.drawing).toHaveLength(1);
});

test('an unknown typeface in a caption is ignored, not trusted', () => {
  expect(parseStoryCaption('image', JSON.stringify({ v: 1, text: 'x', font: 'Comic Sans' })).textFont).toBeUndefined();
  expect(isStoryTextFont('serif')).toBe(true);
  expect(isStoryTextFont('Comic Sans')).toBe(false);
  expect(isStoryTextFont(3)).toBe(false);
});

test('an old story with no typeface reads as the default', () => {
  expect(parseStoryCaption('image', 'plain').textFont).toBeUndefined();
});
