/**
 * One upload for every chat that gets the same file.
 *
 * Each chat has its own message in the outbox, so a photo sent to five would
 * go up five times. A forwarded message already lets several chats read one
 * file; here the first to ask uploads it and the others wait for that. Only in
 * memory: after a restart the ones still waiting upload their own copy.
 */
const uploads = new Map<string, Promise<unknown>>();

export function uploadOnce<T>(key: string | undefined, upload: () => Promise<T>): Promise<T> {
  if (!key) return upload();
  const going = uploads.get(key) as Promise<T> | undefined;
  if (going) return going;
  const mine = upload();
  uploads.set(key, mine);
  // It failed for the ones waiting too, and the next attempt starts again.
  mine.catch(() => uploads.delete(key));
  return mine;
}

export function forgetSharedUploads(): void {
  uploads.clear();
}
