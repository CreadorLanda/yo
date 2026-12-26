import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as VideoThumbnails from 'expo-video-thumbnails';

/**
 * Photos as files every phone and browser can open.
 *
 * An iPhone hands over HEIC, which a browser and older Androids cannot show
 * and Skia cannot read: such a photo went out without its filter. The
 * system's own decoder reads it, turns it the right way up and writes a JPEG.
 */

export type PhotoFile = { uri: string; width: number; height: number };

/** The camera hands over a bare path, and everything that opens a file wants its address. */
export const fileUri = (path: string): string => (/^[a-z][a-z0-9+.-]*:/i.test(path) ? path : `file://${path.split('/').map(encodeURIComponent).join('/')}`);

/** A JPEG of the photo, no larger than `maxSide` when one is given. */
export async function asJpeg(uri: string, maxSide = 0, compress = 0.92): Promise<PhotoFile> {
  let ref = await ImageManipulator.manipulate(uri).renderAsync();
  if (maxSide > 0 && Math.max(ref.width, ref.height) > maxSide) {
    const side = Math.max(1, Math.round(maxSide));
    ref = await ImageManipulator.manipulate(ref)
      .resize(ref.width >= ref.height ? { width: side } : { height: side })
      .renderAsync();
  }
  const saved = await ref.saveAsync({ format: SaveFormat.JPEG, compress });
  return { uri: saved.uri, width: saved.width, height: saved.height };
}

/** The picture written again as it is seen, without what its file says of where and when it was taken. */
export async function savedAs(uri: string, format: 'jpeg' | 'png' | 'webp', compress: number): Promise<PhotoFile> {
  const seen = await ImageManipulator.manipulate(uri).renderAsync();
  const saved = await seen.saveAsync({ format: { jpeg: SaveFormat.JPEG, png: SaveFormat.PNG, webp: SaveFormat.WEBP }[format], compress });
  return { uri: saved.uri, width: saved.width, height: saved.height };
}

export function needsJpeg(uri: string, mimeType?: string): boolean {
  return /hei[cf]/i.test(mimeType ?? '') || /\.hei[cf]$/i.test(uri.split('?')[0]);
}

/** What the library gave, with a photo only Apple opens turned into a JPEG. */
export async function portablePhoto<T extends { uri: string; kind: string; mimeType?: string }>(item: T): Promise<T> {
  if (item.kind !== 'image' || !needsJpeg(item.uri, item.mimeType)) return item;
  try {
    const out = await asJpeg(item.uri);
    return { ...item, uri: out.uri, width: out.width, height: out.height, mimeType: 'image/jpeg' };
  } catch {
    return item;
  }
}

/** Small enough to blur for nothing: what is behind a shrunk photo is made of it. */
const TINY = 96;

export type Measured = {
  width: number;
  height: number;
  tiny: string;
  /** A video's frame at its full size: the video itself cannot be drawn into a picture. */
  still?: string;
};

/** The size of a photo or a video as it is seen, and a tiny still of it. */
export async function measureMedia(uri: string, kind: 'image' | 'video'): Promise<Measured> {
  const still = kind === 'video' ? (await VideoThumbnails.getThumbnailAsync(uri, { time: 300 })).uri : uri;
  const ref = await ImageManipulator.manipulate(still).renderAsync();
  const small = await ImageManipulator.manipulate(ref)
    .resize(ref.width <= ref.height ? { width: TINY } : { height: TINY })
    .renderAsync();
  const saved = await small.saveAsync({ format: SaveFormat.JPEG, compress: 0.9 });
  return { width: ref.width, height: ref.height, tiny: saved.uri, ...(kind === 'video' ? { still } : {}) };
}
