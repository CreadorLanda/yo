/**
 * One list out of two sources (#547): what the server recorded, and the
 * group mentions this device found in decrypted text. Pure, for tests.
 */
import type { ActivityTarget } from '@/data/activity-route';
import type { ActivityItemDTO } from '@/data/api/activity';
import type { MentionActivityRow } from '@/data/db/activity';

export type ActivityEntry = {
  key: string;
  createdAt: string;
  read: boolean;
  /** Who did it: a person, or the channel for its own posts and lives. */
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
    where: !channel && it.channel_title ? it.channel_title : '',
    preview: it.preview,
    target: {
      kind: it.kind,
      story_id: it.story_id,
      channel_id: it.channel_id,
      post_id: it.post_id,
      live_id: it.live_id,
      collab_id: it.collab_id,
    },
    server: it.id,
  };
}

export function fromLocal(row: MentionActivityRow): ActivityEntry {
  return {
    key: `l${row.chatId}:${row.messageId}`,
    createdAt: row.createdAt,
    read: row.read,
    name: row.senderName,
    avatarUri: '',
    avatarSeed: row.senderName || row.chatId,
    where: row.chatTitle,
    preview: row.snippet,
    target: { kind: 'group_mention', chat_id: row.chatId, message_id: row.messageId },
    local: { chatId: row.chatId, messageId: row.messageId },
  };
}

/** Newest first. Equal times keep server entries first, for a stable list. */
export function mergeActivity(server: ActivityEntry[], local: ActivityEntry[]): ActivityEntry[] {
  return [...server, ...local].sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
}
