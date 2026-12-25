import { clampStoryTransform, type StoryTransform } from '@/data/story-composition';

export type StoryCanvasBounds = { left: number; top: number; right: number; bottom: number };
export type FittedStoryOverlay = { centerX: number; centerY: number; transform: StoryTransform };

/** The words of a story: smaller than this they cannot be read, nor held. */
const MIN_TEXT_SCALE = 0.5;
const MAX_TEXT_SCALE = 2.5;

/**
 * Where the words may be: their middle anywhere inside the bounds, at any
 * size a person can read. Unlike a sticker they may run past the edges, or a
 * line as wide as the screen could be neither moved nor made larger.
 */
export function placeStoryText(centerX: number, centerY: number, scale: number, bounds: StoryCanvasBounds) {
  'worklet';
  return {
    centerX: Math.min(bounds.right, Math.max(bounds.left, centerX)),
    centerY: Math.min(bounds.bottom, Math.max(bounds.top, centerY)),
    scale: Math.min(MAX_TEXT_SCALE, Math.max(MIN_TEXT_SCALE, scale)),
  };
}

/** Fits the rotated visual rectangle into the canvas, preserving a usable minimum size. */
export function fitStoryOverlay(
  centerX: number,
  centerY: number,
  width: number,
  height: number,
  desired: StoryTransform,
  bounds: StoryCanvasBounds,
  minimumScale = 0.5,
): FittedStoryOverlay {
  'worklet';
  const transform = clampStoryTransform(desired);
  const radians = transform.rotation * Math.PI / 180;
  const cos = Math.abs(Math.cos(radians));
  const sin = Math.abs(Math.sin(radians));
  const rotatedWidthAtOne = cos * width + sin * height;
  const rotatedHeightAtOne = sin * width + cos * height;
  const availableWidth = Math.max(0, bounds.right - bounds.left);
  const availableHeight = Math.max(0, bounds.bottom - bounds.top);
  const fitScale = Math.min(
    availableWidth / Math.max(1, rotatedWidthAtOne),
    availableHeight / Math.max(1, rotatedHeightAtOne),
  );
  // Prefer a useful minimum. On unusually small canvases, allow the minimum
  // to drop only as far as needed to keep the full visual box in frame.
  const effectiveMinimum = Math.min(minimumScale, fitScale);
  const scale = Math.max(Number.MIN_VALUE, effectiveMinimum, Math.min(transform.scale, fitScale));
  const halfWidth = (rotatedWidthAtOne * scale) / 2;
  const halfHeight = (rotatedHeightAtOne * scale) / 2;
  const minX = bounds.left + halfWidth;
  const maxX = bounds.right - halfWidth;
  const minY = bounds.top + halfHeight;
  const maxY = bounds.bottom - halfHeight;
  return {
    centerX: minX > maxX ? (bounds.left + bounds.right) / 2 : Math.min(maxX, Math.max(minX, centerX)),
    centerY: minY > maxY ? (bounds.top + bounds.bottom) / 2 : Math.min(maxY, Math.max(minY, centerY)),
    transform: { scale, rotation: transform.rotation },
  };
}
