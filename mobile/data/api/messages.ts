import type { Verification } from './auth';
import { api, getBaseUrl, getFreshAccessToken } from './client';
import { phoneIsLocked } from '@/data/phone-lock';
import { startHeartbeat } from '../realtime-heartbeat';
import { reportAnswer, reportNoAnswer } from '../connection';
import { noteTally, type EventAnswer, type EventTallyDTO } from '../event-tally';
import type { EventScheduleDTO } from '../event-time';

export type ChatStatus = 'active' | 'pending' | 'blocked';

export interface ChatDTO {
  id: string;
  type: 'direct' | 'group';
  /** Saved-messages chat owned by the current user. */
  is_self?: boolean;
  title?: string;
  avatar_url?: string;
  created_by: string;
  status?: ChatStatus;
  created_at: string;
  last_message?: {
    id?: number;
    content: string;
    /** Lets the list label non-text messages instead of showing the payload. */
    message_type?: string;
    /** Absent when the sender deleted their account. */
    sender_id?: string;
    created_at: string;
  };
  unread_count: number;
  /** Direct chat peer — used for client-side E2EE. */
  peer_user_id?: string;
  peer_username?: string;
  /** The other side of this direct chat is a bot (#326). */
  peer_is_bot?: boolean;
  /** The other side's badge; absent when it has none. */
  peer_verification?: Verification;
  /** Presence of the other person; both absent when it is hidden from you. */
  peer_online?: boolean;
  peer_last_seen_at?: string;
  /** Per-user settings. Present only when set; two participants can differ. */
  pinned_at?: string;
  muted_until?: string;
  archived_at?: string;
  /** 0 = off. Each message's clock starts when it is read. */
  disappear_seconds?: number;
  privacy: ChatPrivacy;
}

export interface ChatSettings {
  pinned?: boolean;
  muted?: boolean;
  archived?: boolean;
}

export type ChatPermission = 'everyone' | 'admins';

export type ChatPrivacy = {
  forwarding_disabled: boolean;
  screenshot_protection_enabled: boolean;
  links_require_confirmation: boolean;
  who_can_message: ChatPermission;
  who_can_call: ChatPermission;
  allowed_message_types: string[];
};

export type ChatPrivacySettings = {
  forwarding_disabled?: boolean;
  screenshot_protection_enabled?: boolean;
  links_require_confirmation?: boolean;
  who_can_message?: ChatPermission;
  who_can_call?: ChatPermission;
  allowed_message_types?: string[];
};

export interface ListChatsParams {
  limit?: number;
  offset?: number;
  archived?: boolean;
}

export interface MessageDTO {
  id: number;
  /** Set when the sender limited how many times it may be opened. */
  view_limit?: number;
  /** Opens the current user has left; only meaningful with view_limit. */
  views_left?: number;
  /**
   * Reactions on this message.
   *
   * Sent with history now. They used to arrive only over the websocket, so
   * every reaction disappeared the moment the chat was reopened — stored on
   * the server, invisible to the reader.
   */
  reactions?: ReactionDTO[];
  chat_id: string;
  /**
   * Absent when the sender deleted their account.
   *
   * The message stays — it belongs to the conversation it was sent to — but
   * there is nobody left to attribute it to. Every comparison against a
   * missing id fails, which is the right answer: nobody is its sender.
   */
  sender_id?: string;
  content: string;
  message_type: string;
  reply_to_id?: number;
  created_at: string;
  edited_at?: string;
  /** When its link card was added, to a message that went without it. Not an edit. */
  card_at?: string;
  deleted_at?: string;
  sender_name?: string;
  sender_avatar?: string;
  /** A bot's message, badged (#326). */
  sender_is_bot?: boolean;
  delivered_to?: number;
  read_by?: number;
  /** How many people the message is for (group ticks mean everyone). */
  recipients?: number;
  /** Whether this inbound message was beyond the caller's read cursor at history load. */
  is_unread?: boolean;
  /** Whether this message is starred by the current participant. */
  is_starred?: boolean;
  /** Set once read, in a chat with a timer. The countdown runs to this. */
  expires_at?: string;
  /** 0 when written here; 1+ once it has been passed along. */
  forward_count?: number;
  /** Set when a channel post was forwarded here, so we can link back. */
  source_channel_id?: string;
  source_post_id?: string;
  /** Set for explicit forwards from another conversation. */
  source_chat_id?: string;
  source_message_id?: number;
  /** Present on poll messages; the body itself stays end-to-end encrypted. */
  poll_votes?: PollTally;
  /** Present on group events that can be answered (#336). */
  event_rsvp?: EventTallyDTO;
  /** Present on an import request once somebody answered (#771). */
  import_answers?: ImportAnswersDTO;
}

export type ReceiptStatus = 'delivered' | 'read';

