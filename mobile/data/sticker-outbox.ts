import { Directory, File, Paths } from 'expo-file-system';
import { useSyncExternalStore } from 'react';
import { AppState } from 'react-native';

import { uploadMedia } from './api/media';
import { getCurrentUser } from './auth-store';
import { saveSticker } from './api/stickers';
import {
  dueForUpload,
  enqueue,
  parsePending,
  queueFileName,
  pendingSummary,
  recordFailure,
  remove,
  resetAttempts,
  withMedia,
  isRetryable,
  type PendingSticker,
} from './sticker-outbox-model';

/**
 * The stickers waiting to be uploaded. The rules are in sticker-outbox-model;
 * this is the file storage, the flush and the subscription the screen reads.
 *
 * The finished file lives in the app's own storage (not the cache, which the
 * system empties) together with a small list, so a sticker made offline is
 * still there after the app is closed.
 */

const dir = () => new Directory(Paths.document, 'sticker-outbox');
const listFile = () => {
  const name = queueFileName(getCurrentUser()?.id);
  return name ? new File(dir(), name) : null;
};

let pending: PendingSticker[] = [];
let loadedFor: string | null = null;
let flushing = false;
let watching = false;
const listeners = new Set<() => void>();
let summary = pendingSummary(pending);

function emit() {
  summary = pendingSummary(pending);
  listeners.forEach((l) => l());
}

function persist() {
  try {
    const file = listFile();
    if (!file) return;
    if (!dir().exists) dir().create({ intermediates: true });
    file.create({ overwrite: true });
    file.write(JSON.stringify(pending));
  } catch {
    /* the in-memory list still works for this session */
  }
}

/** Reads the signed-in account's list; a different account gets its own, empty or not. */
function load() {
  const who = getCurrentUser()?.id ?? null;
  if (loadedFor === who) return;
  loadedFor = who;
  try {
    const file = listFile();
    pending = file && file.exists ? parsePending(file.textSync()) : [];
  } catch {
    pending = [];
  }
  emit();
}

function deleteFile(uri: string) {
  try {
    const f = new File(uri);
    if (f.exists) f.delete();
  } catch {
    /* already gone */
  }
}

/** Keep a finished sticker for upload, and try to send the queue now. */
export async function queueSticker(prepared: { uri: string }): Promise<void> {
  load();
  if (!dir().exists) dir().create({ intermediates: true });
  const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const target = new File(dir(), `${id}.webp`);
  new File(prepared.uri).copy(target);
  pending = enqueue(pending, { id, fileUri: target.uri, mime: 'image/webp', createdAt: Date.now() });
  persist();
  emit();
}

/** Upload what is waiting, oldest first. Stops at the first sticker that cannot go, since the rest cannot either. */
export async function flushStickerOutbox(onUploaded?: () => Promise<unknown>): Promise<void> {
  load();
  // Nobody signed in: nothing may go up, whatever is on disk.
  if (!getCurrentUser() || flushing) return;
  flushing = true;
  let uploaded = 0;
  try {
    for (const item of dueForUpload(pending)) {
      try {
        // Uploaded before and only the save failed: send nothing again.
        let mediaId = item.mediaId;
        if (!mediaId) {
          const media = await uploadMedia({ uri: item.fileUri, name: `sticker-${item.id}.webp`, mimeType: item.mime });
          mediaId = media.id;
          pending = withMedia(pending, item.id, mediaId);
          persist();
        }
        await saveSticker({ media_id: mediaId });
        deleteFile(item.fileUri);
        pending = remove(pending, item.id);
        uploaded += 1;
        persist();
        emit();
      } catch (err) {
        pending = recordFailure(pending, item.id, err as { status?: number });
        persist();
        emit();
        // Offline or the server busy: the next one would fail the same way.
        if (isRetryable(err as { status?: number })) break;
      }
    }
  } finally {
    flushing = false;
  }
  if (uploaded > 0) await onUploaded?.();
}

/** The person asked to try the stuck ones again. */
export function retryStickerOutbox(onUploaded?: () => Promise<unknown>): Promise<void> {
  load();
  pending = resetAttempts(pending);
  persist();
  emit();
  return flushStickerOutbox(onUploaded);
}

/** Drop a waiting or refused sticker and its file. */
export function discardPendingSticker(id: string): void {
  load();
  const item = pending.find((p) => p.id === id);
  if (item) deleteFile(item.fileUri);
  pending = remove(pending, id);
  persist();
  emit();
}

/** Try the queue whenever the app comes to the front. Safe to call more than once. */
export function watchStickerOutbox(onUploaded?: () => Promise<unknown>): void {
  load();
  if (watching) return;
  watching = true;
  AppState.addEventListener('change', (state) => {
    if (state === 'active') void flushStickerOutbox(onUploaded);
  });
}

export function useStickerOutboxSummary() {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => summary,
  );
}

export function pendingStickers(): readonly PendingSticker[] {
  load();
  return pending;
}
