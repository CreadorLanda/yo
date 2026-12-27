import { expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { overRoute, storyRoute } from '../components/motion/zoom-route';

/** How the system brings the story page in, by phone and by where it was opened from. */
test('Android sees the page behind, and the story does all of the moving', () => {
  for (const zoom of [undefined, '3']) {
    expect(storyRoute('android', zoom)).toMatchObject({
      presentation: 'transparentModal',
      animation: 'none',
      contentStyle: { backgroundColor: 'transparent' },
    });
  }
});

test('an iPhone keeps it a page like any other, or the dialogs would have nowhere to come up', () => {
  expect(storyRoute('ios', '3')).toMatchObject({ animation: 'none' });
  expect(storyRoute('ios', '3')).not.toHaveProperty('presentation');
  // Its own sideways drag is what turns to the person before.
  expect(storyRoute('ios', '3').gestureEnabled).toBe(false);
});

test('with nothing to grow from there, or in a browser, it slides up as before', () => {
  expect(storyRoute('ios', undefined).animation).toBe('slide_from_bottom');
  expect(storyRoute('web', undefined).animation).toBe('slide_from_bottom');
});

test('no page is presented on an iPhone: what the app asks would come up under it, and nobody would see it', () => {
  for (const whole of [false, true]) expect(overRoute('ios', whole)).not.toHaveProperty('presentation');
  expect(overRoute('ios', true).gestureEnabled).toBe(false);
  expect(overRoute('android')).toMatchObject({ presentation: 'modal' });
  expect(overRoute('android', true)).toMatchObject({ presentation: 'fullScreenModal' });
  // Every page of the app is said there, and none of them goes round this.
  expect(readFileSync(join(import.meta.dir, '../app/_layout.tsx'), 'utf8')).not.toContain('presentation:');
});