export interface ReactionDTO {
  message_id: number;
  user_id: string;
  emoji: string;
  created_at: string;
}

/** Realtime event envelope from GET /api/ws */
export interface RealtimeEvent {
  type: string;
  chat_id?: string;
  payload?: unknown;
}

/** Create a direct chat with a user */
export function createChat(peerUserId: string) {
  return api.post<{ chat_id: string; chat: ChatDTO }>('/api/chats', {
    peer_user_id: peerUserId,
  });
}

/** Open the current user's single saved-messages chat. */
export function createSelfChat() {
  return api.post<{ chat_id: string; chat: ChatDTO }>('/api/chats/self', {});
}

/** List one page of chats for the current user, newest-active first. */
export function listChats(params: ListChatsParams = {}, opts: { whileLocked?: boolean } = {}) {
  const q = new URLSearchParams();
  if (params.limit != null) q.set('limit', String(params.limit));
  if (params.offset != null) q.set('offset', String(params.offset));
  if (params.archived) q.set('archived', 'true');
  const qs = q.toString();
  return api.get<ChatDTO[]>(`/api/chats${qs ? `?${qs}` : ''}`, opts);
}

/** Toggle pin / mute / archive for the caller only. Omitted fields are untouched. */
export function updateChatSettings(chatId: string, settings: ChatSettings) {
  return api.patch<ChatDTO>(`/api/chats/${chatId}/settings`, settings);
}

export function updateChatPrivacy(chatId: string, settings: ChatPrivacySettings) {
  return api.patch<ChatDTO>(`/api/chats/${chatId}/privacy`, settings);
}

/** Hide existing messages for the caller only; the peer keeps their copy. */
/** The durations the server accepts. Anything else is refused. */
export const DISAPPEAR_OPTIONS = [0, 3600, 86400, 604800, 2592000] as const;

/**
 * Set the disappearing timer for a chat.
 *
 * Any participant may: it is a property of the conversation, and both people
 * live with it. The clock on each message starts when it is read, not when
 * it is sent.
 */
export function setDisappearing(chatId: string, seconds: number) {
  return api.put<void>(`/api/chats/${chatId}/disappearing`, {
    disappear_seconds: seconds,
  });
}

/** Notify both participants that a device-local nickname was changed. */
export function notifyNicknameChanged(chatId: string) {
  return api.post<void>(`/api/chats/${chatId}/nickname-notice`, {});
}

export function clearChatHistory(chatId: string) {
  return api.post<void>(`/api/chats/${chatId}/clear`, {});
}

/** Remove the chat from the caller's list. It returns if the peer writes again. */
export function deleteChat(chatId: string) {
  return api.del<void>(`/api/chats/${chatId}`);
}

/** Send a message in a chat */
export type MessageOrigin = {
  /**
   * The count carried by the content being forwarded. The server stores one
   * more than this, so it cannot be used to reset a long chain.
   */
  forwardCount?: number;
  sourceChannelId?: string;
  sourcePostId?: string;
  sourceChatId?: string;
  sourceMessageId?: number;
  /** Plaintext attachment ids needed for server-side access grants. */
  mediaIds?: string[];
  /**
   * The local id of the bubble. Sent again on a retry, it makes the server
   * return the message it already stored instead of writing a second one.
   */
  clientMsgId?: string;
  /** When a group event happens (#336), for its reminders. */
  event?: EventScheduleDTO;
};

export function sendMessage(
  chatId: string,
  content: string,
  messageType?: string,
  replyToId?: number,
  viewLimit?: number | null,
  origin?: MessageOrigin,
) {
  const sent = api.post<MessageDTO>(`/api/chats/${chatId}/messages`, {
    content,
    message_type: messageType ?? 'text',
    reply_to_id: replyToId,
    view_limit: viewLimit ?? undefined,
    forward_count: origin?.forwardCount,
    source_channel_id: origin?.sourceChannelId,
    source_post_id: origin?.sourcePostId,
    source_chat_id: origin?.sourceChatId,
    source_message_id: origin?.sourceMessageId,
    media_ids: origin?.mediaIds,
    client_msg_id: origin?.clientMsgId,
    event: origin?.event,
  });
  return origin?.event ? sent.then(noteEvent) : sent;
}

/** Who is going lives in a store of its own, wherever the message came from. */
function noteEvent(dto: MessageDTO): MessageDTO {
  if (dto.event_rsvp) noteTally(dto.id, dto.event_rsvp);
  return dto;
}

/**
 * Consume one view of a limited-view message.
 *
 * Deliberately separate from listing: scrolling past a message must never
 * burn a view. Throws with code `views_exhausted` (HTTP 410) once used up.
 */
export function openLimitedMessage(chatId: string, messageId: number) {
  return api.post<{ view_limit: number | null; views_left: number | null }>(
    `/api/chats/${chatId}/messages/${messageId}/open`,
    {},
  );
}

