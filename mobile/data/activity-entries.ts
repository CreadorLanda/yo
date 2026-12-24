/**
 * One list out of two sources (#547): what the server recorded, and the
 * group mentions this device found in decrypted text. Pure, for tests.
 */
import { isImpersonal, type ActivityTarget } from '@/data/activity-route';
import type { ActivityItemDTO } from '@/data/api/activity';
import type { MessageDTO } from '@/data/api/messages';
import type { MentionActivityRow } from '@/data/db/activity';
import { textOfBody } from '@/data/link-preview';
import { mentionsMe } from '@/data/mentions';

export type ActivityEntry = {
  key: string;
  createdAt: string;
  read: boolean;
  /**
   * Who did it: a person, or the channel for its own posts and lives. Empty
   * when it was nobody in particular, and the line speaks for itself.
   */
  name: string;
  avatarUri: string;
  /** Seed for the initials avatar. */
  avatarSeed: string;
  /** Where it happened, when that is worth saying (a group, a channel). */
  where: string;
  preview: string;
  target: ActivityTarget;
  server?: number;
  local?: { chatId: string; messageId: number };
};

export function fromServer(it: ActivityItemDTO, anonymous: string): ActivityEntry {
  const channel = it.kind === 'channel_post' || it.kind === 'channel_live';
  const name = channel
    ? it.channel_title ?? ''
    : isImpersonal(it.kind)
      ? ''
      : it.actor
      ? it.actor.name || `@${it.actor.username}`
      : anonymous;
  return {
    key: `s${it.id}`,
    createdAt: it.created_at,
    read: it.read,
    name,
    avatarUri: channel ? it.channel_avatar ?? '' : it.actor?.avatar_url ?? '',
    avatarSeed: channel ? it.channel_id ?? name : it.actor?.id ?? name,
    where: channel ? '' : it.channel_title || it.chat_title || '',
    preview: it.preview,
    target: {
      kind: it.kind,
      story_id: it.story_id,
      channel_id: it.channel_id,
      post_id: it.post_id,
      live_id: it.live_id,
      collab_id: it.collab_id,
      chat_id: it.chat_id,
      conversation_id: it.conversation_id,
      table_id: it.table_id,
      detail: it.detail,
    },
    server: it.id,
  };
}

/** A mention found in the chat list has no sender's name: the group stands for it. */
export function fromLocal(row: MentionActivityRow): ActivityEntry {
  return {
    key: `l${row.chatId}:${row.messageId}`,
    createdAt: row.createdAt,
    read: row.read,
    name: row.senderName || row.chatTitle,
    avatarUri: '',
    avatarSeed: row.senderName || row.chatId,
    where: row.senderName ? row.chatTitle : '',
    preview: row.snippet,
    target: { kind: 'group_mention', chat_id: row.chatId, message_id: row.messageId },
    local: { chatId: row.chatId, messageId: row.messageId },
  };
}

/** The server forgets its entries after this long, and so does a chat's history here. */
const KEEP_MS = 90 * 24 * 60 * 60 * 1000;

/**
 * The mentions of me in a page of a group's messages, already decrypted. A
 * message that disappears is left out: an entry would outlive it.
 */
export function mentionsInPage(
  chat: { id: string; title: string },
  page: { dto: MessageDTO; body: string }[],
  me: { id: string; username?: string | null },
  now = Date.now(),
): Omit<MentionActivityRow, 'read'>[] {
  const out: Omit<MentionActivityRow, 'read'>[] = [];
  for (const { dto, body } of page) {
    if (!dto.id || dto.sender_id === me.id || dto.deleted_at || dto.expires_at || dto.view_limit) continue;
    if ((dto.message_type ?? 'text') !== 'text' || now - Date.parse(dto.created_at) > KEEP_MS) continue;
    const text = textOfBody(body);
    if (!mentionsMe(text, me.username, { group: true })) continue;
    out.push({
      chatId: chat.id,
      messageId: dto.id,
      senderName: dto.sender_name ?? '',
      chatTitle: chat.title,
      snippet: text,
      createdAt: dto.created_at,
    });
  }
  return out;
}

/** Newest first. Equal times keep server entries first, for a stable list. */
export function mergeActivity(server: ActivityEntry[], local: ActivityEntry[]): ActivityEntry[] {
  return [...server, ...local].sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
}
