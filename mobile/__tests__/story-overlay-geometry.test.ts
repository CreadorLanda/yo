import { expect, test } from 'bun:test';
import { buildStickersCaption, parseStoryCaption, withTextTransform } from '@/data/story-composition';
import { fitStoryOverlay } from '@/data/story-overlay-geometry';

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
