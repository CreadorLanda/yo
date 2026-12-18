import type { CallLogEntry } from '@/data/api/calls';
import { missedIncomingIds } from '@/data/missed-call-state';

/**
 * What is waiting for you from one person (#503), split by where it lives.
 *
 * The chat row shows one number, `total`. Each part is cleared where it is
 * read: messages by opening the chat, stories by watching them, missed calls by
 * opening the call log. Nothing is counted in two parts.
 */
export type PersonCounts = {
  messages: number;
  stories: number;
  calls: number;
  total: number;
};

type StoryLike = { authorId?: string; isViewed: boolean; isOwn?: boolean };

/** Unwatched stories by their author's user id. Your own never count. */
export function unseenStoriesByAuthor(stories: StoryLike[]): Map<string, number> {
  const out = new Map<string, number>();
  for (const s of stories) {
    if (!s.authorId || s.isOwn || s.isViewed) continue;
    out.set(s.authorId, (out.get(s.authorId) ?? 0) + 1);
  }
  return out;
}

/**
 * Missed incoming calls not yet acknowledged, by who called.
 *
 * Group calls are left out: a person's count is about what they sent you, and
 * a ring in a group is the group's.
 */
export function missedCallsByCaller(
  calls: CallLogEntry[],
  acknowledged: Set<string>,
  groupChatIds: Set<string> = new Set(),
): Map<string, number> {
  const missed = new Set(missedIncomingIds(calls));
  const out = new Map<string, number>();
  for (const c of calls) {
    if (!missed.has(c.id) || acknowledged.has(c.id) || groupChatIds.has(c.chat_id)) continue;
    out.set(c.caller_id, (out.get(c.caller_id) ?? 0) + 1);
  }
  return out;
}

export function personCounts(input: {
  messages: number;
  peerUserId?: string;
  isGroup?: boolean;
  isSelf?: boolean;
  stories: Map<string, number>;
  calls: Map<string, number>;
}): PersonCounts {
  const person = !input.isGroup && !input.isSelf && input.peerUserId;
  const stories = person ? (input.stories.get(input.peerUserId as string) ?? 0) : 0;
  const calls = person ? (input.calls.get(input.peerUserId as string) ?? 0) : 0;
  return {
    messages: input.messages,
    stories,
    calls,
    total: input.messages + stories + calls,
  };
}
