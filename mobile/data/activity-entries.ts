/**
 * One list out of two sources (#547): what the server recorded, and the
 * group mentions this device found in decrypted text. Pure, for tests.
 */
import { isImpersonal, type ActivityTarget } from '@/data/activity-route';
import type { ActivityItemDTO } from '@/data/api/activity';
import type { MessageDTO } from '@/data/api/messages';
import type { MentionActivityRow } from '@/data/db/activity';
import { parseAppDetail, type AppDetail } from '@/data/connected-apps';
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
  /** How many people it is about; more than one reads "Ana and 30 others". */
  people: number;
  /** The last few of them who have a name, newest first. */
  faces: ActivityFace[];
  /** The emoji they left on a story or a post, the most used first. */
  emojis: { emoji: string; count: number }[];
  /** How my stories did, on a summary. */
  recap?: StoryRecap;
  /** The connected app that tells it. */
  app?: AppDetail;
  /** How many of the same thing are in it: "5 new e-mails". */
  times?: number;
  /** The entries folded into this one, itself included, newest first. */
  parts?: ActivityEntry[];
};

export type ActivityFace = { id: string; name: string; avatarUri: string };

export type StoryRecap = {
  stories: number;
  views: number;
  reactions: number;
  comments: number;
  emojis: string[];
  /** Whoever reacted the most, if anyone did more than once. */
  fan: string;
};

/** The summary in an entry's detail. Anything missing is a zero, never a crash. */
function parseRecap(detail: string | undefined, fan: string): StoryRecap {
  let raw: Record<string, unknown> = {};
  try {
    const parsed: unknown = JSON.parse(detail ?? '');
    if (parsed && typeof parsed === 'object') raw = parsed as Record<string, unknown>;
  } catch {
    // Not a summary this version can read.
  }
  const n = (key: string) => (typeof raw[key] === 'number' ? (raw[key] as number) : 0);
  return {
    stories: n('stories'),
    views: n('views'),
    reactions: n('reactions'),
    comments: n('comments'),
    emojis: Array.isArray(raw.emojis) ? raw.emojis.filter((e): e is string => typeof e === 'string') : [],
    fan,
  };
}

const nameOf = (a: { name: string; username: string }) => a.name || `@${a.username}`;

export function fromServer(it: ActivityItemDTO, anonymous: string): ActivityEntry {
  const channel = it.kind === 'channel_post' || it.kind === 'channel_live';
  const app = it.kind === 'app_event' || it.kind === 'app_expired' ? parseAppDetail(it.detail) : null;
  const name = channel
    ? it.channel_title ?? ''
    : app
      ? app.name
      : isImpersonal(it.kind)
        ? ''
        : it.actor
          ? nameOf(it.actor)
          : anonymous;
  const shared = it.actors ?? (it.actor && !channel && name ? [it.actor] : []);
  return {
    key: `s${it.id}`,
    createdAt: it.created_at,
    read: it.read,
    name,
    avatarUri: channel ? it.channel_avatar ?? '' : it.actor?.avatar_url ?? '',
    avatarSeed: channel ? it.channel_id ?? name : it.actor?.id ?? name,
    where: channel ? '' : app?.where || it.channel_title || it.chat_title || '',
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
    // What an app tells is counted in things, not in people.
    people: app ? 1 : it.people ?? 1,
    ...(app ? { app, times: it.people ?? 1 } : {}),
    faces: app ? [] : shared.map((a) => ({ id: a.id, name: nameOf(a), avatarUri: a.avatar_url })),
    emojis: it.emojis ?? [],
    ...(it.kind === 'story_recap' ? { recap: parseRecap(it.detail, it.actor ? nameOf(it.actor) : '') } : {}),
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
    people: 1,
    faces: row.senderName ? [{ id: row.senderName, name: row.senderName, avatarUri: '' }] : [],
    emojis: [],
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

/**
 * What makes two entries the same news: several replies on one story, a
 * channel's posts, one person's missed calls. Null for what always stands on its
 * own, like an invitation.
 */
function sameNews(e: ActivityEntry): string | null {
  const { kind, story_id, post_id, channel_id, chat_id, collab_id, detail } = e.target;
  // Two meetings are two things to know; two e-mails are not.
  if (e.app) {
    const { app, event, where, what, reason } = e.app;
    return kind === 'app_event' && event && event !== 'starting_soon'
      ? `${kind}:${app}:${event}:${where}:${what}:${reason}:${e.read}`
      : null;
  }
  const about = {
    story_comment_reply: story_id,
    story_comment_mention: story_id,
    post_comment_reply: post_id,
    post_comment_mention: post_id,
    channel_comment_reply: post_id,
    channel_comment_mention: post_id,
    channel_post: channel_id,
    // Two people calling in one group are two things to know.
    call_missed: chat_id && `${chat_id}:${detail ?? ''}:${e.avatarSeed}`,
    group_mention: chat_id && `${chat_id}:${speaksForPlace(e)}`,
    story_collab_contribution: collab_id,
  }[kind as string];
  // What was read stays apart from what was not, so a new one still stands out.
  return about ? `${kind}:${about}:${e.read}` : null;
}

/** The name is where it happened and not who did it: there are no people to count. */
const speaksForPlace = (e: ActivityEntry) =>
  e.target.kind === 'channel_post' || (e.target.kind === 'group_mention' && !e.where);

/** News further apart than this is not told together. */
const FOLD_MS = 24 * 60 * 60 * 1000;

/**
 * One row for what would be several saying the same thing: "Ana and 3 others
 * replied to your comment", "5 missed calls". It stands where the newest was.
 * Reactions and comments on my own stories and posts come together from the server, which
 * knows them all; here only what is loaded can be folded.
 */
export function foldActivity(entries: ActivityEntry[]): ActivityEntry[] {
  const open = new Map<string, number>();
  const out: ActivityEntry[] = [];
  for (const e of entries) {
    const key = sameNews(e);
    const at = key === null ? undefined : open.get(key);
    if (at !== undefined && Date.parse(out[at].createdAt) - Date.parse(e.createdAt) < FOLD_MS) {
      const head = out[at];
      const parts = [...(head.parts ?? [head]), e];
      // Someone with no name counts each time: there is no telling them apart.
      const known = new Map(parts.flatMap((p) => p.faces.map((f) => [f.id, f] as const)));
      const nameless = parts.filter((p) => p.faces.length === 0).length;
      out[at] = {
        ...head,
        people: speaksForPlace(e) ? 1 : known.size + nameless,
        faces: [...known.values()].slice(0, 3),
        ...(head.app ? { people: 1, times: parts.reduce((n, p) => n + (p.times ?? 1), 0) } : {}),
        parts,
      };
      continue;
    }
    if (key !== null) open.set(key, out.length);
    out.push(e);
  }
  return out;
}

/** The words before the line: "Ana", "Ana and Rui", "Ana and 30 others". */
export function activityTitle(e: ActivityEntry, t: (key: string, options?: Record<string, unknown>) => string): string {
  if (!e.name || e.people < 2) return e.name;
  const other = e.faces.find((f) => f.name !== e.name);
  if (e.people === 2 && e.faces.length === 2 && other) return t('activity.two_people', { name: e.name, other: other.name });
  if (e.people === 2) return t('activity.and_one_more', { name: e.name });
  return t('activity.and_more', { name: e.name, count: e.people - 1 });
}
