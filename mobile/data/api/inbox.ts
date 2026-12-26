import { allWithWords, withWords, type SealedThread } from '@/data/inbox-words';

import { api } from './client';

/** What came with a message: it is said in words where it cannot be shown. */
export type InboxKind = 'photo' | 'video' | 'audio' | 'file' | 'sticker' | 'share' | 'story_mention' | 'story_reply' | 'other';

/** Messages people send to the person's Instagram and Facebook page (#337). */
export type InboxThreadDTO = {
  id: string;
  app: string;
  name: string;
  last_at: string;
  /** The person sent the last one. */
  mine: boolean;
  /**
   * The first words of the last one, opened here (see data/inbox-words.ts), and
   * what came with it. Both empty: not known.
   */
  text: string;
  kind?: InboxKind;
  unread: number;
  /** When the 24 hours to answer end. Missing: the other person has to write first. */
  reply_until?: string;
  pinned_at?: string;
  muted: boolean;
  archived: boolean;
};

export type InboxAppDTO = {
  app: string;
  account: string;
  /** The app does not let its messages be read. */
  refused: boolean;
  /** Its conversations are among the chats, and not in a place of their own. */
  in_chats: boolean;
};

/** `unread` leaves out what is archived. */
export type InboxDTO = { threads: InboxThreadDTO[]; unread: number; apps: InboxAppDTO[] };

export type InboxMessageDTO = {
  id: string;
  mine: boolean;
  text: string;
  at: string;
  attachment?: InboxKind;
  /** Where Meta keeps what came with it, for a while. */
  url?: string;
  preview?: string;
  width?: number;
  height?: number;
  /** The id of the message it answers. */
  reply_to?: string;
  reactions?: { emoji: string; mine: boolean }[];
};

export type InboxPageDTO = {
  thread: InboxThreadDTO;
  /** Oldest first. */
  messages: InboxMessageDTO[];
  /** The way to older ones. Missing: these are the first. */
  next?: string;
  /** Where it is at the app itself. */
  open: string;
  max_bytes: number;
  /** What this app takes besides words. */
  can: { quote: boolean; react: boolean; photo: boolean };
};

const at = (id: string) => `/api/integrations/inbox/${encodeURIComponent(id)}`;

type Sealed<T extends { thread: InboxThreadDTO }> = Omit<T, 'thread'> & { thread: SealedThread };
type SealedInbox = Omit<InboxDTO, 'threads'> & { threads: SealedThread[] };

const openInbox = async (inbox: SealedInbox): Promise<InboxDTO> => ({ ...inbox, threads: await allWithWords(inbox.threads) });

export async function getInbox(): Promise<InboxDTO> {
  return openInbox(await api.get<SealedInbox>('/api/integrations/inbox'));
}

/** The same, after asking the apps for what is new. */
export async function lookAtInbox(): Promise<InboxDTO> {
  return openInbox(await api.post<SealedInbox>('/api/integrations/inbox/look'));
}

export async function getInboxThread(id: string, older?: string): Promise<InboxPageDTO> {
  const page = await api.get<Sealed<InboxPageDTO>>(older ? `${at(id)}?older=${encodeURIComponent(older)}` : at(id));
  return { ...page, thread: await withWords(page.thread) };
}

/** How a conversation is kept here. Nothing of it is seen at the app itself. */
export async function keepInboxThread(id: string, how: { pinned?: boolean; muted?: boolean; archived?: boolean }): Promise<InboxThreadDTO> {
  return withWords(await api.put<SealedThread>(at(id), how));
}

/** Words or a photo, never both: the apps take one thing in a message. */
export type InboxReply = ({ text: string } | { media_id: string }) & { reply_to?: string };

export type InboxAnswer = { message: InboxMessageDTO; thread: InboxThreadDTO };
export async function replyInInbox(id: string, reply: InboxReply): Promise<InboxAnswer> {
  const out = await api.post<Sealed<InboxAnswer>>(`${at(id)}/messages`, reply);
  return { ...out, thread: await withWords(out.thread) };
}

/** Without an emoji the reaction is taken back. */
export function reactInInbox(id: string, messageId: string, emoji: string) {
  return api.post<void>(`${at(id)}/reactions`, { message_id: messageId, emoji });
}
