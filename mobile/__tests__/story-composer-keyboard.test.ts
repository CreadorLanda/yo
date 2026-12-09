import { expect, test } from 'bun:test';

test('the composer share bar rides above the keyboard', async () => {
  const source = await Bun.file('components/camera/story-composer.tsx').text();
  const dock = source.indexOf('<KeyboardStickyView');
  const bar = source.indexOf('styles.shareBar,');
  const close = source.indexOf('</KeyboardStickyView>');
  expect(dock).toBeGreaterThan(-1);
  expect(bar).toBeGreaterThan(dock);
  expect(close).toBeGreaterThan(bar);
});
