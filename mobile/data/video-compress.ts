/**
 * How big a video may be when it leaves the phone (#535).
 *
 * A phone records far above what a story needs: a 5 minute clip can be
 * several hundred MB, which is slow to send and costs the receiver as much to
 * fetch. About 2.8 Mbps (720p with sound) keeps it clear on a phone screen at
 * roughly a fifth of the size. Pure, so the sums are tested without a device.
 */

/** Video and sound together, in bits per second. */
export const TARGET_BPS = 2_800_000;
/** The picture of what the camera films with our own recorder. With its sound it is just under that, so it is never encoded twice. */
export const FILM_BPS = 2_600_000;
/** The server refuses a video above this (`MEDIA_MAX_VIDEO_BYTES`), so never aim at it. */
export const MAX_VIDEO_MB = 140;
/** Below this the file is already small enough that re-encoding would only cost quality. */
const FLOOR_MB = 4;
/** Below this a face is made of squares. */
const FILM_LEAST = 900_000;
/** A file within this much of the target is left alone. */
const SLACK = 1.15;

const MB = 1_000_000;

/**
 * The size to encode towards for a stretch of `spanMs`, never above the cap.
 * With a ceiling in bytes it stays a tenth below it, because an encoder only
 * comes near what it is asked for, and an unknown length takes all of that.
 */
export function targetSizeMB(spanMs: number, ceilingBytes?: number): number {
  const mb = (Math.max(0, spanMs) / 1000) * (TARGET_BPS / 8) / MB;
  const cap = ceilingBytes == null ? MAX_VIDEO_MB : Math.min(MAX_VIDEO_MB, Math.floor((ceilingBytes * 0.9) / MB));
  if (ceilingBytes != null && spanMs <= 0) return cap;
  return Math.min(cap, Math.max(2, Math.ceil(mb)));
}

/**
 * Whether a file needs encoding down. A file already near or under the
 * target is sent as it is: encoding it again would only lose quality, and at
 * a target above its own size could even make it bigger.
 */
export function needsCompression(bytes: number | null, spanMs: number): boolean {
  if (bytes == null || bytes <= 0) return true;
  const mb = bytes / MB;
  if (mb <= FLOOR_MB) return false;
  return mb > targetSizeMB(spanMs) * SLACK;
}

/**
 * What the picture of a video is written at when a filter goes on it. One that
 * came with less than we give would only get larger, and not better: it keeps
 * what it had, and a little more, since it is encoded again.
 */
export function filmBps(bytes: number | null, spanMs: number): number {
  if (bytes == null || bytes <= 0 || spanMs <= 0) return FILM_BPS;
  const had = (bytes * 8) / (spanMs / 1000);
  return Math.round(Math.min(FILM_BPS, Math.max(FILM_LEAST, had * 1.2)));
}
