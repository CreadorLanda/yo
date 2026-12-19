/**
 * What to do with a picture that comes in through an import (#586).
 *
 * Packs made by other apps rarely use exactly 512 x 512: 500 x 500, 512 x 300
 * and 1024 x 1024 are common, and PNG and JPEG turn up in loose files. The
 * server still wants the final file at 512 x 512 WebP, so anything that is not
 * already that is fitted on the device (sticker-normalize.ts, the same drawing
 * "create from a picture" uses) instead of being refused.
 *
 * No imports from the native side, like sticker-format: it is the decision,
 * which is what can be wrong, and it runs under the test runner.
 */
import {
  MAX_ANIMATED_BYTES,
  MAX_STATIC_BYTES,
  MAX_TRAY_BYTES,
  STICKER_DIMENSION,
  TRAY_DIMENSION,
  readPNGSize,
  readWebPInfo,
} from './sticker-format';

export type ImageInfo = {
  format: 'webp' | 'png' | 'jpeg';
  width: number;
  height: number;
  animated: boolean;
};

/** Pixels beyond which decoding would hold too much memory on a phone. */
export const MAX_SOURCE_PIXELS = 50_000_000;

/** Width and height of a JPEG, read from its first frame header. */
export function readJPEGSize(bytes: Uint8Array): { width: number; height: number } | null {
  if (bytes.length < 4 || bytes[0] !== 0xff || bytes[1] !== 0xd8) return null;
  let i = 2;
  while (i + 9 < bytes.length) {
    if (bytes[i] !== 0xff) {
      i++;
      continue;
    }
    const marker = bytes[i + 1];
    // Fill bytes and markers that carry no length.
    if (marker === 0xff) {
      i++;
      continue;
    }
    if (marker === 0xd8 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) {
      i += 2;
      continue;
    }
    const length = (bytes[i + 2] << 8) | bytes[i + 3];
    // Start of frame: every SOFn except DHT (C4), JPG (C8) and DAC (CC).
    if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
      const height = (bytes[i + 5] << 8) | bytes[i + 6];
      const width = (bytes[i + 7] << 8) | bytes[i + 8];
      return width > 0 && height > 0 ? { width, height } : null;
    }
    if (length < 2) return null;
    i += 2 + length;
  }
  return null;
}

/** What the bytes are, or null when they are not an image we read. */
export function sniffImage(bytes: Uint8Array): ImageInfo | null {
  const webp = readWebPInfo(bytes);
  if (webp) return { format: 'webp', ...webp };
  const png = readPNGSize(bytes);
  if (png) return { format: 'png', ...png, animated: false };
  const jpeg = readJPEGSize(bytes);
  if (jpeg) return { format: 'jpeg', ...jpeg, animated: false };
  return null;
}

export type IntakeReject = 'unreadable' | 'animated_size' | 'too_large' | 'too_many_pixels';

export type IntakePlan =
  /** Already what the server takes: upload as it is. */
  | { action: 'keep'; info: ImageInfo }
  /** A still picture to draw into the square and re-encode. */
  | { action: 'fit'; info: ImageInfo }
  | { action: 'reject'; reason: IntakeReject };

/**
 * An animated WebP cannot be redrawn here (Skia keeps one frame, so the
 * movement would be lost), so it is kept only when it is already right and
 * refused, saying why, when it is not.
 */
export function planSticker(bytes: Uint8Array): IntakePlan {
  const info = sniffImage(bytes);
  if (!info) return { action: 'reject', reason: 'unreadable' };
  const exact = info.width === STICKER_DIMENSION && info.height === STICKER_DIMENSION;
  if (info.animated) {
    if (!exact) return { action: 'reject', reason: 'animated_size' };
    if (bytes.length > MAX_ANIMATED_BYTES) return { action: 'reject', reason: 'too_large' };
    return { action: 'keep', info };
  }
  if (info.width * info.height > MAX_SOURCE_PIXELS) return { action: 'reject', reason: 'too_many_pixels' };
  // PNG and JPEG are converted even at 512 x 512: the pack is WebP.
  if (info.format === 'webp' && exact && bytes.length <= MAX_STATIC_BYTES) return { action: 'keep', info };
  return { action: 'fit', info };
}

/** The same for a pack's icon (96 x 96, 50 KiB). Null means: make one. */
export function planTray(bytes: Uint8Array | undefined): IntakePlan | null {
  if (!bytes) return null;
  const info = sniffImage(bytes);
  if (!info || info.animated) return null;
  const exact = info.width === TRAY_DIMENSION && info.height === TRAY_DIMENSION;
  if (exact && bytes.length <= MAX_TRAY_BYTES && info.format !== 'jpeg') return { action: 'keep', info };
  if (info.width * info.height > MAX_SOURCE_PIXELS) return null;
  return { action: 'fit', info };
}

/** The i18n key that says in plain words why a file was left out. */
export function rejectKey(reason: string): string {
  switch (reason) {
    case 'animated_size':
      return 'stickers.reject_animated_size';
    case 'too_large':
      return 'stickers.reject_too_large';
    case 'too_many_pixels':
      return 'stickers.reject_too_many_pixels';
    case 'too_many':
      return 'stickers.reject_too_many';
    default:
      return 'stickers.reject_unreadable';
  }
}

/** Rejections grouped by reason, most common first, for one line each. */
export function rejectSummary(rejected: { rejected?: string }[]): { reason: string; count: number }[] {
  const counts = new Map<string, number>();
  for (const r of rejected) {
    const reason = r.rejected ?? 'unreadable';
    counts.set(reason, (counts.get(reason) ?? 0) + 1);
  }
  return [...counts.entries()].map(([reason, count]) => ({ reason, count })).sort((a, b) => b.count - a.count);
}
