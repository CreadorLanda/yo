/**
 * The rules of a resumable upload (#535), apart from the network so they are
 * tested without one.
 *
 * The file goes in blocks at an exact offset. After any break the client
 * asks the server how far it got and continues from there, so a loss at
 * ninety percent costs one block, not the file.
 */

/** Files at or below this go in one request as before: the overhead is not worth it. */
export const RESUMABLE_FROM_BYTES = 6 * 1024 * 1024;
export const MAX_ATTEMPTS = 6;

/** Only a local file can be read in blocks; a `content://` one goes in one request. */
export function shouldResume(uri: string, sizeBytes: number | null): boolean {
  if (!uri.startsWith('file://')) return false;
  return sizeBytes != null && sizeBytes > RESUMABLE_FROM_BYTES;
}

/** How many bytes the next block carries. */
export function nextChunkLength(offset: number, size: number, chunkBytes: number): number {
  return Math.max(0, Math.min(chunkBytes, size - offset));
}

/** What to do with the answer to one block. */
export type ChunkVerdict =
  | { kind: 'ok'; offset: number }
  | { kind: 'resync'; offset: number }
  | { kind: 'retry' }
  | { kind: 'fatal' };

export function judgeChunk(status: number, body: { offset?: number } | null, sent: number, from: number): ChunkVerdict {
  if (status >= 200 && status < 300) return { kind: 'ok', offset: body?.offset ?? from + sent };
  // The server is somewhere else than we thought (a block that arrived but
  // whose answer was lost, or a block from another try): go where it says.
  if (status === 409 && typeof body?.offset === 'number') return { kind: 'resync', offset: body.offset };
  // A block cut short in transit keeps what arrived: continue from there.
  if (status === 400 && typeof body?.offset === 'number') return { kind: 'resync', offset: body.offset };
  if (status === 0 || status === 408 || status === 429 || status >= 500) return { kind: 'retry' };
  return { kind: 'fatal' };
}

/** Seconds-ish backoff in ms: 0.5, 1, 2, 4, 8, 8… */
export function retryDelayMs(attempt: number): number {
  return Math.min(8000, 500 * 2 ** Math.max(0, attempt));
}
