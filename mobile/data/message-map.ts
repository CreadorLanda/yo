import { stickerAudioOf } from './sticker-audio';
import { tickStatus } from '@/data/receipts';
import { decodeMediaContent, ownMediaURL } from '@/data/api/media';
import type { MessageDTO, ReactionDTO } from '@/data/api/messages';
import {
  decryptFromGroup,
  decryptFromPeer,
  isEnvelope,
  isGroupEnvelope,
  requestMissingGroupKey,
  syncGroupKeys,
} from '@/data/crypto';
import type { MediaAttachment, Message, MessageAttachment } from '@/data/mock';
import { decodeBotBody, isInteractiveBody } from '@/data/bot-message';
import { gifMedia } from '@/data/gif/link';
import { decodeTextBody } from '@/data/link-preview';
import { isMachineText } from '@/data/message-preview';
import { parseAsk } from '@/data/whatsapp/ask';
import { isUnopenedBody, PENDING_TEXT } from '@/data/message-sync';
import { parseFunPayload } from '@/data/msn-fun';
import { readQuoted } from '@/data/quoted';
import { replyOfQuoted } from '@/data/quoted-reply';
import { t } from '@/i18n';

/**
 * On-screen size of a sticker bubble, shared by send and reload paths.
 * Roughly matches what other messengers use — 160 read as oversized.
 */
export const STICKER_BUBBLE_SIZE = 124;

/** Best-guess container for a message type, used for cache file naming. */
function mimeForType(mt: string): string {
  if (mt === 'image') return 'image/jpeg';
  if (mt === 'video') return 'video/mp4';
  if (mt === 'audio') return 'audio/mp4';
  return 'application/octet-stream';
}

