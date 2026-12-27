import { loadCachedMessages } from '@/data/db/messages';
import { collapseReactions, mapApiMessage } from '@/data/message-map';
import { linkReplies } from '@/data/reply-link';
import { claimPrefetch, rememberThread, type ReactionEntry } from '@/data/thread-cache';

/** Put what the disk holds of a chat in memory, for its next first frame. */
export async function loadThreadFromDisk(chatId: string, meId: string): Promise<void> {
  const cached = await loadCachedMessages(chatId, 50);
  const reactions: Record<string, ReactionEntry[]> = {};
  for (const m of cached) {
    if (m.reactions?.length) reactions[String(m.id)] = collapseReactions(m.reactions, meId);
  }
  rememberThread(chatId, linkReplies(cached.map((m) => mapApiMessage(m, meId))), reactions);
}

/** Read the chats someone is likely to open next from disk into memory. */
export async function prefetchThreads(chatIds: string[], meId: string): Promise<void> {
  for (const chatId of chatIds) {
    if (!claimPrefetch(chatId)) continue;
    try {
      await loadThreadFromDisk(chatId, meId);
    } catch {
      return; // No database, as on web: the chat reads from the network instead.
    }
  }
}
