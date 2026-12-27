import { mediaFileURL } from '@/data/api/media';
import { saveSticker } from '@/data/api/stickers';
import { appAlert } from '@/data/dialog-store';
import { readFileBytes } from '@/data/file-bytes';
import { ensureLocal, mediaIdFromURL } from '@/data/media-cache';
import type { MessageAttachment } from '@/data/mock';
import { StickerPrepareError } from '@/data/sticker-from-image';
import { planSticker, rejectKey } from '@/data/sticker-intake';
import { createStickerFromFile } from '@/data/sticker-store';
import { showToast } from '@/data/toast-store';
import { t } from '@/i18n';

type Sticker = Extract<MessageAttachment, { kind: 'sticker' }>;

/** Those kept since the app opened: where each was, and the file it became. */
const kept = new Map<string, string>();

/** Where a sticker is among the person's own. One that was imported has another file there. */
export const keptStickerURL = (uri: string): string => kept.get(uri) ?? uri;

class Refused extends Error {}

/**
 * Keeps a sticker of an imported conversation (#771) with the person's own.
 *
 * The one in the conversation is sealed with the importer's key, and goes when
 * the import is deleted. So it is opened here and a copy goes up, as with one
 * made on this phone. WhatsApp's is already right, and keeps its movement.
 */
export async function keepImportedSticker(sticker: Sticker): Promise<void> {
  try {
    const id = mediaIdFromURL(sticker.uri);
    const file = id ? await ensureLocal(id, { key: sticker.key, mime: 'image/webp' }) : sticker.uri;
    if (!file) throw new Error('not_here');
    const plan = planSticker(await readFileBytes(file));
    if (plan.action === 'reject') throw new Refused(plan.reason);
    const result = await createStickerFromFile(file, plan, async (mediaId) => {
      await saveSticker({ media_id: mediaId });
      kept.set(sticker.uri, mediaFileURL(mediaId));
    });
    showToast(t(result === 'queued' ? 'stickers.saved_offline' : 'stickers.saved'));
  } catch (err) {
    appAlert(
      t('chats.action_failed_title'),
      t(
        err instanceof Refused
          ? (rejectKey(err.message) as Parameters<typeof t>[0])
          : err instanceof StickerPrepareError
            ? (`stickers.create_failed_${err.reason}` as Parameters<typeof t>[0])
            : 'stickers.create_failed_upload',
      ),
    );
  }
}