/** Map API message → UI Message used by the chat screen. */
export function mapApiMessage(m: MessageDTO, meId?: string | null): Message {
  const deleted = !!m.deleted_at;
  const base: Message = {
    id: String(m.id),
    text: deleted ? '' : m.content,
    fromMe: !!meId && m.sender_id === meId,
    timestamp: formatMsgTime(m.created_at),
    sentAt: m.created_at,
    // A message whose sender deleted their account keeps its place in the
    // conversation and loses its name. Falling through to the chat title would
    // be worse than blank: it would attribute the message to whoever is left.
    senderName: m.sender_id ? m.sender_name : t('chat.deleted_user'),
    senderId: m.sender_id,
    replyToId: m.reply_to_id,
    senderAvatarUri: m.sender_avatar,
    ...(m.sender_is_bot ? { senderIsBot: true } : {}),
    edited: !!m.edited_at,
    deletedAt: m.deleted_at,
    status: tickStatus(m.delivered_to, m.read_by, m.recipients),
    isUnread: m.is_unread,
    isStarred: m.is_starred,
    expiresAt: m.expires_at,
    // The whole limited-view feature was a UI flag nothing ever set: the
    // server has tracked the limit from the start and the client read
    // neither field, so a "view once" opened forever.
    // A call leaves a row in the thread. The content is the call id and mode;
    // the outcome is resolved from the call log when rendering, because it
    // changes after the message is written.
    call:
      m.message_type === 'call'
        ? (() => {
            try {
              const p = JSON.parse(m.content) as { call_id?: string; mode?: string };
              return p.call_id
                ? { callId: p.call_id, mode: p.mode === 'video' ? 'video' : 'voice' }
                : undefined;
            } catch {
              return undefined;
            }
          })()
        : undefined,
    viewOnce: m.view_limit != null,
    viewsLeft: m.views_left,
    viewed: m.view_limit != null && (m.views_left ?? 1) <= 0,

    forwardCount: m.forward_count ?? 0,
    sourceChannelId: m.source_channel_id,
    sourcePostId: m.source_post_id,
    sourceChatId: m.source_chat_id,
    sourceMessageId: m.source_message_id,
  };
  if (deleted) return base;
  const quoted = readQuoted(m.content);
  if (quoted) {
    base.quoted = quoted;
    base.replyTo = replyOfQuoted(quoted, base.fromMe, meId);
  }

  // System notices carry a machine-readable body, so the client can render
  // them in the reader's language and name the actor from their own list
  // rather than showing a sentence the server guessed at.
  if ((m.message_type || '').toLowerCase() === 'system') {
    const parts = m.content.split(':');
    if (parts[0] === 'disappearing' && parts.length >= 3) {
      return {
        ...base,
        text: '',
        system: true,
        systemEvent: {
          kind: 'disappearing',
          seconds: Number(parts[1]) || 0,
          actorId: parts[2],
        },
      };
    }
    if (parts[0] === 'nickname' && parts.length >= 2) {
      return {
        ...base,
        text: '',
        system: true,
        systemEvent: { kind: 'nickname', actorId: parts[1] },
      };
    }
    if (parts[0] === 'group' && parts.length >= 3) {
      type GroupSystemEvent = Extract<NonNullable<Message['systemEvent']>, { kind: 'group' }>;
      const event = parts[1] as GroupSystemEvent['event'];
      const actorId = parts[2];
      const ids = parts[3] ? parts[3].split(',').filter(Boolean) : [];
      return {
        ...base,
        text: '',
        system: true,
        systemEvent: {
          kind: 'group',
          event,
          actorId,
          ...(event === 'members_added' ? { targetIds: ids } : {}),
          ...(event === 'member_removed'
            ? {
                targetId: parts[3],
                ...(parts[4]
                  ? { targetName: decodeURIComponent(parts.slice(4).join(':')) }
                  : {}),
              }
            : {}),
          ...(event === 'role_changed' ? { targetId: parts[3], role: parts[4] } : {}),
          ...(event === 'admin_handoff' ? { targetId: parts[3] } : {}),
          ...(event === 'achievement_created' ? { achievementId: parts[3] } : {}),
          ...(event === 'achievement_awarded' ? { achievementId: parts[3], targetId: parts[4] } : {}),
          // Moderation (#333).
          ...(event === 'member_muted' ? { targetId: parts[3], until: Number(parts[4]) || undefined } : {}),
          ...(event === 'member_unmuted' || event === 'member_unbanned' ? { targetId: parts[3] } : {}),
          ...(event === 'member_banned'
            ? {
                targetId: parts[3],
                ...(parts[4] ? { targetName: decodeURIComponent(parts.slice(4).join(':')) } : {}),
              }
            : {}),
        },
      };
    }
    if (parts[0] === 'bot' && parts.length >= 4) {
      const event = parts[1];
      if (event === 'added' || event === 'removed' || event === 'read_all' || event === 'moderate') {
        return {
          ...base,
          text: '',
          system: true,
          systemEvent: {
            kind: 'bot',
            event,
            actorId: parts[2],
            botId: parts[3],
            ...(event === 'read_all' || event === 'moderate' ? { on: parts[4] === 'on' } : {}),
          },
        };
      }
    }
    return { ...base, text: '', system: true, systemEvent: { kind: 'joined' } };
  }


  const mt = (m.message_type || 'text').toLowerCase();
  if (mt === 'image' || mt === 'video' || mt === 'audio') {
    const decoded = decodeMediaContent(m.content);
    const uri = ownMediaURL(decoded?.url);
    if (decoded && uri) {
      const media: MediaAttachment = {
        type: mt as 'image' | 'video' | 'audio',
        uri,
        // Present only for encrypted blobs; older messages have none.
        key: decoded.key && decoded.nonce ? { key: decoded.key, nonce: decoded.nonce } : null,
        // The wire type is opaque for encrypted blobs, so the cache needs
        // the real one to pick a file extension the players understand.
        mime: decoded.gif ? 'image/gif' : mimeForType(mt),
        ...(decoded.gif ? { gif: true } : {}),
        ...(decoded.w && decoded.h ? { width: decoded.w, height: decoded.h } : {}),
        ...(decoded.ms ? { durationSec: Math.max(1, Math.round(decoded.ms / 1000)) } : {}),
      };
      return {
        ...base,
        text: decoded.caption,
        media,
      };
    }
    if (decoded?.caption) return { ...base, text: decoded.caption };
  }

  // Stickers and documents also carry encoded media content. Without these
  // the JSON envelope fell through to `text` and rendered as raw
  // {"url":…,"caption":…} once the message came back from the server.
  if (mt === 'sticker') {
    const decoded = decodeMediaContent(m.content);
    const uri = ownMediaURL(decoded?.url);
    if (decoded && uri) {
      return {
        ...base,
        text: '',
        attachment: {
          kind: 'sticker',
          uri,
          ...stickerSound(m.content),
          width: STICKER_BUBBLE_SIZE,
          height: STICKER_BUBBLE_SIZE,
        },
      };
    }
    if (decoded?.caption) return { ...base, text: decoded.caption };
  }

  // A nudge or a wink (#126), once its body is open. Read strictly: a wink
  // this build does not know falls through to the generic handling below,
  // which never shows JSON to anyone.
  if (mt === 'nudge' || mt === 'wink') {
    const fun = parseFunPayload(m.content);
    if (fun) return { ...base, text: '', attachment: fun };
  }

  // Whether an imported conversation is ours (#771): the question is sealed,
  // the answers come beside it.
  if (mt === 'import_request') {
    const ask = parseAsk(m.content);
    const a = m.import_answers;
    if (ask) {
      return {
        ...base,
        text: '',
        attachment: { kind: 'import_request', ask, ...(a ? { answers: { ours: a.ours, notOurs: a.not_ours, mine: a.mine } } : {}) },
      };
    }
  }

  // Rich attachments round-trip as JSON in the body.
  if (mt === 'location' || mt === 'contact' || mt === 'poll' || mt === 'event' || mt === 'game') {
    try {
      const { quoted: _, ...sent } = JSON.parse(m.content) as MessageAttachment & { quoted?: unknown };
      // Only what the message says it is: a sticker or a document inside a
      // poll would come in without its address having been looked at.
      const parsed = sent?.kind === mt ? sent : null;
      if (parsed?.kind === 'contact') {
        const { avatarUri, ...card } = parsed;
        const own = ownMediaURL(avatarUri);
        return { ...base, text: '', attachment: { ...card, ...(own ? { avatarUri: own } : {}) } };
      }
      if (parsed?.kind === 'poll' && m.poll_votes) {
        // Counts live in their own table, not in the body — the body is
        // end-to-end encrypted, so it could never carry a shared tally.
        // Whatever numbers the author happened to serialise are stale.
        const tally = m.poll_votes;
        return {
          ...base,
          text: '',
          attachment: {
            ...parsed,
            options: parsed.options.map((o) => ({
              ...o,
              votes: tally.counts[o.id] ?? 0,
              voted: tally.mine.includes(o.id),
            })),
          },
        };
      }
      if (parsed) return { ...base, text: '', attachment: parsed };
    } catch {
      /* fall through to plain text */
    }
  }

  if (mt === 'document') {
    const decoded = decodeMediaContent(m.content);
    const url = ownMediaURL(decoded?.url);
    if (decoded && url) {
      const name = decoded.caption || 'file';
      const ext = name.includes('.') ? name.split('.').pop()!.toUpperCase() : '';
      return {
        ...base,
        text: '',
        attachment: {
          kind: 'document',
          name,
          ext,
          sizeLabel: '',
          // Carried so the row can fetch and decrypt on demand.
          url,
          key: decoded.key && decoded.nonce ? { key: decoded.key, nonce: decoded.nonce } : null,
        },
      };
    }
    if (decoded?.caption) return { ...base, text: decoded.caption };
  }
  // Decrypted already and failed: say so in words, not as a raw placeholder,
  // and flag it so the thread can explain why (and later offer recovery).
  if (isUnopenedBody(m.content)) {
    return { ...base, text: t('chat.sealed_message'), sealed: true };
  }
  // Client-E2EE envelope: keep ciphertext until async decrypt fills in.
  if (isEnvelope(m.content)) {
    return { ...base, text: PENDING_TEXT };
  }
  // A text body may carry a link card next to the words (#353).
  if (mt === 'text' || mt === 'reply') {
    // A bot's interactive message (#325), checked before it is drawn.
    if (isInteractiveBody(m.content)) {
      const { text, interactive } = decodeBotBody(m.content);
      return interactive ? { ...base, text, interactive } : { ...base, text };
    }
    const { text, preview, story, replies, gif, waits, mod } = decodeTextBody(m.content);
    return {
      ...base,
      text,
      ...(gif ? { media: gifMedia(gif) } : {}),
      ...(preview ? { linkPreview: preview } : {}),
      ...(waits ? { linkWait: true } : {}),
      ...(story ? { storyReply: story } : {}),
      ...(replies ? { moreReplyIds: replies } : {}),
      ...(mod ? { mod } : {}),
    };
  }
  // A body this app could not use, which is for a machine to read.
  if (!base.call && isMachineText(m.content)) return { ...base, text: t('chat.message') };
  return base;
}

