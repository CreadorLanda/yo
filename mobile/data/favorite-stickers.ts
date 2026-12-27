import { removeSticker, saveSticker, type StickerDTO } from './api/stickers';
import { readFileBytes } from './file-bytes';
import type { MediaKey } from './crypto/media-crypto';
import { ensureLocal, mediaIdFromURL } from './media-cache';
import { currentStickerPacks, dropSticker, putStickerPack, refreshStickerPacks } from './sticker-store';

/**
 * Whether a sticker of a conversation is among the favorites already.
 *
 * One that somebody sends is another file on the server than the copy that was kept of it, even when it is the very same
 * sticker, so its address says nothing. What is in the file does.
 */
type Sent = { uri: string; key?: MediaKey | null };

const favorites = (): StickerDTO[] => currentStickerPacks().find((p) => p.is_favorites)?.stickers ?? [];

/** Files that were compared and are the same: that of the conversation, and that of the favorite. */
const known = new Map<string, string>();
const read = new Map<string, Promise<Uint8Array | null>>();
const AT_ONCE = 4;

function bytesOf(mediaId: string, key?: Sent['key']): Promise<Uint8Array | null> {
  const before = read.get(mediaId);
  if (before) return before;
  const now = (async () => {
    try {
      const file = await ensureLocal(mediaId, { key, mime: 'image/webp' });
      return file ? await readFileBytes(file) : null;
    } catch {
      return null;
    }
  })();
  read.set(mediaId, now);
  // Kept for as long as one menu is open, and not for good: they are whole pictures.
  void now.then(() => setTimeout(() => read.delete(mediaId), 30_000));
  return now;
}

export function sameBytes(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
  return true;
}

/** The favorite that this sticker is, or null. A file that cannot be read is not the same as any. */
export async function favoriteOf(sent: Sent): Promise<StickerDTO | null> {
  const id = mediaIdFromURL(sent.uri);
  if (!id) return null;
  const all = favorites();
  const at = known.get(id) ?? id;
  const hit = all.find((s) => s.media_id === at);
  if (hit) return hit;
  const mine = await bytesOf(id, sent.key);
  if (!mine) return null;
  for (let i = 0; i < all.length; i += AT_ONCE) {
    const some = all.slice(i, i + AT_ONCE);
    const files = await Promise.all(some.map((s) => bytesOf(s.media_id)));
    const same = files.findIndex((f) => f !== null && sameBytes(f, mine));
    if (same >= 0) {
      known.set(id, some[same].media_id);
      return some[same];
    }
  }
  return null;
}

/** Puts one that was sent among the favorites. The answer has them all, so it is there at once. */
export async function addFavorite(mediaId: string, audioId?: string | null): Promise<void> {
  const had = new Set(favorites().map((s) => s.media_id));
  const pack = await saveSticker({ media_id: mediaId, ...(audioId ? { audio_media_id: audioId } : {}) });
  const added = pack.stickers?.find((s) => !had.has(s.media_id));
  if (added) known.set(mediaId, added.media_id);
  putStickerPack(pack);
}

/** Out of the favorites, on the screen first. */
export async function removeFavorite(sticker: StickerDTO): Promise<void> {
  dropSticker(sticker.id);
  try {
    await removeSticker(sticker.id);
  } finally {
    await refreshStickerPacks();
  }
}