export interface PollTally {
  /** Vote count per opaque client-chosen option id. */
  counts: Record<string, number>;
  /** Option ids the current user selected. */
  mine: string[];
}

/**
 * Record this user's poll selections.
 *
 * Separate from editMessage on purpose: editing belongs to the message's
 * author, so voting on someone else's poll used to come back 403. Pass an
 * empty array to withdraw a vote.
 */
export function votePoll(chatId: string, messageId: number, optionIds: string[]) {
  return api.post<PollTally>(`/api/chats/${chatId}/messages/${messageId}/vote`, {
    option_ids: optionIds,
  });
}

/** Say whether I am going to a group event (#336). `''` takes the answer back. */
export function answerEvent(chatId: string, messageId: number, answer: EventAnswer | '') {
  return api.put<EventTallyDTO>(`/api/chats/${chatId}/messages/${messageId}/rsvp`, { answer });
}

export interface ImportAnswersDTO {
  ours: number;
  not_ours: number;
  /** What the current user answered. */
  mine?: boolean;
}

/** Say whether an imported conversation is ours too (#771). The last answer counts. */
export function answerImportRequest(chatId: string, messageId: number, ours: boolean) {
  return api.put<ImportAnswersDTO>(`/api/chats/${chatId}/messages/${messageId}/import-answer`, { ours });
}

export interface ImportRequestDTO {
  chat_id: string;
  message_id: number;
  ours: number;
  not_ours: number;
}

/** What this user asked, with the answers so far. */
export const listImportRequests = () => api.get<{ requests: ImportRequestDTO[] }>('/api/import-requests');

/** Edit own message */
export function editMessage(chatId: string, messageId: number, content: string) {
  return api.patch<MessageDTO>(`/api/chats/${chatId}/messages/${messageId}`, { content });
}

/** The same message with its link card, for one that went before the card was made. Once only. */
export function putMessageCard(chatId: string, messageId: number, content: string) {
  return api.put<MessageDTO>(`/api/chats/${chatId}/messages/${messageId}/card`, { content });
}

/** The most the server takes in one call. */
const HIDE_BATCH = 500;

/**
 * Delete for me: out of my copy of the chat, on all my devices, whoever wrote
 * them. Nobody else sees a difference.
 */
export async function hideMessages(chatId: string, messageIds: number[]): Promise<void> {
  for (let i = 0; i < messageIds.length; i += HIDE_BATCH) {
    await api.post<void>(`/api/chats/${chatId}/messages/hide`, { message_ids: messageIds.slice(i, i + HIDE_BATCH) });
  }
}

/** Delete my own message for everyone in the chat. */
export function deleteMessage(chatId: string, messageId: number) {
  return api.del<MessageDTO>(`/api/chats/${chatId}/messages/${messageId}`);
}

/** Batch delivered/read receipts */
export function postReceipts(
  chatId: string,
  messageIds: number[],
  status: ReceiptStatus,
) {
  return api.post<void>(`/api/chats/${chatId}/receipts`, {
    message_ids: messageIds,
    status,
  });
}

/** Mark chat read up to message id */
export function markRead(chatId: string, messageId: number) {
  return api.post<void>(`/api/chats/${chatId}/read`, { message_id: messageId });
}

/**
 * Broadcast what this person is doing in the composer.
 *
 * `recording` is a different signal from `typing`, not a variant of it:
 * holding the mic looks identical from the other side and means something
 * very different to the person waiting.
 */
export function setTyping(
  chatId: string,
  typing: boolean,
  kind: 'typing' | 'recording' = 'typing',
) {
  return api.post<void>(`/api/chats/${chatId}/typing`, { typing, kind });
}

/** Add reaction */
export function addReaction(chatId: string, messageId: number, emoji: string) {
  return api.post<ReactionDTO[]>(`/api/chats/${chatId}/messages/${messageId}/reactions`, {
    emoji,
  });
}

/** Remove reaction */
export function removeReaction(chatId: string, messageId: number, emoji: string) {
  return api.del<ReactionDTO[]>(
    `/api/chats/${chatId}/messages/${messageId}/reactions?emoji=${encodeURIComponent(emoji)}`,
  );
}

/** Save or remove a personal star from a message. */
export function setMessageStarred(chatId: string, messageId: number, starred: boolean) {
  const path = `/api/chats/${chatId}/messages/${messageId}/star`;
  return starred ? api.post<void>(path) : api.del<void>(path);
}

export interface ReceiptDetail {
  user_id: string;
  display_name: string;
  username: string;
  status: ReceiptStatus;
  updated_at: string;
}

/** Per-recipient delivery detail. Only the sender may read this. */
export function messageInfo(chatId: string, messageId: number) {
  return api.get<ReceiptDetail[]>(`/api/chats/${chatId}/messages/${messageId}/info`);
}

