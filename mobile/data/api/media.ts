import { UnreadableFile } from '@/data/unreadable-file';
import { api, getBaseUrl } from './client';
import {
  encryptMediaBytes,
  generateMediaKey,
  type MediaKey,
} from '../crypto/media-crypto';
import { deleteTempFile, readFileBytes, writeTempFile } from '../file-bytes';

export type MediaKind = 'image' | 'video' | 'audio' | 'document' | 'other';

export interface MediaObject {
  id: string;
  /** Only its owner is told whose it is. */
  owner_id?: string;
  kind: MediaKind;
  mime_type: string;
  size_bytes: number;
  width?: number;
  height?: number;
  duration_ms?: number;
  original_name?: string;
  /** Relative API path, e.g. /api/media/{id}/file */
  url: string;
  created_at: string;
}

/** Absolute URL for <Image source={{ uri }} /> etc. */
export function mediaFileURL(pathOrId: string): string {
  if (pathOrId.startsWith('http://') || pathOrId.startsWith('https://') || pathOrId.startsWith('file:')) {
    return pathOrId;
  }
  if (pathOrId.startsWith('/')) {
    return `${getBaseUrl()}${pathOrId}`;
  }
  // bare uuid
  return `${getBaseUrl()}/api/media/${pathOrId}/file`;
}

/**
 * Inverse of mediaFileURL: recover the stored path from a resolved URL.
 *
 * Forwarding reuses the media already on the server rather than uploading a
 * copy, so the destination message needs the path the API stores — not the
 * absolute URL the UI renders from. Returns null for anything that is not
 * one of ours, so a local file or a foreign image is never passed off as
 * server media.
 */
export function mediaPathFromURL(url: string): string | null {
  const id = url.match(/media\/([0-9a-f-]{36})\/file/i)?.[1];
  return id ? `/api/media/${id}/file` : null;
}

/**
 * The address of a file that came inside a message: one of ours, on our own
 * server, or null. Another phone wrote it, and asking any address it names
 * would tell the owner of that place who read the message, from where and when.
 */
export function ownMediaURL(url: unknown): string | null {
  const path = typeof url === 'string' ? mediaPathFromURL(url) : null;
  return path && mediaFileURL(path);
}

export type UploadOpts = {
  /** True media type, kept for the client; the wire type stays opaque. */
  originalMime?: string;
  uri: string;
  name?: string;
  mimeType?: string;
  width?: number;
  height?: number;
  durationMs?: number;
};

/**
 * Multipart upload. RN FormData needs { uri, name, type } as the file value.
 */
/**
 * Encrypt a local file and upload the ciphertext.
 *
 * Returns the stored object plus the key the caller must put in the
 * message. Losing the key means the bytes are unrecoverable — that is the
 * point.
 */
export async function uploadEncryptedMedia(
  opts: UploadOpts,
): Promise<{ object: MediaObject; key: MediaKey }> {
  const key = generateMediaKey();
  const plain = await readFileBytes(opts.uri).catch((e) => {
    throw new UnreadableFile(e);
  });
  const cipher = encryptMediaBytes(plain, key);
  const tmp = await writeTempFile(`enc-${Date.now()}.bin`, cipher);
  try {
    const object = await uploadMedia({
      ...opts,
      uri: tmp,
      // The server must not infer a type from opaque bytes.
      mimeType: 'application/octet-stream',
      originalMime: opts.mimeType,
    });
    return { object, key };
  } finally {
    deleteTempFile(tmp);
  }
}

export async function uploadMedia(opts: UploadOpts): Promise<MediaObject> {
  const name = opts.name ?? guessName(opts.uri, opts.mimeType);
  const type = opts.mimeType ?? guessMime(name);

  // A large file goes in blocks that continue after a break (#535). A small
  // one, a `content://` one, or a server without the endpoint takes the
  // single request below.
  // Loaded on use: the native file module is only needed for a large file.
  if (opts.uri.startsWith('file://')) {
    let blocks: typeof import('../resumable-upload') | null = null;
    try {
      blocks = await import('../resumable-upload');
    } catch {
      blocks = null;
    }
    const done = blocks ? await blocks.uploadIfLarge({ ...opts, name, type }) : null;
    if (done) return done;
  }

  const form = new FormData();
  if (/^(blob|data):/.test(opts.uri)) {
    // A browser holds the bytes themselves, and only a phone can send a file by its address.
    form.append('file', new Blob([await (await fetch(opts.uri)).arrayBuffer()], { type }), name.includes('.') ? name : `${name}.${type.split('/')[1]}`);
  } else {
    form.append('file', { uri: opts.uri, name, type } as unknown as Blob);
  }
  if (opts.width != null) form.append('width', String(opts.width));
  if (opts.height != null) form.append('height', String(opts.height));
  if (opts.durationMs != null) form.append('duration_ms', String(opts.durationMs));

  // Do NOT set Content-Type — the shared client/fetch supplies the multipart boundary.
  return api.upload<MediaObject>('/api/media/upload', form);
}

