import { ApiError } from '@/data/api/client';
import { mediaFileURL, uploadEncryptedMedia } from '@/data/api/media';
import { E2EEUnavailable } from '@/data/crypto';
import { forwardBody, type Forwarded } from '@/data/forward-body';
import { ensureLocal, mediaIdFromURL } from '@/data/media-cache';
import type { Message } from '@/data/mock';

/** Seals what goes for its chat and hands it to the server. */
type Send = (chatId: string, message: Message, out: Forwarded) => Promise<unknown>;

/**
 * The same file, sent to the server again: it keeps each one for a while only,
 * and this phone may still have what is no longer there. Null when it has not.
 */
async function again(m: Message): Promise<Forwarded | null> {
  const doc = m.attachment?.kind === 'document' ? m.attachment : null;
  const { url, key, mime } = doc ?? { url: m.media?.uri, key: m.media?.key, mime: m.media?.mime };
  const id = url && mediaIdFromURL(url);
  const uri = id ? await ensureLocal(id, { key, mime }) : null;
  if (!uri) return null;
  const { width, height, durationSec } = m.media ?? {};
  const up = await uploadEncryptedMedia({ uri, name: doc?.name, mimeType: mime, width, height, durationMs: durationSec && durationSec * 1000 });
  const now = mediaFileURL(up.object.url);
  return forwardBody(doc ? { ...m, attachment: { ...doc, url: now, key: up.key } } : { ...m, media: { ...m.media!, uri: now, key: up.key } });
}

/**
 * Forwards messages to chats. One that cannot go is counted and does not hold
 * back the others: stopping there left the rest unsent, and trying again sent
 * twice what had already gone. `blocked` is why a chat could not be sealed.
 */
export async function forwardAll(messages: Message[], chatIds: string[], send: Send): Promise<{ failed: number; blocked: unknown }> {
  const bodies = new Map(messages.map((m) => [m, forwardBody(m)]));
  let failed = 0;
  let blocked: unknown = null;
  for (const chatId of chatIds) {
    for (const m of messages) {
      try {
        const out = bodies.get(m);
        if (!out) throw new Error('not_forwardable');
        try {
          await send(chatId, m, out);
        } catch (err) {
          const fresh = err instanceof ApiError && err.code === 'invalid_media_reference' ? await again(m) : null;
          if (!fresh) throw err;
          bodies.set(m, fresh);
          await send(chatId, m, fresh);
        }
      } catch (err) {
        if (err instanceof E2EEUnavailable) {
          // Nothing leaves in the clear, so nothing else goes to this one.
          blocked = err;
          break;
        }
        failed++;
      }
    }
  }
  return { failed, blocked };
}
