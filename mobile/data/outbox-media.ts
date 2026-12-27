import type { MediaKey } from '@/data/crypto/media-crypto';
import type { Wear } from '@/data/lens/look';
import type { Quoted } from '@/data/quoted';

/**
 * A photo, video, voice note or document waiting in the outbox.
 *
 * It is stored in the outbox row's payload so it survives the app closing:
 * `uri` is a copy in the app's own storage (the picker's file lives in a
 * cache the system may empty), and `uploaded` is filled in once the encrypted
 * file is on the server, so a retry after a failed send does not upload it,
 * or generate a second key, again.
 */
export type MediaJob = {
  kind: 'image' | 'video' | 'audio' | 'document';
  uri: string;
  mimeType: string;
  name?: string;
  width?: number;
  height?: number;
  durationMs?: number;
  caption: string;
  /** A picture that moves (#751): the message says so. */
  gif?: boolean;
  /** For a view-once or limited-view photo or video. */
  viewLimit?: number | null;
  /** Only for documents: what the bubble shows. */
  doc?: { ext: string; sizeLabel: string };
  /** The filter that a video still has to be given. Gone once it is in the file. */
  wear?: Wear;
  /** The imported message that it answers (#771). */
  quoted?: Quoted;
  uploaded?: { id: string; url: string; sizeBytes: number; key: MediaKey };
  /** The same in every chat that gets this file, so that it goes up once (`uploadOnce`). */
  shared?: string;
};

export type OutboxPayload = {
  text: string;
  job?: MediaJob;
  /** Files already on the server that the message lets its readers fetch. */
  mediaIds?: string[];
};

export function parsePayload(raw: string | null | undefined): OutboxPayload {
  try {
    const v = JSON.parse(raw ?? '') as Partial<OutboxPayload> | null;
    if (v && typeof v.text === 'string') {
      return { text: v.text, job: v.job, ...(Array.isArray(v.mediaIds) ? { mediaIds: v.mediaIds } : {}) };
    }
  } catch {
    /* an old or damaged row is a plain send */
  }
  return { text: '' };
}

/** What goes inside the encrypted body next to the file URL and key. */
export function bodyCaption(job: MediaJob): string {
  return job.kind === 'document' ? (job.name ?? job.caption) : job.caption;
}
