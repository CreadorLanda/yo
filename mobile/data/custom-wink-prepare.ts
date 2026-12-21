import { File } from 'expo-file-system';
import * as VideoThumbnails from 'expo-video-thumbnails';

import {
  CUSTOM_WINK_MAX_BYTES,
  CUSTOM_WINK_MAX_MS,
  CUSTOM_WINK_SOURCE_MAX_BYTES,
  WinkPrepareError,
  checkAnimated,
  readGIFInfo,
  readWebPAnimation,
} from './custom-wink';
import type { PreparedWink } from './custom-wink-store';
import { readFileBytes } from './file-bytes';
import { STICKER_DIMENSION } from './sticker-format';
import { StickerPrepareError, prepareStickerFromImage } from './sticker-from-image';
import type { StickerEdit } from './sticker-edit';
import { prepareVideo } from './video-upload';

/**
 * Turning what the person picked into a wink file (#680). Three ways in, one
 * way out: a small file the app plays over the conversation.
 *
 *   - A photo goes through the sticker editor and comes out the same way a
 *     sticker does: a 512 x 512 WebP, framed, turned or written on as they
 *     chose. It is still; the overlay gives it its movement.
 *   - A GIF or a moving WebP is sent as it is. The phone has no encoder for
 *     moving pictures, so the file itself is checked: size, width and length.
 *   - A video is cut to the stretch they chose, at most six seconds, and
 *     encoded down the way a story's video is.
 *
 * The rules are in custom-wink.ts; this is the reading, drawing and encoding.
 */

function sizeOf(uri: string): number | null {
  try {
    return new File(uri).size;
  } catch {
    return null;
  }
}

/** A still picture, through the sticker drawing. */
export async function winkFromPhoto(
  uri: string,
  size: { width: number; height: number } | undefined,
  edit: StickerEdit,
): Promise<PreparedWink> {
  try {
    const sticker = await prepareStickerFromImage(uri, size, edit);
    return {
      uri: sticker.uri,
      mime: 'image/webp',
      w: STICKER_DIMENSION,
      h: STICKER_DIMENSION,
      ms: 0,
      bytes: sticker.bytes.length,
    };
  } catch (err) {
    if (err instanceof StickerPrepareError) {
      throw new WinkPrepareError(err.reason === 'too_large' ? 'too_large' : 'unreadable');
    }
    throw new WinkPrepareError('unreadable');
  }
}

/** A GIF or a moving WebP, kept as it is if it fits. A still one goes the photo way. */
export async function readAnimated(uri: string): Promise<
  { kind: 'animated'; wink: PreparedWink } | { kind: 'still' }
> {
  const size = sizeOf(uri);
  if (size != null && size > CUSTOM_WINK_SOURCE_MAX_BYTES) throw new WinkPrepareError('source_too_large');
  let bytes: Uint8Array;
  try {
    bytes = await readFileBytes(uri);
  } catch {
    throw new WinkPrepareError('unreadable');
  }
  const info = readGIFInfo(bytes) ?? readWebPAnimation(bytes);
  if (info && info.frames <= 1) return { kind: 'still' };
  const problem = checkAnimated(info, bytes.length);
  if (problem) throw new WinkPrepareError(problem);
  return {
    kind: 'animated',
    wink: {
      uri,
      mime: info!.format === 'gif' ? 'image/gif' : 'image/webp',
      w: info!.width,
      h: info!.height,
      ms: info!.durationMs,
      bytes: bytes.length,
    },
  };
}

/**
 * A stretch of a video, encoded down. Always re-encoded, even when short:
 * a phone's video is far above what a few seconds on screen need, and the
 * file must fit a wink.
 */
export async function winkFromVideo(
  uri: string,
  range: { startMs: number; endMs: number },
  size: { width: number; height: number } | undefined,
): Promise<PreparedWink> {
  const span = Math.max(0, range.endMs - range.startMs);
  const out = await prepareVideo(uri, { startMs: range.startMs, endMs: range.endMs, spanMs: span });
  // The encoder is missing (a build without it) or failed: the original is
  // too large to send as a wink, so say so rather than send it.
  if (out.uri === uri) throw new WinkPrepareError('unreadable');
  const bytes = sizeOf(out.uri);
  if (bytes == null || bytes <= 0) throw new WinkPrepareError('unreadable');
  if (bytes > CUSTOM_WINK_MAX_BYTES) throw new WinkPrepareError('too_large');
  let thumbUri: string | undefined;
  try {
    thumbUri = (await VideoThumbnails.getThumbnailAsync(out.uri, { time: 0, quality: 0.6 })).uri;
  } catch {
    thumbUri = undefined;
  }
  const w = size?.width && size.width > 0 ? Math.round(size.width) : 540;
  const h = size?.height && size.height > 0 ? Math.round(size.height) : 960;
  return {
    uri: out.uri,
    mime: 'video/mp4',
    w: Math.min(w, 4096),
    h: Math.min(h, 4096),
    ms: Math.min(Math.round(out.durationMs ?? span), CUSTOM_WINK_MAX_MS),
    bytes,
    thumbUri,
  };
}
