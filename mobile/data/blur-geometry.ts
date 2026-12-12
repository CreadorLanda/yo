/**
 * Where a blur stroke lands on the photo (#559).
 *
 * Strokes are fractions of the story frame (the window, from its top). The
 * photo is shown `cover` in the composer's stage, which also starts at the
 * top of the window but may stop above the navigation bar. So a point on
 * screen maps to the photo through the stage's cover fit, not the frame's —
 * otherwise the blur would drift off what the finger painted over.
 */

export type Size = { width: number; height: number };

/** The `cover` fit of an image in a box: scale, then the offset of its top left. */
export function coverFit(image: Size, box: Size): { scale: number; x: number; y: number } {
  const scale = Math.max(box.width / image.width, box.height / image.height);
  return {
    scale,
    x: (box.width - image.width * scale) / 2,
    y: (box.height - image.height * scale) / 2,
  };
}

/**
 * The 3×3 matrix (row-major, Skia's order) taking screen pixels to photo
 * pixels: undo the cover offset, then the scale.
 */
export function screenToImageMatrix(image: Size, stage: Size): number[] {
  const { scale, x, y } = coverFit(image, stage);
  return [1 / scale, 0, -x / scale, 0, 1 / scale, -y / scale, 0, 0, 1];
}

/**
 * How hard to blur, in pixels of whatever is being blurred: a fixed share of
 * its width, so a phone photo and a 12 MP one hide the same. Strong enough
 * that text and faces under it can't be read back.
 */
export function blurSigma(width: number): number {
  return Math.max(12, width * 0.03);
}

/** A blur brush is wider than an ink one of the same size: it covers, not writes. */
export const BLUR_WIDTH_FACTOR = 3;
