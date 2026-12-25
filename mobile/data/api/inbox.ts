import { api } from './client';

/** Messages people send to the person's Instagram and Facebook page (#337). */
export type InboxThreadDTO = {
  id: string;
  app: string;
  name: string;
  last_at: string;
  /** The person sent the last one. */
  mine: boolean;
  unread: number;
  /** When the 24 hours to answer end. Missing: the other person has to write first. */
  reply_until?: string;
};

export type InboxAppDTO = {
  app: string;
  account: string;
  /** The app does not let its messages be read. */
  refused: boolean;
};

export type InboxDTO = { threads: InboxThreadDTO[]; unread: number; apps: InboxAppDTO[] };

export type InboxMessageDTO = {
  id: string;
  mine: boolean;
  text: string;
  at: string;
  /** "photo", "video", "audio", "file", "sticker" or "other". */
  attachment?: string;
};

export type InboxPageDTO = {
  thread: InboxThreadDTO;
  messages: InboxMessageDTO[];
  /** Where it is at the app itself. */
  open: string;
  max_bytes: number;
};

export function getInbox() {
  return api.get<InboxDTO>('/api/integrations/inbox');
}

/** The same, after asking the apps for what is new. */
export function lookAtInbox() {
  return api.post<InboxDTO>('/api/integrations/inbox/look');
}

export function getInboxThread(id: string) {
  return api.get<InboxPageDTO>(`/api/integrations/inbox/${encodeURIComponent(id)}`);
}

export function replyInInbox(id: string, text: string) {
  return api.post<{ message: InboxMessageDTO; thread: InboxThreadDTO }>(
    `/api/integrations/inbox/${encodeURIComponent(id)}/messages`,
    { text },
  );
}
