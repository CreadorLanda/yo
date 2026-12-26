import { expect, test } from 'bun:test';
import { buildStickersCaption, parseStoryCaption, withTextTransform } from '@/data/story-composition';
import { fitStoryOverlay, placeStoryText } from '@/data/story-overlay-geometry';

test('rotated overlay fits its visual bounds and recenters when oversized', () => {
  const fitted = fitStoryOverlay(5, 155, 100, 50, { scale: 2, rotation: 90 }, {
    left: 0, top: 0, right: 200, bottom: 80,
  });
  expect(fitted.transform.scale).toBeCloseTo(0.8);
  expect(fitted.centerX).toBeCloseTo(20);
  expect(fitted.centerY).toBeCloseTo(40);
  assertInBounds(fitted.centerX, fitted.centerY, 100, 50, fitted.transform.scale, fitted.transform.rotation,
    { left: 0, top: 0, right: 200, bottom: 80 });
});

test('sub-0.05 fitted transforms round-trip with fitted positions and stay in bounds for text and stickers', () => {
  const canvas = { width: 390, height: 844, bounds: { left: 16, top: 50, right: 374, bottom: 744 } };
  const width = 10_000;
  const height = 6_000;
  const fitted = fitStoryOverlay(0, 0, width, height, { scale: 2.5, rotation: 40 }, canvas.bounds);
  expect(fitted.transform.scale).toBeGreaterThan(0);
  expect(fitted.transform.scale).toBeLessThan(0.05);
  const fittedPosition = { x: fitted.centerX / canvas.width, y: fitted.centerY / canvas.height };

  const stickerCaption = buildStickersCaption('', [
    { type: 'mention', username: 'ana', position: fittedPosition, ...fitted.transform },
  ]);
  const sticker = parseStoryCaption('text', stickerCaption).stickers[0];
  expect(sticker.scale).toBeCloseTo(fitted.transform.scale, 12);
  const stickerCenter = { x: sticker.position!.x * canvas.width, y: sticker.position!.y * canvas.height };
  assertInBounds(stickerCenter.x, stickerCenter.y, width, height, sticker.scale!, sticker.rotation!, canvas.bounds);

  const textCaption = withTextTransform('Long caption', fitted.transform, fittedPosition);
  const text = parseStoryCaption('text', textCaption);
  expect(text.textScale).toBeCloseTo(fitted.transform.scale, 12);
  const textPosition = text.textPosition!;
  assertInBounds(textPosition.x * canvas.width, textPosition.y * canvas.height, width, height,
    text.textScale!, text.textRotation!, canvas.bounds);
});

const CANVAS = { left: 16, top: 100, right: 344, bottom: 600 };

test('words as wide as the screen go from one side to the other, and can be made larger', () => {
  // A line of 312 on a screen of 360 used to have 8 points of room, and no size but its own.
  expect(placeStoryText(16, 300, 1, CANVAS)).toEqual({ centerX: 16, centerY: 300, scale: 1 });
  expect(placeStoryText(344, 300, 2.2, CANVAS)).toEqual({ centerX: 344, centerY: 300, scale: 2.2 });
});

test('words stay where a finger can take them again, at a size that can be read', () => {
  expect(placeStoryText(-90, 20, 0.1, CANVAS)).toEqual({ centerX: 16, centerY: 100, scale: 0.5 });
  expect(placeStoryText(900, 900, 9, CANVAS)).toEqual({ centerX: 344, centerY: 600, scale: 2.5 });
});

test('words are published where they were put, near the edges too', () => {
  for (const at of [{ x: 0.04, y: 0.13 }, { x: 0.96, y: 0.78 }, { x: 0.5, y: 0.5 }]) {
    const caption = withTextTransform('Bom dia', { scale: 2, rotation: 90 }, at);
    expect(parseStoryCaption('image', caption).textPosition).toEqual(at);
  }
  // Another app wrote the caption: never off the screen.
  const outside = JSON.stringify({ v: 1, text: 'x', text_position: { x: -4, y: 7 } });
  expect(parseStoryCaption('image', outside).textPosition).toEqual({ x: 0, y: 1 });
});

function assertInBounds(
  centerX: number, centerY: number, width: number, height: number, scale: number, rotation: number,
  bounds: { left: number; top: number; right: number; bottom: number },
) {
  const radians = rotation * Math.PI / 180;
  const halfWidth = (Math.abs(Math.cos(radians)) * width + Math.abs(Math.sin(radians)) * height) * scale / 2;
  const halfHeight = (Math.abs(Math.sin(radians)) * width + Math.abs(Math.cos(radians)) * height) * scale / 2;
  expect(centerX - halfWidth).toBeGreaterThanOrEqual(bounds.left - 1e-8);
  expect(centerX + halfWidth).toBeLessThanOrEqual(bounds.right + 1e-8);
  expect(centerY - halfHeight).toBeGreaterThanOrEqual(bounds.top - 1e-8);
  expect(centerY + halfHeight).toBeLessThanOrEqual(bounds.bottom + 1e-8);
}

test('the viewer draws words, drawing and stickers from the top of the window', async () => {
  const viewer = await Bun.file('app/story/[id].tsx').text();
  // Taking the status bar off a layer that already starts at 0 drew all of
  // them that much higher than they were put.
  expect(viewer).toContain('style={styles.storyBody}');
  expect(viewer).not.toMatch(/top: -\s*\(?(insets|safeArea)/);
});