/** Accept a pending friend request chat */
export function acceptChat(chatId: string) {
  return api.post<ChatDTO>(`/api/chats/${chatId}/accept`);
}

export type ReportReason = 'spam' | 'abuse' | 'scam' | 'impersonation' | 'other';

/** A message copy the reporter chose to send, after agreeing to it. */
export type ReportEvidence = { message_id: number; body: string };

export type ReportResult = {
  /** End of the no-contact period, for a one-to-one report. */
  no_contact_until?: string;
  blocked: boolean;
  evidence_count: number;
};

/**
 * File a moderation report against a chat.
 *
 * In a one-to-one chat the server also keeps the two people apart for 24 hours,
 * in both directions, even if the reporter later unblocks. `block` on top of
 * that is optional. `evidence` is sent only with `consent: true`; message
 * bodies are decrypted on this phone and leave it only on that yes.
 */
export function reportChat(
  chatId: string,
  reason: ReportReason,
  opts: { note?: string; block?: boolean; consent?: boolean; evidence?: ReportEvidence[] } = {},
) {
  return api.post<ReportResult>(`/api/chats/${chatId}/report`, {
    reason,
    note: opts.note ?? '',
    block: opts.block ?? false,
    consent: opts.consent ?? false,
    evidence: opts.evidence ?? [],
  });
}

/** When the no-contact period of a one-to-one chat ends, or null if none runs. */
export function getNoContact(chatId: string) {
  return api.get<{ until: string | null }>(`/api/chats/${chatId}/no-contact`);
}

/** Block/decline a chat */
export function blockChat(chatId: string) {
  return api.post<void>(`/api/chats/${chatId}/block`);
}

/** List messages in a chat (newest first, paginated) */
export function listMessages(chatId: string, limit = 50, before?: number, after?: number) {
  const params = new URLSearchParams({ limit: String(limit) });
  if (before) params.set('before', String(before));
  // The oldest page past this id, for catching up after being offline.
  if (after) params.set('after', String(after));
  return api.get<MessageDTO[]>(`/api/chats/${chatId}/messages?${params}`).then((list) => {
    list?.forEach(noteEvent);
    return list;
  });
}

/**
 * Open the realtime WebSocket using the stored access token.
 * Returns null if there is no session.
 */
export async function connectRealtime(
  onEvent: (ev: RealtimeEvent) => void,
  onClose?: () => void,
): Promise<WebSocket | null> {
  // Locked, the app could not open what arrives. The keeper tries again.
  if (await phoneIsLocked()) throw new Error('phone_locked');
  const token = await getFreshAccessToken();
  if (!token) return null;
  return openRealtimeWithToken(token, onEvent, onClose);
}

export function openRealtimeWithToken(
  token: string,
  onEvent: (ev: RealtimeEvent) => void,
  onClose?: () => void,
): WebSocket {
  const base = getBaseUrl().replace(/^http/, 'ws');
  // Put the access token in the WebSocket handshake protocol instead of the
  // URL. Query parameters are routinely captured by reverse-proxy and access
  // logs. The server accepts `yo-bearer.<jwt>` and never echoes it back.
  // A browser also needs a protocol the server may name in its answer.
  const browser = typeof document !== 'undefined';
  const ws = new WebSocket(`${base}/api/ws`, [...(browser ? ['yo'] : []), `yo-bearer.${token}`]);
  // A socket that stops hearing from the server is dead even if it never says
  // so (a network change leaves it open on this side). Declared dead, it is
  // closed and reported, so the keeper reconnects and the screen resyncs.
  let closed = false;
  const heartbeat = startHeartbeat({
    send: () => {
      if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify({ type: 'ping' }));
    },
    onDead: () => {
      if (closed) return;
      closed = true;
      reportNoAnswer();
      ws.onmessage = null;
      ws.onclose = null;
      try {
        ws.close();
      } catch {
        /* already gone */
      }
      onClose?.();
    },
  });
  ws.onmessage = (e) => {
    heartbeat.alive();
    reportAnswer();
    try {
      const ev = JSON.parse(String(e.data)) as RealtimeEvent;
      if ((ev as { type?: string }).type === 'pong') return;
      if (ev.type === 'message.new' && ev.payload) noteEvent(ev.payload as MessageDTO);
      if (ev.type === 'event.rsvp' && ev.payload) {
        const { message_id: mid, ...tally } = ev.payload as EventTallyDTO & { message_id: number };
        noteTally(mid, tally);
      }
      onEvent(ev);
    } catch {
      /* ignore malformed */
    }
  };
  ws.onclose = () => {
    closed = true;
    heartbeat.stop();
    reportNoAnswer();
    onClose?.();
  };
  return ws;
}
