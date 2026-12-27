import { File } from 'expo-file-system';

import { api } from '@/data/api/client';
import type { MediaObject, UploadOpts } from '@/data/api/media';
import { MAX_ATTEMPTS, judgeChunk, nextChunkLength, passes, retryDelayMs, shouldResume, turns } from '@/data/resumable-plan';

/**
 * Send a large local file in blocks, continuing after any break (#535).
 *
 * Returns null when the server has no such endpoint (an older server), so the
 * caller falls back to the single request it always used.
 */
type Session = { id: string; offset: number; size_bytes: number; chunk_bytes: number };

/**
 * A long video goes out as several stories at once, and the server only lets
 * a person have a few uploads open: the rest wait here for their turn.
 */
const inTurn = turns(2);

/**
 * Uploads given up on that the server has not been told about, because the
 * link that broke them was still down. Each one left there counts against
 * the person until it does.
 */
const leftovers = new Set<string>();

const statusOf = (e: unknown) => (e as { status?: number } | null)?.status ?? 0;

async function cancel(id: string): Promise<void> {
  leftovers.add(id);
  try {
    await api.del(`/api/media/uploads/${id}`);
    leftovers.delete(id);
  } catch (e) {
    if (statusOf(e) === 404) leftovers.delete(id);
  }
}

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

export function uploadResumable(
  opts: UploadOpts & { name: string; type: string },
  size: number,
  onProgress?: (sent: number, total: number) => void,
): Promise<MediaObject | null> {
  return inTurn(async () => {
    await Promise.all([...leftovers].map(cancel));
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
      const status = statusOf(e);
      // 429: uploads left open by an app that was closed halfway. In one
      // request the file needs no place among them.
      if (status === 404 || status === 405 || status === 429) return null;
      throw e;
    }
    try {
      await sendBlocks(opts.uri, size, session, onProgress);
      return await finish(session.id);
    } catch (e) {
      void cancel(session.id);
      throw e;
    }
  });
}

async function sendBlocks(
  uri: string,
  size: number,
  session: Session,
  onProgress?: (sent: number, total: number) => void,
): Promise<void> {
  const handle = new File(uri).open();
  try {
    let offset = session.offset;
    let attempt = 0;
    /** Where the server is; only getting further makes up for a failure. */
    const goTo = (next: number) => {
      if (next > offset) attempt = 0;
      offset = next;
    };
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
      if ((verdict.kind === 'ok' || verdict.kind === 'resync') && verdict.offset !== offset) {
        goTo(verdict.offset);
        onProgress?.(offset, size);
        continue;
      }
      if (verdict.kind === 'fatal' || ++attempt >= MAX_ATTEMPTS) throw new Error('upload_failed');
      await sleep(retryDelayMs(attempt - 1));
      // After a break, the server's offset is the truth, not ours.
      try {
        goTo((await api.get<Session>(`/api/media/uploads/${session.id}`)).offset);
      } catch {
        /* still down: the next block's answer will tell */
      }
    }
  } finally {
    handle.close();
  }
}

/** The whole file is there: a break now is no reason to send it again. */
async function finish(id: string): Promise<MediaObject> {
  for (let attempt = 0; ; attempt++) {
    try {
      return await api.post<MediaObject>(`/api/media/uploads/${id}/complete`);
    } catch (e) {
      if (!passes(statusOf(e)) || attempt + 1 >= MAX_ATTEMPTS) throw e;
      await sleep(retryDelayMs(attempt));
    }
  }
}
