import { useSyncExternalStore } from 'react';

import {
  addUnreadMention,
  clearUnreadMentions,
  listChatsWithUnreadMentions,
  wipeUnreadMentions,
} from './db/mentions';

/**
 * Which chats hold a mention of you that you have not read (#385): the @ in
 * the chat list.
 *
 * Fed by what the device decrypts, because nothing else can see a mention:
 * a message push, or the last message in the list. Cleared when the chat is
 * opened, or when the server says the chat has nothing unread any more (it
 * was read on another device). Kept in the encrypted file so a mention that
 * arrived while the app was closed is still marked when it opens.
 */

/** Chat id → when the latest unread mention in it was sent. */
let mentions = new Map<string, string>();
let loaded: Promise<void> | null = null;
const listeners = new Set<() => void>();

function emit() {
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

// Go and JS write timestamps with different fractions; compare instants, not strings.
const ms = (iso: string | undefined) => (iso ? Date.parse(iso) || 0 : 0);

function later(a: string | undefined, b: string): string {
  return a && ms(a) > ms(b) ? a : b;
}

/** Read what was stored. Safe to call more than once; web has no file, so it stays in memory. */
export function bootstrapMentions(): Promise<void> {
  if (!loaded) {
    loaded = listChatsWithUnreadMentions()
      .then((rows) => {
        if (!rows.length) return;
        const next = new Map(mentions);
        for (const [chatId, at] of rows) next.set(chatId, later(next.get(chatId), at));
        mentions = next;
        emit();
      })
      .catch(() => {});
  }
  return loaded;
}

export function recordMention(chatId: string, messageId: number, createdAt: string): void {
  const at = later(mentions.get(chatId), createdAt);
  if (mentions.get(chatId) !== at) {
    mentions = new Map(mentions).set(chatId, at);
    emit();
  }
  addUnreadMention(chatId, messageId, createdAt).catch(() => {});
}

export function clearMentions(chatId: string): void {
  if (mentions.has(chatId)) {
    const next = new Map(mentions);
    next.delete(chatId);
    mentions = next;
    emit();
  }
  clearUnreadMentions(chatId).catch(() => {});
}

/**
 * Drop the @ from chats the server reports as fully read.
 *
 * Only when the list is at least as new as the mention: a list read from the
 * cache can predate a mention that just arrived by push, and its zero unread
 * would wrongly clear it.
 */
export function reconcileMentions(
  chats: { id: string; unread_count: number; last_message?: { created_at: string } }[],
): void {
  for (const chat of chats) {
    const at = mentions.get(chat.id);
    if (at === undefined || chat.unread_count > 0) continue;
    if (ms(chat.last_message?.created_at) >= ms(at)) clearMentions(chat.id);
  }
}

export function useMentionChatIds(): ReadonlyMap<string, string> {
  return useSyncExternalStore(subscribe, () => mentions, () => mentions);
}

export function resetMentionStore(): void {
  mentions = new Map();
  loaded = null;
  emit();
  wipeUnreadMentions().catch(() => {});
}
