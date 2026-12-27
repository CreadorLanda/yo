import { putMessageCard } from '@/data/api/messages';
import { ApiError } from '@/data/api/client';
import { invalidateGroupEpoch } from '@/data/crypto';
import { saveLateCard } from '@/data/db/messages';
import { decodeTextBody, encodeTextBody, firstLink, type LinkPreview } from '@/data/link-preview';
import { fetchLinkPreview, readyPreview } from '@/data/link-preview-fetch';
import { isDefinitiveFailure, retryDelayMs } from '@/data/outbox-policy';

/**
 * The link card of a message that went without it.
 *
 * A message never waits for a page. It goes at once and says that its card is
 * on the way; the sender's phone finishes reading the page, seals the same
 * message with the card in it, and the server puts it in the first one's place
 * without calling it an edit. The people who got the message still never touch
 * the page (#353).
 */

type Seal = (chatId: string, text: string) => Promise<string>;
type Listener = (messageId: string, card: LinkPreview | null) => void;

/** The server takes a card for this long after the message. */
export const CARD_TAKEN_MS = 24 * 3_600_000;
const TRIES = 4;

const listeners = new Map<string, Set<Listener>>();
/** Being made, or tried already since the app opened: a page without a card is not read at every visit. */
const asked = new Set<string>();

/** Hear about each card of this chat's messages: the card, or null when the page has none. */
export function onLinkCard(chatId: string, listener: Listener): () => void {
  const set = listeners.get(chatId) ?? new Set();
  listeners.set(chatId, set.add(listener));
  return () => {
    set.delete(listener);
    if (set.size === 0) listeners.delete(chatId);
  };
}

/** The same body with its card, when the card got ready while the message waited to go. */
export function withReadyCard(body: string): string {
  const { text, waits, story, replies, mod, quoted } = decodeTextBody(body);
  const card = waits ? readyPreview(firstLink(text)!) : undefined;
  return card ? encodeTextBody(text, card, story, replies, undefined, undefined, mod, quoted) : body;
}

/** Make the card of a message that is on the server, and add it. Does nothing for one that waits for none. */
export async function addLinkCard(chatId: string, messageId: number, body: string, seal: Seal): Promise<void> {
  const { text, waits, story, replies, mod, quoted } = decodeTextBody(body);
  const key = `${chatId}/${messageId}`;
  if (!waits || asked.has(key)) return;
  asked.add(key);
  const card = await fetchLinkPreview(firstLink(text)!);
  listeners.get(chatId)?.forEach((l) => l(String(messageId), card));
  // Sent without a card too: whoever got the message stops waiting for one.
  const whole = encodeTextBody(text, card, story, replies, undefined, undefined, mod, quoted);
  if (await put(chatId, messageId, whole, seal)) await saveLateCard(messageId, whole).catch(() => {});
  // Not there for lack of a connection: the next visit to the chat tries again.
  else asked.delete(key);
}

/** Whether the matter is settled: added, or refused for good. */
async function put(chatId: string, messageId: number, whole: string, seal: Seal): Promise<boolean> {
  for (let attempt = 1; attempt <= TRIES; attempt++) {
    try {
      await putMessageCard(chatId, messageId, await seal(chatId, whole));
      return true;
    } catch (err) {
      // The group changed hands meanwhile: sealed again, for who is in it now.
      const stale = err instanceof ApiError && (err.code === 'stale_group_epoch' || err.code === 'stale_key_epoch');
      if (stale) invalidateGroupEpoch(chatId);
      // Edited, deleted or given a card meanwhile. What is there now is right.
      else if (isDefinitiveFailure(err)) return true;
      if (attempt < TRIES) await new Promise((r) => setTimeout(r, stale ? 0 : retryDelayMs(attempt)));
    }
  }
  return false;
}

/** Signed out: what was asked for belongs to the account that left. */
export function resetLinkCards(): void {
  asked.clear();
}
