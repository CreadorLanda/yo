import type { CallLogEntry } from '@/data/api/calls';
import { missedIncomingIds } from '@/data/missed-call-state';

/**
 * One count per person (#503).
 *
 * What is waiting for you from someone used to be spread over three places: the
 * chat badge for their messages, a ring on their story, a badge on the calls
 * tab for the calls they missed. Here the three are added up per person, kept
 * apart so opening one only clears its own part, and counted once: the person's
 * stories and calls go on their direct chat and nowhere else. A chat shows its
 * messages and its calls, so opening it clears both.
 *
 * Pure: callers pass what the stores hold.
 */
export type PersonCounts = {
  messages: number;
  stories: number;
  calls: number;
  total: number;
};

type ChatLike = { id: string; peerUserId?: string; unreadCount: number; isGroup: boolean; isSelf: boolean };

/** Stories from each author that you have not viewed yet (your own do not count). */
export function unseenStoriesByAuthor(
  stories: { authorId?: string; isViewed: boolean; isOwn?: boolean }[],
): Record<string, number> {
  const out: Record<string, number> = {};
  for (const s of stories) {
    if (!s.authorId || s.isViewed || s.isOwn) continue;
    out[s.authorId] = (out[s.authorId] ?? 0) + 1;
  }
  return out;
}

/** Missed incoming calls you have not seen yet, by who called. */
export function missedCallsByCaller(calls: CallLogEntry[], acknowledged: Set<string>): Record<string, number> {
  const unread = new Set(missedIncomingIds(calls).filter((id) => !acknowledged.has(id)));
  const out: Record<string, number> = {};
  for (const c of calls) {
    if (!unread.has(c.id) || !c.caller_id) continue;
    out[c.caller_id] = (out[c.caller_id] ?? 0) + 1;
  }
  return out;
}

const none = (messages: number): PersonCounts => ({ messages, stories: 0, calls: 0, total: messages });

/** The combined count of every chat, by chat id. */
export function personCountsByChat(
  chats: ChatLike[],
  unseenStories: Record<string, number>,
  missedCalls: Record<string, number>,
): Record<string, PersonCounts> {
  const out: Record<string, PersonCounts> = {};
  const counted = new Set<string>();
  for (const c of chats) {
    const person = c.peerUserId;
    // A group or your own notes are not a person; and a person's stories and
    // calls are added to one chat only, even if two rows ever point at them.
    if (c.isGroup || c.isSelf || !person || counted.has(person)) {
      out[c.id] = none(c.unreadCount);
      continue;
    }
    counted.add(person);
    const stories = unseenStories[person] ?? 0;
    const calls = missedCalls[person] ?? 0;
    out[c.id] = { messages: c.unreadCount, stories, calls, total: c.unreadCount + stories + calls };
  }
  return out;
}

/** i18n keys for the parts that are not zero, with their numbers. */
export function countParts(c: PersonCounts): { key: string; n: number }[] {
  const parts: { key: string; n: number }[] = [];
  if (c.messages > 0) parts.push({ key: c.messages === 1 ? 'chats.count_message_one' : 'chats.count_message_other', n: c.messages });
  if (c.stories > 0) parts.push({ key: c.stories === 1 ? 'chats.count_story_one' : 'chats.count_story_other', n: c.stories });
  if (c.calls > 0) parts.push({ key: c.calls === 1 ? 'chats.count_call_one' : 'chats.count_call_other', n: c.calls });
  return parts;
}