export async function deleteMedia(id: string): Promise<void> {
  await api.del<void>(`/api/media/${id}`);
}

function guessName(uri: string, mime?: string): string {
  const base = uri.split('?')[0].split('/').pop() || 'upload';
  if (base.includes('.')) return base;
  if (mime?.startsWith('image/')) return `photo.${mime.split('/')[1] || 'jpg'}`;
  if (mime?.startsWith('video/')) return `video.${mime.split('/')[1] || 'mp4'}`;
  if (mime?.startsWith('audio/')) return `audio.${mime.split('/')[1] || 'm4a'}`;
  return 'upload.bin';
}

function guessMime(name: string): string {
  const lower = name.toLowerCase();
  if (lower.endsWith('.png')) return 'image/png';
  if (lower.endsWith('.jpg') || lower.endsWith('.jpeg')) return 'image/jpeg';
  if (lower.endsWith('.webp')) return 'image/webp';
  if (lower.endsWith('.gif')) return 'image/gif';
  if (lower.endsWith('.mp4')) return 'video/mp4';
  if (lower.endsWith('.mov')) return 'video/quicktime';
  if (lower.endsWith('.m4a')) return 'audio/mp4';
  if (lower.endsWith('.mp3')) return 'audio/mpeg';
  if (lower.endsWith('.pdf')) return 'application/pdf';
  return 'application/octet-stream';
}

/**
 * What the picture or recording measures, so the other side can lay it out
 * before it has the file. It travels sealed with the rest; an older app
 * ignores it.
 */
export type MediaShape = {
  w?: number;
  h?: number;
  ms?: number;
  /** A picture that moves (#751): it is called a GIF, and not a photo. */
  gif?: boolean;
};

/** Another device wrote these: only whole, sensible numbers get through. */
function cleanShape(s?: MediaShape): MediaShape {
  const ok = (n: unknown, max: number): n is number => typeof n === 'number' && n > 0 && n <= max;
  return {
    ...(ok(s?.w, 20_000) && ok(s?.h, 20_000) ? { w: Math.round(s.w), h: Math.round(s.h) } : {}),
    ...(ok(s?.ms, 86_400_000) ? { ms: Math.round(s.ms) } : {}),
    ...(s?.gif === true ? { gif: true } : {}),
  };
}

/** Encode media message content (JSON) for the messages API. */
export function encodeMediaContent(
  url: string,
  caption?: string,
  key?: { key: string; nonce: string } | null,
  shape?: MediaShape,
): string {
  // The key rides inside the message body, which is itself E2E-encrypted
  // for the peer. The server sees only ciphertext bytes and a UUID.
  return JSON.stringify({ url, caption: caption ?? '', ...(key ?? {}), ...cleanShape(shape) });
}

/** Decode media message content; falls back to plain URL / text. */
export function decodeMediaContent(
  content: string,
): ({ url: string; caption: string; key?: string; nonce?: string } & MediaShape) | null {
  const trimmed = content.trim();
  if (trimmed.startsWith('{')) {
    try {
      const o = JSON.parse(trimmed) as {
        url?: unknown;
        caption?: unknown;
        key?: unknown;
        nonce?: unknown;
      } & MediaShape;
      const words = (v: unknown) => (typeof v === 'string' ? v : undefined);
      const url = words(o.url);
      // Older messages have no key — they predate encrypted media and are
      // still readable, so absence means "plaintext blob", not an error.
      if (url) return { url, caption: words(o.caption) ?? '', key: words(o.key), nonce: words(o.nonce), ...cleanShape(o) };
    } catch {
      /* fall through */
    }
  }
  if (trimmed.includes('/api/media/') || trimmed.startsWith('http')) {
    return { url: trimmed, caption: '' };
  }
  return null;
}
