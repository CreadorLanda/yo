import type { MessagePushData } from '@/data/notification-builder';

/**
 * A message as the live connection delivers it, turned into what the in-app
 * banner reads.
 *
 * The banner used to come only from the push. On an iPhone whose push did not
 * arrive, nothing showed with the app open either, though the message had
 * reached the app over the websocket a moment before. Built from the event,
 * it no longer depends on Apple or Google at all.
 *
 * Null when it is not a banner's business: the app is not in front (the push
 * handles that), the account turned these notifications off, it is our own
 * message, or it is a system line.
 */
export function bannerPayloadFromEvent(
  evt: { chat_id?: string; payload?: unknown } | undefined,
  meId: string | null | undefined,
  opts: {
    appState: string;
    mutedUntil?: string | null;
    now?: number;
    /**
     * The account's switch for this kind of chat (messages or groups). Off,
     * the server sends no push, so the banner stays away too.
     */
    noticesOn?: boolean;
  },
): MessagePushData | null {
  if (opts.appState !== 'active' || opts.noticesOn === false) return null;
  const p = evt?.payload as
    | {
        id?: number;
        chat_id?: string;
        sender_id?: string | null;
        sender_name?: string;
        sender_avatar?: string;
        content?: string;
        message_type?: string;
        created_at?: string;
        deleted_at?: string;
      }
    | undefined;
  const chatId = evt?.chat_id ?? p?.chat_id;
  if (!p || !chatId || !p.id || !meId || !p.sender_id || p.sender_id === meId) return null;
  if (p.deleted_at || p.message_type === 'system' || p.message_type === 'call') return null;
  const content = p.content ?? '';
  // The two envelope prefixes (data/crypto/session.ts, group-session.ts),
  // spelled here so this stays free of the crypto modules.
  const encrypted = content.startsWith('soc1.') || content.startsWith('soc1g.');
  const muted = !!opts.mutedUntil && Date.parse(opts.mutedUntil) > (opts.now ?? Date.now());
  // A muted chat announces only a mention, and only encrypted text can hold
  // one the device can find — as the server does for the push.
  if (muted && !encrypted) return null;
  return {
    type: 'message.new',
    chat_id: chatId,
    message_id: String(p.id),
    sender_id: p.sender_id,
    sender_name: p.sender_name,
    sender_avatar: p.sender_avatar,
    // Only an envelope is worth decrypting; anything else is not shown raw.
    content: encrypted ? content : '',
    encrypted: encrypted ? '1' : '0',
    created_at: p.created_at,
    ...(muted ? { muted: '1' } : {}),
  };
}
