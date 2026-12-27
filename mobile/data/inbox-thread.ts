/**
 * A conversation on Instagram or Facebook (#337), in the form every other
 * conversation has, so the same bubbles draw it. Pure, for tests.
 */
import type { InboxKind, InboxMessageDTO } from '@/data/api/inbox';
import { inboxKindLabel } from '@/data/inbox-rows';
import { formatMsgTime } from '@/data/message-map';
import type { MediaAttachment, Message, ReplyRef } from '@/data/mock';
import type { OnItsWay } from '@/data/open-outbox';

/** Written here and not there yet. */
export type Waiting = OnItsWay & {
  text: string;
  photo?: { uri: string; width?: number; height?: number; mime?: string };
  /** What the server calls the photo, once it has it. */
  media_id?: string;
  reply_to?: string;
};

const SHOWN: Partial<Record<InboxKind, MediaAttachment['type']>> = { photo: 'image', sticker: 'image', video: 'video', audio: 'audio' };

function mediaOf(m: InboxMessageDTO): MediaAttachment | undefined {
  const type = m.attachment ? SHOWN[m.attachment] : undefined;
  if (!type || !m.url) return undefined;
  return { type, uri: m.url, ...(m.preview ? { poster: m.preview } : {}), ...(m.width && m.height ? { width: m.width, height: m.height } : {}) };
}

/** What came with it that no bubble can show: it is said, and opened there. */
export const cardOf = (m: InboxMessageDTO): InboxKind | null =>
  m.attachment ? (mediaOf(m) ? null : m.attachment) : m.text ? null : 'other';

const ICON = { image: 'image', video: 'videocam', audio: 'mic' } as const;

export function quoteOfInbox(m: InboxMessageDTO, name: string): ReplyRef {
  const media = mediaOf(m);
  const icon = media ? ICON[media.type] : undefined;
  return {
    id: m.id,
    text: m.text || inboxKindLabel(m.attachment ?? 'other', m.mine)?.text || '',
    fromMe: m.mine,
    senderName: name,
    ...(icon ? { icon } : {}),
    ...(media?.type === 'image' ? { photo: { uri: media.uri } } : {}),
  };
}

export function inboxBubbles(
  messages: InboxMessageDTO[],
  waiting: Waiting[],
  who: { id: string; name: string },
  /** The row a message had before it was there: see data/land-sent.ts. */
  rows: ReadonlyMap<string, string> = new Map(),
): Message[] {
  const known = new Map(messages.map((m) => [m.id, m]));
  const quote = (id?: string) => {
    const m = id ? known.get(id) : undefined;
    return m ? { replyTo: quoteOfInbox(m, who.name) } : {};
  };
  const there = messages.map((m): Message => {
    const media = mediaOf(m);
    return {
      id: m.id,
      ...(rows.has(m.id) ? { rowId: rows.get(m.id) } : {}),
      text: m.text,
      fromMe: m.mine,
      timestamp: formatMsgTime(m.at),
      sentAt: m.at,
      ...(m.mine ? { status: 'sent' as const } : { senderName: who.name, senderId: who.id }),
      ...(media ? { media } : {}),
      ...quote(m.reply_to),
    };
  });
  const here = waiting.map((w): Message => ({
    id: w.id,
    text: w.text,
    fromMe: true,
    timestamp: formatMsgTime(w.at),
    sentAt: w.at,
    status: w.failed ? 'failed' : 'sending',
    ...(w.photo ? { media: { type: 'image' as const, ...w.photo } } : {}),
    ...quote(w.reply_to),
  }));
  return [...there, ...here];
}

/**
 * The newest page over what is already here. Older pages stay; from the first
 * message of the new one on, only what it has does, or what was deleted there
 * would never go. `keep` are the ones just sent, which it may not have yet.
 */
export function overlay(old: InboxMessageDTO[], fresh: InboxMessageDTO[], keep: ReadonlySet<string> = new Set()): InboxMessageDTO[] {
  const from = fresh.length > 0 ? Date.parse(fresh[0].at) : Infinity;
  const all = new Map(old.filter((m) => Date.parse(m.at) < from || keep.has(m.id)).map((m) => [m.id, m]));
  const was = new Map(old.map((m) => [m.id, m]));
  for (const m of fresh) {
    // The same file gets a new address every time it is asked for, and a
    // picture whose address changes is fetched again under the finger.
    const seen = was.get(m.id);
    all.set(m.id, seen?.url && m.url && seen.attachment === m.attachment ? { ...m, url: seen.url, preview: seen.preview } : m);
  }
  return [...all.values()].sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
}

/**
 * Whether a page and what is already here have a gap between them: so much was
 * written meanwhile that they no longer touch. Then only the page is kept.
 */
export function apart(old: InboxMessageDTO[], fresh: InboxMessageDTO[], next?: string): boolean {
  if (!next || old.length === 0 || fresh.length === 0) return false;
  const has = new Set(old.map((m) => m.id));
  return !fresh.some((m) => has.has(m.id));
}

/** One reaction each, as there: another takes its place, the same one is taken back. */
export function reacted(m: InboxMessageDTO, emoji: string): { message: InboxMessageDTO; send: string } {
  const mine = m.reactions?.find((r) => r.mine)?.emoji;
  const others = (m.reactions ?? []).filter((r) => !r.mine);
  const send = mine === emoji ? '' : emoji;
  return { message: { ...m, reactions: send ? [...others, { emoji: send, mine: true }] : others }, send };
}

export function reactionPills(m: Pick<InboxMessageDTO, 'reactions'>): { emoji: string; count: number; mine: boolean }[] {
  const all = new Map<string, { emoji: string; count: number; mine: boolean }>();
  for (const r of m.reactions ?? []) {
    const one = all.get(r.emoji) ?? { emoji: r.emoji, count: 0, mine: false };
    all.set(r.emoji, { ...one, count: one.count + 1, mine: one.mine || r.mine });
  }
  return [...all.values()];
}

/**
 * One whose answer never came may have arrived all the same: if the
 * conversation has it, it is no longer waiting.
 */
export function stillWaiting(waiting: Waiting[], messages: InboxMessageDTO[]): Waiting[] {
  return waiting.filter(
    (w) => !w.failed || !w.text || !messages.some((m) => m.mine && m.text === w.text && Date.parse(m.at) >= Date.parse(w.at) - 60_000),
  );
}
