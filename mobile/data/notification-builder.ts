import { ackDelivered } from '@/data/delivery-ack';
import { funNoticeKey } from '@/data/msn-fun';
import { parseAsk } from '@/data/whatsapp/ask';
import * as Notifications from 'expo-notifications';

import { listMessages } from '@/data/api/messages';
import { textOfBody } from '@/data/link-preview';
import { isSealedBody } from '@/data/message-sync';
import { movingCaption } from '@/data/message-preview';
import { fetchOmittedContent } from '@/data/push-omitted';
import { decryptMessageContent } from '@/data/message-map';
import { bootstrapAuth, getCurrentUser } from '@/data/auth-store';
import { bootstrapChatPrefs, getChatPrefs } from '@/data/chat-prefs';
import { canNotifyForChat } from '@/data/chat-lock-policy';
import { isRevealed } from '@/data/chat-lock';
import { getCachedChat, hydrateChats } from '@/data/chat-store';
import { recordMention } from '@/data/mention-store';
import { recordMentionActivity } from '@/data/activity-store';
import { mentionNotice } from '@/data/mentions';
import { t } from '@/i18n';

/**
 * Build a message notification on the device.
 *
 * The server sends these as data only, with no text, because it has none to
 * send: the message is end-to-end encrypted and it cannot read it. It used to
 * put `msg.Content` in the notification body under a comment claiming the
 * content was already decrypted — so what people saw was the `soc1.` envelope.
 *
 * The key is here, so the notification is built here.
 */

/** What the server puts in the data payload of a message push. */
export type MessagePushData = {
  type?: string;
  chat_id?: string;
  message_id?: string;
  sender_id?: string;
  sender_name?: string;
  sender_avatar?: string;
  content?: string;
  encrypted?: string;
  /** When it was sent (RFC 3339). */
  created_at?: string;
  /** "1" when the reader muted this chat: show it only if it mentions them (#385). */
  muted?: string;
  /**
   * "1" when the ciphertext did not fit in the push (every push service caps
   * it at 4 KB) and was left out: fetch the message by id (#480).
   */
  content_omitted?: string;
};


/**
 * The chat currently on screen, if any.
 *
 * The server now pushes even to someone holding a websocket — being connected
 * means the app is running, not that this conversation is open, and someone
 * reading a different thread was missing the message that mattered. Only the
 * client knows which chat is in front of the reader, so only the client can
 * decide to stay quiet.
 */
let openChatId: string | null = null;

export function setOpenChat(chatId: string | null): void {
  openChatId = chatId;
}

/** The chat on screen, so a mini chat over it can give it back on close. */
export function getOpenChat(): string | null {
  return openChatId;
}

/**
 * What a message push becomes once every rule has had its say: who, where,
 * and the words to show. The same for the system notification and for the
 * in-app banner (#656).
 */
export type MessageNotice = {
  chatId: string;
  messageId: number;
  /** The notification's title: the sender, or "X mentioned you in Y". */
  title: string;
  body: string;
  senderName: string;
  senderAvatar?: string;
  senderId?: string;
  /** The group's name, for a group message. */
  groupTitle?: string;
  /** Written on Instagram or Facebook (#337): `chatId` is the conversation there. */
  app?: string;
};

/**
 * Turn a data-only message push into a notification someone can read.
 *
 * Returns false when nothing was shown, so a caller can tell "handled" from
 * "not mine to handle".
 */
export async function presentMessageNotification(data: MessagePushData): Promise<boolean> {
  const notice = await buildMessageNotice(data);
  if (!notice) return false;
  await Notifications.scheduleNotificationAsync({
    content: {
      title: notice.title,
      body: notice.body.length > 140 ? `${notice.body.slice(0, 137)}…` : notice.body,
      data: { type: 'message.new', chat_id: notice.chatId, message_id: String(notice.messageId) },
      categoryIdentifier: 'yo.message',
    },
    trigger: null,
  });
  return true;
}

/**
 * Every rule a message notification follows: nothing for the chat on screen,
 * your own messages, a locked chat not revealed, or a muted chat that does
 * not mention you; the text decrypted here or a generic line. Null when
 * nothing should be shown.
 */