/**
 * Decrypt envelope content when possible. For outbound messages we decrypt
 * with the peer's session (same root key). Returns original text on failure.
 */
export async function decryptMessageContent(
  m: MessageDTO,
  meId?: string | null,
  peerUserId?: string | null,
  opts?: { history?: boolean },
): Promise<string> {
  // A group envelope opens with a sender key, not a pairwise session. When
  // the key has not arrived yet we fetch and retry once, rather than handing
  // back the ciphertext to be rendered as gibberish.
  if (isGroupEnvelope(m.content)) {
    // Every step can throw (a malformed header, the key store), and a throw
    // here used to take the whole thread down with it, not just this message.
    try {
      const chatId = String(m.chat_id);
      const first = await decryptFromGroup(chatId, m.content, opts);
      if (first != null) return first;
      try {
        await syncGroupKeys(chatId);
      } catch {
        return '[encrypted]';
      }
      const second = await decryptFromGroup(chatId, m.content, opts);
      if (second != null) return second;
      // Still sealed after syncing: the sender may not have been able to reach
      // us when the key went out. Ask them for it (#584).
      requestMissingGroupKey(chatId, m.content);
      return '[encrypted]';
    } catch {
      return '[encrypted]';
    }
  }

  if (!isEnvelope(m.content)) return m.content;
  // For messages we sent, peer is the other party; for received, sender is
  // peer. A message with no sender has no session to look up: the account is
  // gone and so is the pairwise state, so it stays sealed.
  const sessionPeer =
    meId && m.sender_id === meId ? peerUserId ?? undefined : m.sender_id;
  if (!sessionPeer) return m.content;
  try {
    return await decryptFromPeer(sessionPeer, m.content, opts);
  } catch {
    return '[encrypted]';
  }
}

