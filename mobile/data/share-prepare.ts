import { File } from 'expo-file-system';

import type { CapturedItem } from '@/data/camera-modes';
import { formatBytes } from '@/data/media-cache';
import type { MediaJob } from '@/data/outbox-media';
import { measureMedia } from '@/data/photo-file';
import { GifTooBig, preparePicked } from '@/data/picked-photo';
import { CHAT_FILE_MAX_BYTES, documentName, extOf, kindOf, tooBig } from '@/data/share-in';
import { prepareVideo } from '@/data/video-upload';
import type { SharedFile } from '@/modules/shared-files';

/** Why a file stays behind. */
export type NotSent = 'too_big' | 'unreadable';

export type Facts = { width?: number; height?: number; durationMs?: number };

/** The size and length of a video. What cannot be read stays unknown, and the bubble does without. */
export async function videoFacts(uri: string): Promise<Facts> {
  try {
    const { MediaToolkit } = await import('react-native-media-toolkit');
    const found = await MediaToolkit.getMediaMetadata(uri);
    if (found.width > 0 && found.height > 0) {
      return { width: found.width, height: found.height, durationMs: found.duration > 0 ? Math.round(found.duration) : undefined };
    }
  } catch {
    /* a build without the module, or a file it does not know */
  }
  const seen = await measureMedia(uri, 'video').catch(() => null);
  return seen ? { width: seen.width, height: seen.height } : {};
}

function sizeOf(uri: string): number {
  try {
    return new File(uri).size;
  } catch {
    return 0;
  }
}

/**
 * A shared file as it goes into the outbox, the way the chat's own attachment
 * menu would send it: a photo written again without what its file says of the
 * place, a GIF as it is, a document with its name. A video goes as it is until
 * it is larger than a chat takes, and only then is made smaller.
 */
export async function prepareForChat(file: SharedFile, shared: string): Promise<MediaJob | NotSent> {
  const kind = kindOf(file);
  if (kind === 'document') {
    if (tooBig(file)) return 'too_big';
    const name = documentName(file);
    return {
      kind,
      uri: file.uri,
      mimeType: file.mimeType ?? 'application/octet-stream',
      name,
      caption: '',
      doc: { ext: extOf(name), sizeLabel: file.size > 0 ? formatBytes(file.size) : '—' },
      shared,
    };
  }
  if (kind === 'video') {
    const facts = await videoFacts(file.uri);
    const ready = await prepareVideo(file.uri, { spanMs: facts.durationMs ?? 0, onlyAbove: CHAT_FILE_MAX_BYTES });
    if (sizeOf(ready.uri) > CHAT_FILE_MAX_BYTES) return 'too_big';
    return { kind, uri: ready.uri, mimeType: file.mimeType ?? 'video/mp4', ...facts, caption: '', shared };
  }
  try {
    const photo = await cleanPhoto(file);
    return {
      kind,
      uri: photo.uri,
      mimeType: photo.mimeType ?? 'image/jpeg',
      width: photo.width || undefined,
      height: photo.height || undefined,
      caption: '',
      gif: photo.gif ? true : undefined,
      shared,
    };
  } catch (err) {
    return err instanceof GifTooBig ? 'too_big' : 'unreadable';
  }
}

const cleanPhoto = (file: SharedFile) =>
  preparePicked({
    uri: file.uri,
    type: 'image',
    width: 0,
    height: 0,
    mimeType: file.mimeType ?? undefined,
    fileSize: file.size,
  });

/**
 * A shared photo or video for the story editor, or null when it cannot be
 * read. The editor makes the video ready itself, with the cut chosen there.
 */
export async function prepareForStory(file: SharedFile): Promise<CapturedItem | null> {
  if (kindOf(file) === 'video') {
    return { uri: file.uri, kind: 'video', mimeType: file.mimeType ?? undefined, fromLibrary: true, ...(await videoFacts(file.uri)) };
  }
  const photo = await cleanPhoto(file).catch(() => null);
  return photo && { uri: photo.uri, kind: 'image', width: photo.width, height: photo.height, mimeType: photo.mimeType, fromLibrary: true };
}