export async function buildMessageNotice(data: MessagePushData): Promise<MessageNotice | null> {
  if (data?.type !== 'message.new' || !data.chat_id) return null;
  const user = getCurrentUser() ?? await bootstrapAuth();
  const me = user?.id;
  if (!me) return null;

  // It reached this phone, whatever happens to the notification below.
  if (data.sender_id !== me) ackDelivered(data.chat_id, Number(data.message_id ?? 0));

  // Read device-local lock settings before decrypting or scheduling a push.
  // If secure storage cannot be read, stay silent rather than risk exposing a
  // locked conversation through the sender name or message body.
  if (!(await bootstrapChatPrefs())) return null;
  if (!canNotifyForChat(getChatPrefs(data.chat_id).locked, isRevealed(data.chat_id))) return null;

  // Never notify about the conversation the reader is looking at.
  if (openChatId && openChatId === data.chat_id) return null;

  // Nor about your own message, which arrives on your other devices.
  if (data.sender_id === me) return null;

  let content = data.content;
  if (!content && data.content_omitted === '1' && data.message_id) {
    // Too long to ride in the push; the network is the only way to it. A
    // failure still announces the message, just without its words.
    content = (await fetchOmittedContent(data.chat_id, Number(data.message_id), listMessages).catch(() => null)) ?? undefined;
  }
  let body = content ?? '';
  if (data.encrypted === '1' && content) {
    try {
      body = await decryptMessageContent(
        {
          id: Number(data.message_id ?? 0),
          chat_id: data.chat_id,
          sender_id: data.sender_id ?? '',
          content,
          message_type: 'text',
          created_at: new Date().toISOString(),
        } as never,
        me ?? null,
        data.sender_id ?? null,
        { history: true },
      );
    } catch {
      // A message we cannot open is still worth announcing — silence would
      // hide it entirely — but it must not show the envelope.
      body = t('push.new_message');
    }
    // What does not open comes back as words of ours, for the chat to try again
    // later, and those were shown as if somebody had written them (#814).
    if (isSealedBody(body)) body = t('push.new_message');
  }

  // A link card travels beside the words (#353); the words are the message.
  body = textOfBody(body);
  // A media message arrives as JSON with a path inside. Announcing that raw
  // would be the same mistake in a different shape.
  // A nudge or a wink says what it is (#126) rather than "sent an attachment".
  const fun = funNoticeKey(body);
  if (fun) body = t(fun);
  // Somebody asks whether a conversation they imported is ours too (#771).
  const ask = parseAsk(body);
  if (ask) body = t(ask.group ? 'push.import_request_group' : 'push.import_request');
  if (body.trim().startsWith('{')) body = movingCaption(body) || t('push.sent_attachment');
  if (!body.trim()) body = t('push.new_message');

  // A mention is the one thing a muted chat still announces, as in WhatsApp.
  // The server cannot see it, so it sent a muted chat's message silently and
  // the decision is made here, on the decrypted text (#385).
  //
  // Started by the push, the app has no list in memory yet. Without it a group
  // is not known to be one, and its mentions were left out of the activity tab.
  if (!getCachedChat(data.chat_id)) await hydrateChats();
  const chat = getCachedChat(data.chat_id);
  const notice = mentionNotice({
    text: body,
    username: user?.username,
    muted: data.muted === '1',
    groupTitle: chat?.type === 'group' ? chat.title : undefined,
  });
  if (notice === 'hide') return null;
  const sender = data.sender_name || t('call.someone');
  let title = sender;
  if (notice === 'mention' || notice === 'mention_in_group') {
    recordMention(data.chat_id, Number(data.message_id ?? 0), data.created_at ?? new Date().toISOString());
    // A mention in a group is also an entry in the activity tab (#547). Kept
    // on the device: the server never sees the text.
    if (notice === 'mention_in_group') {
      recordMentionActivity({
        chatId: data.chat_id,
        messageId: Number(data.message_id ?? 0),
        senderName: sender,
        chatTitle: chat?.title ?? '',
        snippet: body,
        createdAt: data.created_at ?? new Date().toISOString(),
      });
    }
    title = notice === 'mention_in_group'
      ? t('push.mentioned_you_in', { name: sender, chat: chat?.title ?? '' })
      : t('push.mentioned_you', { name: sender });
  }

  return {
    chatId: data.chat_id,
    messageId: Number(data.message_id ?? 0),
    title,
    body,
    senderName: sender,
    senderAvatar: data.sender_avatar,
    senderId: data.sender_id,
    groupTitle: chat?.type === 'group' ? chat.title : undefined,
  };
}
