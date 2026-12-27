import { expect, test } from 'bun:test';

test('the composer share bar rides above the keyboard', async () => {
  const source = await Bun.file('components/camera/story-composer.tsx').text();
  const dock = source.indexOf('<KeyboardStickyView');
  const bar = source.indexOf('styles.shareBar}');
  const close = source.indexOf('</KeyboardStickyView>');
  expect(dock).toBeGreaterThan(-1);
  expect(bar).toBeGreaterThan(dock);
  expect(close).toBeGreaterThan(bar);
});

test('the text choices ride on the keyboard with the share bar', async () => {
  const source = await Bun.file('components/camera/story-composer.tsx').text();
  const dock = source.indexOf('<KeyboardStickyView');
  const choices = source.indexOf('<StoryTextChoices');
  const close = source.indexOf('</KeyboardStickyView>');
  expect(choices).toBeGreaterThan(dock);
  expect(close).toBeGreaterThan(choices);
});

test('long words are capped in height instead of running under the bars', async () => {
  const source = await Bun.file('components/camera/story-composer.tsx').text();
  expect(source).toContain('maxHeight={textMaxHeight}');
  expect(await Bun.file('components/camera/story-words.tsx').text()).toContain('style, { maxHeight }]');
});

test('a sticker is drawn around its position, as the viewer draws it', async () => {
  const source = await Bun.file('components/camera/story-composer.tsx').text();
  expect(source).toContain('styles.draggableOverlay, { marginTop: -height / 2 }, animatedPosition');
});
