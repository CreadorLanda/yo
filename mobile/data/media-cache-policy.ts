/**
 * Which failed downloads are worth trying again.
 *
 * A download that failed because the network did (no connection, a timeout)
 * says nothing about the file, so it is tried again when the app comes back
 * or the connection returns. One that failed because the file is gone
 * (expired) or cannot be opened (decrypt) will fail the same way again.
 */
export type CacheStateLike = { status: string; reason?: string };

export function dropNetworkFailures<S extends CacheStateLike>(states: Map<string, S>): Map<string, S> | null {
  let changed = false;
  const next = new Map<string, S>();
  for (const [id, s] of states) {
    if (s.status === 'failed' && s.reason === 'network') {
      changed = true;
      continue;
    }
    next.set(id, s);
  }
  return changed ? next : null;
}
