import type { ChatPrivacy } from '@/data/api/messages';
import type { MediaJob } from '@/data/outbox-media';
import { MAX_LAYOUT_ITEMS, MAX_LAYOUT_VIDEOS } from '@/data/story-layout';
import type { SharedFile } from '@/modules/shared-files';

/**
 * What another app shares with this one, and what can be done with it: which
 * files go as photos, which can be a story, what each chat gets and in what
 * order. No native code, so it runs under the test runner.
 */

export type SharedKind = 'image' | 'video' | 'document';

/** More than this at once is a gallery being moved, not something being shown to somebody. */
export const SHARE_MAX_FILES = 30;

/**
 * The largest file a chat takes: `MEDIA_MAX_BYTES` on the server, less what
 * sealing adds. An encrypted video is opaque bytes too, so it has the same.
 */
export const CHAT_FILE_MAX_BYTES = 25 * 1024 * 1024 - 1024;

const EXT_KIND: Record<string, SharedKind> = {
  jpg: 'image', jpeg: 'image', png: 'image', webp: 'image', gif: 'image', heic: 'image', heif: 'image', avif: 'image', bmp: 'image',
  mp4: 'video', m4v: 'video', mov: 'video', '3gp': 'video', webm: 'video', mkv: 'video',
};

/** For a file that came without a name that says what it is. */
const MIME_EXT: Record<string, string> = {
  'application/pdf': 'pdf',
  'application/zip': 'zip',
  'text/plain': 'txt',
  'text/csv': 'csv',
  'text/html': 'html',
  'text/x-vcard': 'vcf',
  'text/vcard': 'vcf',
  'application/json': 'json',
  'application/msword': 'doc',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'docx',
  'application/vnd.ms-excel': 'xls',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': 'xlsx',
  'application/vnd.ms-powerpoint': 'ppt',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation': 'pptx',
  'audio/mpeg': 'mp3',
  'audio/mp4': 'm4a',
  'audio/ogg': 'ogg',
  'audio/wav': 'wav',
  'audio/x-wav': 'wav',
};

export function extOf(name: string): string {
  const dot = name.lastIndexOf('.');
  const ext = dot > 0 ? name.slice(dot + 1).toLowerCase() : '';
  return /^[a-z0-9]{1,8}$/.test(ext) ? ext : '';
}

/**
 * What a file is sent as. The type first, then the name: some apps say only
 * that it is a file. A drawing (SVG) is a document, nothing here draws one.
 */
export function kindOf(file: Pick<SharedFile, 'name' | 'mimeType'>): SharedKind {
  const mime = (file.mimeType ?? '').toLowerCase();
  if (/^image\/(?!svg|vnd|x-)/.test(mime)) return 'image';
  if (mime.startsWith('video/')) return 'video';
  if (!mime || mime === 'application/octet-stream' || mime === '*/*') return EXT_KIND[extOf(file.name)] ?? 'document';
  return 'document';
}

/** The name a document arrives with. The server refuses one that ends in nothing. */
export function documentName(file: Pick<SharedFile, 'name' | 'mimeType'>): string {
  const name = file.name.trim() || 'file';
  return extOf(name) ? name : `${name}.${MIME_EXT[(file.mimeType ?? '').toLowerCase()] ?? 'bin'}`;
}

/** Too large for a chat, whatever is done to it. A video is made smaller first, and a photo always is. */
export function tooBig(file: SharedFile): boolean {
  return kindOf(file) === 'document' && file.size > CHAT_FILE_MAX_BYTES;
}

/** The files a story can show together: photos and videos, up to what a layout holds. */
export function storyFiles(files: readonly SharedFile[]): SharedFile[] {
  let videos = 0;
  return files
    .filter((f) => {
      const kind = kindOf(f);
      return kind === 'image' || (kind === 'video' && ++videos <= MAX_LAYOUT_VIDEOS);
    })
    .slice(0, MAX_LAYOUT_ITEMS);
}

export type StoryOffer = 'none' | 'some' | 'all';

/** Whether this can be a story, and whether something stays out of it. */
export function storyOffer(files: readonly SharedFile[], text: string): StoryOffer {
  if (files.length === 0) return text.trim() ? 'all' : 'none';
  const fits = storyFiles(files).length;
  return fits === 0 ? 'none' : fits < files.length ? 'some' : 'all';
}

/** The message types this turns into, which a group may not accept (`allowed_message_types`). */
export function wireTypes(files: readonly SharedFile[], text: string): string[] {
  const types = new Set<string>(files.filter((f) => !tooBig(f)).map(kindOf));
  if (files.length === 0 || (text.trim() && !types.has('image') && !types.has('video'))) types.add('text');
  return [...types];
}

export function chatRefuses(privacy: Pick<ChatPrivacy, 'allowed_message_types'> | undefined, types: readonly string[]): boolean {
  const allowed = privacy?.allowed_message_types ?? [];
  return allowed.length > 0 && types.some((type) => !allowed.includes(type));
}

export type Part = { job: MediaJob } | { text: string };

/**
 * The messages a chat gets, in order. The words go under the first photo or
 * video; a document has no room for them, so then they are a message after it.
 */
export function partsOf(jobs: readonly MediaJob[], text: string): Part[] {
  const words = text.trim();
  const under = words ? jobs.findIndex((j) => j.kind !== 'document') : -1;
  const parts: Part[] = jobs.map((job, i) => ({ job: i === under ? { ...job, caption: words } : job }));
  if (words && under < 0) parts.push({ text: words });
  return parts;
}
