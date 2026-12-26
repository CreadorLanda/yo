/**
 * Conversations on Instagram and Facebook (#337) as rows of the chat list, in
 * among the others. Pure, for tests.
 */
import type { InboxDTO, InboxKind, InboxThreadDTO } from '@/data/api/inbox';
import { inboxAppName } from '@/data/inbox-window';
import { previewShape, type PreviewIcon } from '@/data/message-preview';
import type { ChatPreview } from '@/data/mock';
import type { MessageNotice } from '@/data/notification-builder';
import { listTime } from '@/data/time-labels';
import { getLocale, t } from '@/i18n';

/** The same words and icons as the same things have in any chat. */
const LIKE: Partial<Record<InboxKind, string>> = {
  photo: 'image',
  video: 'video',
  audio: 'audio',
  file: 'document',
  sticker: 'sticker',
};

/** What a kind of message is called, in a line. */
export function inboxKindLabel(kind: InboxKind | undefined, mine: boolean): { icon?: PreviewIcon; text: string } | null {
  if (!kind) return null;
  const shape = LIKE[kind] ? previewShape(LIKE[kind]) : null;
  if (shape && shape.kind !== 'text') return { icon: shape.icon, text: t(shape.key) };
  if (kind === 'share') return { icon: 'sparkles-outline', text: t('inbox.kind_share') };
  if (kind === 'story_mention' || kind === 'story_reply') {
    return { icon: 'sparkles-outline', text: t(`inbox.kind_${kind}${mine ? '_mine' : ''}`) };
  }
  return { text: t('chat.message') };
}

export function inboxRow(thread: InboxThreadDTO, now = new Date()): ChatPreview {
  const label = inboxKindLabel(thread.kind, thread.mine);
  return {
    id: thread.id,
    name: thread.name || t('inbox.someone'),
    username: '',
    avatarUri: '',
    lastMessage: thread.text || label?.text || t('inbox.on', { name: inboxAppName(thread.app) }),
    lastMessageIcon: label?.icon,
    timestamp: listTime(thread.last_at, now, getLocale(), t('chat.yesterday')),
    unreadCount: thread.unread,
    online: false,
    pinned: !!thread.pinned_at,
    muted: thread.muted,
    at: thread.last_at,
    pinnedAt: thread.pinned_at,
    outside: { app: thread.app, reply_until: thread.reply_until },
  };
}

/** The ones among the chats: not archived, of an app that was not hidden from there. */
export function threadsInChats(inbox: InboxDTO | null): InboxThreadDTO[] {
  if (!inbox) return [];
  const shown = new Set(inbox.apps.filter((a) => a.in_chats).map((a) => a.app));
  return inbox.threads.filter((x) => !x.archived && shown.has(x.app));
}

/** An app with something to say about it that the list cannot: hidden there, or not letting itself be read. */
export const inboxHasPlace = (inbox: InboxDTO | null): boolean => !!inbox?.apps.some((a) => !a.in_chats || a.refused);

/** What waits in the place of its own: what the list already counts is left out. */
export function unreadApart(inbox: InboxDTO | null): number {
  if (!inbox) return 0;
  const shown = new Set(inbox.apps.filter((a) => a.in_chats).map((a) => a.app));
  return inbox.threads.reduce((n, x) => n + (x.archived || shown.has(x.app) ? 0 : x.unread), 0);
}

type Placed = Pick<ChatPreview, 'at' | 'pinnedAt'>;
const ms = (iso?: string | null) => (iso ? Date.parse(iso) || 0 : 0);

/** The pinned first, the last pinned on top; then the last written in. */
function before(a: Placed, b: Placed): boolean {
  if (!!a.pinnedAt !== !!b.pinnedAt) return !!a.pinnedAt;
  if (a.pinnedAt && ms(a.pinnedAt) !== ms(b.pinnedAt)) return ms(a.pinnedAt) > ms(b.pinnedAt);
  return ms(a.at) >= ms(b.at);
}

/** Two lists into one. The chats stay in the order the server gave them. */
export function mergeRows<T extends Placed>(chats: T[], others: T[]): T[] {
  const rest = [...others].sort((a, b) => (before(a, b) ? -1 : 1));
  if (rest.length === 0) return chats;
  const all: T[] = [];
  let i = 0;
  for (const chat of chats) {
    while (i < rest.length && !before(chat, rest[i])) all.push(rest[i++]);
    all.push(chat);
  }
  return [...all, ...rest.slice(i)];
}

/** The app's own banner for one that just arrived. */
export function inboxNotice(thread: InboxThreadDTO): MessageNotice {
  const { name, lastMessage } = inboxRow(thread);
  return { chatId: thread.id, messageId: 0, title: `${name} · ${inboxAppName(thread.app)}`, body: lastMessage, senderName: name, app: thread.app };
}
