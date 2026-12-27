import { expect, mock, test } from 'bun:test';

mock.module('react-native', () => ({ Platform: { select: (o: Record<string, unknown>) => o.default, OS: 'android' } }));
const { contrast } = await import('../data/color-math');
const { inkOn } = await import('../data/ink-on');

/** Where a story, a post or a live is set up, and what opens over a story to read. None of it has a picture under it. */
const PANELS = [
  'app/live/setup.tsx',
  'components/camera/audience-picker.tsx',
  'components/camera/story-share-step.tsx',
  'components/camera/duration-picker.tsx',
  'components/live/live-setup-form.tsx',
  'components/story/anon-inbox.tsx',
  'components/story/answers-sheet.tsx',
  'components/story/close-badge-sheet.tsx',
  'components/story/close-friends-sheet.tsx',
  'components/story/comments-sheet.tsx',
  'components/story/mention-sheet.tsx',
  'components/story/viewers-sheet.tsx',
];

const ring = async () => {
  const source = await Bun.file('components/story/close-friends-sheet.tsx').text();
  return /CLOSE_RING_COLORS = \[([^\]]+)\]/.exec(source)![1].match(/#[0-9A-F]{6}/g)!;
};

test('the panels take their colours from the theme', async () => {
  const chosen = await ring();
  for (const file of PANELS) {
    const source = await Bun.file(file).text();
    // The shade behind a sheet is the one fixed colour: it lies on the story.
    const fixed = (source.match(/CameraColors\.\w+|'#[0-9A-Fa-f]{3,8}'|rgba\([^)]*\)/g) ?? []).filter(
      (c) => !/^rgba\(0,0,0,/.test(c) && !chosen.includes(c.slice(1, -1)),
    );
    expect({ file, fixed }).toEqual({ file, fixed: [] });
  }
});

test('words and icons read on every colour a close-friends ring can have', async () => {
  const colors = await ring();
  expect(colors.length).toBeGreaterThan(8);
  for (const color of colors) {
    expect(contrast(inkOn(color), color)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(inkOn(color, 3), color)).toBeGreaterThanOrEqual(3);
  }
});