/** The sound a sticker message carries, as an attachment field, or nothing. */
function stickerSound(content: string): { audioUri?: string } {
  const audio = stickerAudioOf(content);
  const audioUri = ownMediaURL(audio);
  return audioUri ? { audioUri } : {};
}

export function formatMsgTime(iso: string): string {
  // Hermes answers a bad date with the text "Invalid Date", not an error. An
  // event that arrives with no time of its own happened just now.
  const when = new Date(iso);
  const shown = Number.isNaN(when.getTime()) ? new Date() : when;
  return shown.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

/** Collapse reaction rows into the UI shape { emoji, count, mine }. */
export function collapseReactions(
  rows: ReactionDTO[],
  meId?: string | null,
): { emoji: string; count: number; mine: boolean }[] {
  const map = new Map<string, { emoji: string; count: number; mine: boolean }>();
  for (const r of rows) {
    const cur = map.get(r.emoji) ?? { emoji: r.emoji, count: 0, mine: false };
    cur.count += 1;
    if (meId && r.user_id === meId) cur.mine = true;
    map.set(r.emoji, cur);
  }
  return Array.from(map.values());
}

/** Numeric server id if the bubble id is an API id; null for optimistic temps. */
export function serverMessageId(id: string): number | null {
  if (!/^\d+$/.test(id)) return null;
  const n = Number(id);
  return Number.isFinite(n) ? n : null;
}
