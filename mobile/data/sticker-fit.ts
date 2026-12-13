/**
 * Fitting any picture to the sticker format (512x512 WebP, 100 KiB at most).
 *
 * No imports on purpose, like sticker-format: this is the arithmetic and the
 * search, which is what can be wrong, and it runs under the test runner. The
 * decoding and encoding sit in sticker-from-image.ts.
 */
import { MAX_STATIC_BYTES, STICKER_DIMENSION } from './sticker-format';

export type Rect = { x: number; y: number; width: number; height: number };

/**
 * Where a picture goes on the square canvas: the whole picture, scaled to touch
 * the nearest edges and centred, never cropped. The rest of the canvas stays
 * transparent. A picture smaller than the canvas is scaled up to fill it, so a
 * thumbnail does not become a postage stamp.
 */
export function containRect(srcWidth: number, srcHeight: number, size = STICKER_DIMENSION): Rect {
  if (!(srcWidth > 0) || !(srcHeight > 0)) return { x: 0, y: 0, width: size, height: size };
  const scale = Math.min(size / srcWidth, size / srcHeight);
  const width = Math.max(1, Math.round(srcWidth * scale));
  const height = Math.max(1, Math.round(srcHeight * scale));
  return { x: Math.round((size - width) / 2), y: Math.round((size - height) / 2), width, height };
}

/** Longest side a source picture is brought down to before it is decoded. */
export const MAX_SOURCE_SIDE = 1024;

/**
 * How to shrink a big picture before decoding it, or null when it is small
 * enough already. A 12 MP photo is tens of megabytes as pixels; the sticker is
 * 512 px, so twice that is plenty to draw from. Only ever shrinks.
 *
 * One side only: the manipulator keeps the ratio when it is given a single
 * side, so the picture can never come out squashed. Passing both sides would
 * squash a portrait photo on pickers that report the size from before the EXIF
 * rotation, with width and height swapped. The longest side as reported is the
 * one named; after rotation it may be the other one, which only makes the
 * result a little larger, never distorted.
 */
export function shrinkTarget(
  width: number,
  height: number,
  maxSide = MAX_SOURCE_SIDE,
): { width: number } | { height: number } | null {
  if (!(width > 0) || !(height > 0)) return null;
  if (Math.max(width, height) <= maxSide) return null;
  return width >= height ? { width: maxSide } : { height: maxSide };
}

/** Encoder qualities to try, best first. The first that fits wins. */
export const QUALITY_STEPS = [90, 80, 70, 60, 50, 40, 30, 20, 10] as const;

export type FitResult = { bytes: Uint8Array; quality: number } | { bytes: null; quality: null };

/**
 * The best quality whose output is within the limit. `encode` is the real
 * encoder, handed in so this can be tested without one. Null when even the
 * lowest quality is too big: the caller says so instead of sending a file the
 * server will refuse.
 */
export function fitUnderLimit(
  encode: (quality: number) => Uint8Array | null,
  limit = MAX_STATIC_BYTES,
): FitResult {
  for (const quality of QUALITY_STEPS) {
    const bytes = encode(quality);
    if (bytes && bytes.length > 0 && bytes.length <= limit) return { bytes, quality };
  }
  return { bytes: null, quality: null };
}
