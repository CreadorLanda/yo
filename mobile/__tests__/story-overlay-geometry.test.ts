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
  const radians = fitted.transform.rotation * Math.PI / 180;
  const halfWidth = (Math.abs(Math.cos(radians)) * 100 + Math.abs(Math.sin(radians)) * 50) * fitted.transform.scale / 2;
  const halfHeight = (Math.abs(Math.sin(radians)) * 100 + Math.abs(Math.cos(radians)) * 50) * fitted.transform.scale / 2;
  expect(fitted.centerX - halfWidth).toBeGreaterThanOrEqual(0);
  expect(fitted.centerX + halfWidth).toBeLessThanOrEqual(200);
  expect(fitted.centerY - halfHeight).toBeGreaterThanOrEqual(0);
  expect(fitted.centerY + halfHeight).toBeLessThanOrEqual(80);
});

test('very small canvas lowers the minimum only enough to keep the overlay in frame', () => {
  const fitted = fitStoryOverlay(0, 0, 1000, 600, { scale: 0.1, rotation: 40 }, {
    left: 10, top: 20, right: 210, bottom: 120,
  });
  expect(fitted.transform.scale).toBeGreaterThan(0.05);
  expect(fitted.transform.scale).toBeLessThan(0.5);
  const radians = fitted.transform.rotation * Math.PI / 180;
  const halfWidth = (Math.abs(Math.cos(radians)) * 1000 + Math.abs(Math.sin(radians)) * 600) * fitted.transform.scale / 2;
  const halfHeight = (Math.abs(Math.sin(radians)) * 1000 + Math.abs(Math.cos(radians)) * 600) * fitted.transform.scale / 2;
  expect(fitted.centerX - halfWidth).toBeGreaterThanOrEqual(10 - 1e-9);
  expect(fitted.centerX + halfWidth).toBeLessThanOrEqual(210 + 1e-9);
  expect(fitted.centerY - halfHeight).toBeGreaterThanOrEqual(20 - 1e-9);
  expect(fitted.centerY + halfHeight).toBeLessThanOrEqual(120 + 1e-9);

  const stickerCaption = buildStickersCaption('', [
    { type: 'mention', username: 'ana', position: { x: 0.5, y: 0.4 }, scale: fitted.transform.scale, rotation: 40 },
  ]);
  const parsedSticker = parseStoryCaption('text', stickerCaption).stickers[0];
  expect(parsedSticker.scale).toBeCloseTo(fitted.transform.scale);
  expect(parsedSticker.rotation).toBe(40);

  const textCaption = withTextTransform('Long caption', fitted.transform, { x: 0.5, y: 0.4 });
  const parsedText = parseStoryCaption('text', textCaption);
  expect(parsedText.textScale).toBeCloseTo(fitted.transform.scale);
  expect(parsedText.textRotation).toBe(40);
});
