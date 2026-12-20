import { File } from 'expo-file-system';

import { api } from '@/data/api/client';
import type { MediaObject, UploadOpts } from '@/data/api/media';
import { MAX_ATTEMPTS, judgeChunk, nextChunkLength, retryDelayMs, shouldResume } from '@/data/resumable-plan';

/**
 * Send a large local file in blocks, continuing after any break (#535).
 *
 * Returns null when the server has no such endpoint (an older server), so the
 * caller falls back to the single request it always used.
 */
type Session = { id: string; offset: number; size_bytes: number; chunk_bytes: number };

/**
 * Blocks for a large local file; null for anything that goes in one request
 * (a small file, a `content://` one, a server without the routes).
 */
export async function uploadIfLarge(
  opts: UploadOpts & { name: string; type: string },
): Promise<MediaObject | null> {
  let size: number | null = null;
  try {
    size = new File(opts.uri).size;
  } catch {
    size = null;
  }
  if (!shouldResume(opts.uri, size)) return null;
  return uploadResumable(opts, size as number);
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export async function uploadResumable(
  opts: UploadOpts & { name: string; type: string },
  size: number,
  onProgress?: (sent: number, total: number) => void,
): Promise<MediaObject | null> {
  let session: Session;
  try {
    session = await api.post<Session>('/api/media/uploads', {
      filename: opts.name,
      content_type: opts.type,
      size_bytes: size,
      width: opts.width,
      height: opts.height,
      duration_ms: opts.durationMs,
    });
  } catch (e) {
    const status = (e as { status?: number }).status;
    if (status === 404 || status === 405) return null;
    throw e;
  }

  const handle = new File(opts.uri).open();
  try {
    let offset = session.offset;
    let attempt = 0;
    while (offset < size) {
      handle.offset = offset;
      const length = nextChunkLength(offset, size, session.chunk_bytes);
      const bytes = handle.readBytes(length);

      let status = 0;
      let body: { offset?: number } | null = null;
      try {
        const res = await api.raw(`/api/media/uploads/${session.id}?offset=${offset}`, {
          method: 'PUT',
          body: bytes as unknown as BodyInit,
          headers: { 'content-type': 'application/octet-stream' },
        });
        status = res.status;
        body = (await res.json().catch(() => null)) as { offset?: number } | null;
      } catch {
        status = 0; // the link dropped mid-block
      }

      const verdict = judgeChunk(status, body, length, offset);
      if (verdict.kind === 'ok' || verdict.kind === 'resync') {
        attempt = verdict.kind === 'ok' ? 0 : attempt;
        offset = verdict.offset;
        onProgress?.(offset, size);
        continue;
      }
      if (verdict.kind === 'fatal' || ++attempt >= MAX_ATTEMPTS) {
        // Ask once where it got, so a retry later has the truth; give up now.
        void api.del(`/api/media/uploads/${session.id}`).catch(() => undefined);
        throw new Error('upload_failed');
      }
      await sleep(retryDelayMs(attempt - 1));
      // After a break, the server's offset is the truth, not ours.
      try {
        const st = await api.get<Session>(`/api/media/uploads/${session.id}`);
        offset = st.offset;
      } catch {
        /* still down: the next block's answer will tell */
      }
    }
  } finally {
    handle.close();
  }
  return api.post<MediaObject>(`/api/media/uploads/${session.id}/complete`);
}
