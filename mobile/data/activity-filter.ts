import type { ActivityKind } from '@/data/activity-route';
import type { ServerActivityKind } from '@/data/api/activity';
import { kindsOfTopics } from '@/data/notif-topics';

/** What the activity tab can be narrowed to, in the order it is offered. */
export const ACTIVITY_FILTERS = [
  'all', 'unread', 'mentions', 'stories', 'posts', 'channels', 'calls', 'lives', 'games', 'apps', 'chats', 'security',
] as const;
export type ActivityFilter = (typeof ACTIVITY_FILTERS)[number];
type Group = Exclude<ActivityFilter, 'all' | 'unread'>;

/** One made by the person: a name, and which things are in it (see notif-topics). */
export type OwnFilter = { id: string; name: string; topics: string[] };
export type AnyFilter = ActivityFilter | OwnFilter;

export const filterId = (filter: AnyFilter): string => (typeof filter === 'string' ? filter : filter.id);

/** Where each kind is found. A mention in a story is looked for in both places. */
const GROUPS: Record<ActivityKind, readonly Group[]> = {
  group_mention: ['mentions', 'chats'],
  story_mention: ['mentions', 'stories'],
  story_comment_reply: ['mentions', 'stories'],
  story_comment_mention: ['mentions', 'stories'],
  post_comment_reply: ['mentions', 'posts'],
  post_comment_mention: ['mentions', 'posts'],
  post_reaction: ['posts'],
  post_comment: ['posts'],
  channel_comment_reply: ['mentions', 'channels'],
  channel_comment_mention: ['mentions', 'channels'],
  story_reshared: ['stories'],
  story_reaction: ['stories'],
  story_comment: ['stories'],
  story_recap: ['stories'],
  story_collab_invite: ['stories'],
  story_collab_accepted: ['stories'],
  story_collab_declined: ['stories'],
  story_collab_contribution: ['stories'],
  story_collab_left: ['stories'],
  story_collab_removed: ['stories'],
  story_collab_ended: ['stories'],
  story_collab_expiring: ['stories'],
  channel_post: ['channels'],
  channel_live: ['channels', 'lives'],
  live_started: ['lives'],
  live_invite: ['lives'],
  live_cohost_invite: ['lives'],
  game_invite: ['games'],
  game_request: ['games'],
  game_accepted: ['games'],
  game_wanted: ['games'],
  game_wanted_anyone: ['games'],
  call_missed: ['calls'],
  chat_accepted: ['chats'],
  chat_no_contact: ['chats'],
  anon_invite: ['chats'],
  event_reminder: ['chats'],
  event_starting: ['chats'],
  new_login: ['security'],
  credential_changed: ['security'],
  app_event: ['apps'],
  app_expired: ['apps'],
  bot_verified: ['apps'],
  bot_rejected: ['apps'],
  creation_approved: ['apps'],
  creation_refused: ['apps'],
  creation_off: ['apps'],
  creation_test_invite: ['apps', 'games'],
  creation_feedback: ['apps'],
  creation_error: ['apps'],
  creator_answered: ['apps'],
  creator_strike: ['security'],
  creator_closed: ['security'],
  creator_opened: ['security'],
};

/** Whether an entry belongs in the list. */
export function inFilter(filter: AnyFilter, e: { kind: string; read: boolean }): boolean {
  if (filter === 'all') return true;
  if (filter === 'unread') return !e.read;
  if (typeof filter !== 'string') return (kindsOfTopics(filter.topics) as string[]).includes(e.kind);
  return !!GROUPS[e.kind as ActivityKind]?.includes(filter);
}

/**
 * What to ask the server for. Group mentions are only on this device: a filter
 * with nothing else in it has no kinds to ask about.
 */
export function filterQuery(filter: AnyFilter): { kinds?: ServerActivityKind[]; unread?: boolean } {
  if (filter === 'all') return {};
  if (filter === 'unread') return { unread: true };
  const kinds =
    typeof filter === 'string' ? (Object.keys(GROUPS) as ActivityKind[]).filter((k) => GROUPS[k].includes(filter)) : kindsOfTopics(filter.topics);
  return { kinds: kinds.filter((k): k is ServerActivityKind => k !== 'group_mention') };
}
