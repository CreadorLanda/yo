import { listMessages, postReceipts, type ChatDTO, type MessageDTO } from '@/data/api/messages';
import { getCurrentUser } from '@/data/auth-store';
import { isRevealed } from '@/data/chat-lock';
import { bootstrapChatPrefs, getChatPrefs } from '@/data/chat-prefs';
import { getCachedChat, hydrateChats } from '@/data/chat-store';
import { loadCachedMessages, loadHeldRange, noteRead, saveCachedMessages, trimCachedChat } from '@/data/db/messages';
import { noteDelivered } from '@/data/delivery-ack';
import { decryptMessageContent } from '@/data/message-map';
import { fetchMissed, isUnopenedBody } from '@/data/message-sync';
import { getOpenChat } from '@/data/notification-builder';
import { loadThreadFromDisk } from '@/data/thread-prefetch';

/**
 * Brings a conversation up to date on this phone before anyone opens it.
 *
 * A push decrypted its message to show the notification and then forgot it,
 * and a refreshed list only learned that something was unread. So the chat
 * opened on its old history, and the message already read in the notification
 * came in later, after a request and a second decrypt.
 *
 * What is stored is the server's own message, not the push: a push does not
 * say whether it is a photo, a reply or view-once. Nothing here marks a
 * message read; only opening the chat does.
 */

const PAGE = 50;
/** Unread chats brought up to date per pass: the ones about to be opened. */
const MAX_CHATS = 12;

const listeners = new Set<(chatId: string) => void>();

/** Told when a chat gained messages on disk, for a screen already showing it. */
export function onThreadSynced(fn: (chatId: string) => void): () => void {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

type Run = { promise: Promise<void>; again: boolean };
const running = new Map<string, Run>();

/**
 * Fetch, decrypt and store what this phone is missing of a chat. A call made
 * during a run repeats it, because that run may have read the server before
 * the message the call is about. Rejects when offline.
 */
export function syncThread(chatId: string): Promise<void> {
  const current = running.get(chatId);
  if (current) {
    current.again = true;
    return current.promise;
  }
  const run: Run = { promise: Promise.resolve(), again: false };
  running.set(chatId, run);
  run.promise = (async () => {
    try {
      do {
        run.again = false;
        await syncOnce(chatId);
      } while (run.again);
    } finally {
      running.delete(chatId);
    }
  })();
  return run.promise;
}

async function syncOnce(chatId: string): Promise<void> {
  const me = getCurrentUser()?.id;
  // The chat on screen has its own socket and does this itself.
  if (!me || getOpenChat() === chatId) return;
  // Not known to be unlocked: not done, so whoever asked can try again.
  if (!(await bootstrapChatPrefs())) throw new Error('chat_prefs_unavailable');
  if (getChatPrefs(chatId).locked && !isRevealed(chatId)) return;
  if (!getCachedChat(chatId)) await hydrateChats();
  const peerId = getCachedChat(chatId)?.peer_user_id;

  // From where nothing is missing, which is not the newest one on disk: that may be
  // our own, sent before what we missed was asked for.
  const held = await loadHeldRange(chatId);
  const since = held?.to ?? (await loadCachedMessages(chatId, 1))[0]?.id ?? 0;
  const missed = await fetchMissed((after) => listMessages(chatId, PAGE, undefined, after), since, PAGE);
  if (missed.length === 0) return;

  // One at a time, oldest first: the first envelope may carry the handshake
  // that the rest need.
  const opened: { dto: MessageDTO; body: string }[] = [];
  for (const dto of missed) {
    // History: the notification of this message may have opened it already.
    const body = await decryptMessageContent(dto, me, peerId, { history: true });
    // Our own, sealed here: the outbox may hold its real text, so it is not
    // written over with a placeholder.
    if (dto.sender_id === me && isUnopenedBody(body)) continue;
    opened.push({ dto, body });
  }
  // Signed out meanwhile: this history belongs to the account that left.
  if (getCurrentUser()?.id !== me) return;
  await saveCachedMessages(chatId, opened);
  // Oldest first. Without anything held it was the newest page, and that may be all there is.
  await noteRead(chatId, { from: since || (missed.length < PAGE ? 0 : missed[0].id), to: missed[missed.length - 1].id });
  trimCachedChat(chatId).catch(() => {});

  // The chat acknowledges only what is not on disk yet, so it is done here.
  const inbound = missed.filter((m) => m.sender_id !== me && !m.deleted_at).map((m) => m.id);
  if (inbound.length > 0) {
    noteDelivered(chatId, inbound);
    postReceipts(chatId, inbound, 'delivered').catch(() => {});
  }

  await loadThreadFromDisk(chatId, me);
  listeners.forEach((fn) => fn(chatId));
}

/** The newest message each chat was last synced for, so a redraw costs nothing. */
const syncedTo = new Map<string, string>();

/** Which message is the last one. A server that does not name it says when it was. */
const lastOf = (c: ChatDTO): string => String(c.last_message?.id ?? c.last_message?.created_at ?? '');

/** Bring the unread chats of the list up to date, one after the other. */
export async function syncUnreadThreads(chats: ChatDTO[]): Promise<void> {
  const unread = chats.filter((c) => c.unread_count > 0 && lastOf(c)).slice(0, MAX_CHATS);
  for (const c of unread) {
    const last = lastOf(c);
    const before = syncedTo.get(c.id);
    if (before === last || getOpenChat() === c.id) continue;
    syncedTo.set(c.id, last);
    try {
      await syncThread(c.id);
    } catch {
      // Offline, or no database: the next refresh of the list tries again.
      if (before === undefined) syncedTo.delete(c.id);
      else syncedTo.set(c.id, before);
      return;
    }
  }
}

export function resetThreadSync(): void {
  syncedTo.clear();
}
