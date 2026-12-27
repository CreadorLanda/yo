import { isGifLink } from '@/data/gif/link';
import type { Message, ReplyRef } from '@/data/mock';
import { webPlayOf } from '@/data/web-games/model';
import { webGameName } from '@/data/web-games/names';
import { t } from '@/i18n';

/** The words that stand for a message in a quote: its text, or what it is. */
export function replySnippet(m: Message): string {
  if (m.deletedAt) return t(m.fromMe ? 'chat.deleted_self' : 'chat.deleted_other');
  if (m.viewOnce) return t('chat.view_once');
  if (m.attachment) {
    const a = m.attachment;
    if (a.kind === 'document') return a.name || t('chat.attach_document');
    if (a.kind === 'location') return a.live ? t('chat.live_location') : t('chat.attach_location');
    if (a.kind === 'contact') return a.name || t('chat.attach_contact');
    if (a.kind === 'sticker') return t('chat.sticker');
    if (a.kind === 'poll') return a.question || t('chat.poll_label');
    if (a.kind === 'event') return a.title || t('chat.event_label');
    if (a.kind === 'wink') {
      const name = a.custom ? a.custom.name || t('chat.wink_custom') : t(`chat.wink_${a.wink}`);
      return `${t('chat.wink_label')}: ${name}`;
    }
    if (a.kind === 'nudge') return t('chat.nudge_label');
    if (a.kind === 'import_request') return t('wa_import.ask_label');
    // The name in our own list: the one in the message is whatever was written there.
    const play = webPlayOf(a);
    if (play) return webGameName(play.id) ?? t('webgames.game');
    return t('chat.game_invite');
  }
  if (m.media) {
    if (m.media.type === 'audio') return t('chat.voice_message');
    return m.text.trim() || (m.media.gif ? 'GIF' : t(m.media.type === 'video' ? 'chat.video' : 'chat.photo'));
  }
  return m.text;
}

/** The icon beside those words. */
export function replyIcon(m: Message): string | undefined {
  if (m.deletedAt) return 'ban-outline';
  if (m.viewOnce) return 'eye-outline';
  if (m.attachment) {
    const k = m.attachment.kind;
    if (k === 'document') return 'document-text';
    if (k === 'location') return 'location';
    if (k === 'contact') return 'person';
    if (k === 'sticker') return 'happy';
    if (k === 'poll') return 'stats-chart';
    if (k === 'event') return 'calendar';
    if (k === 'wink') return 'happy-outline';
    if (k === 'nudge') return 'pulse';
    if (k === 'import_request') return 'logo-whatsapp';
    return 'game-controller';
  }
  if (m.media) {
    if (m.media.type === 'audio') return 'mic';
    return m.media.type === 'video' ? 'videocam' : 'image';
  }
  return undefined;
}

/**
 * What a reply shows of the message it answers. One function for a reply being
 * written, one arriving and one read from history: the last two used to copy
 * only the text, so an answer to a photo or a voice note quoted an empty box.
 */
export function quoteOf(m: Message): ReplyRef {
  const icon = replyIcon(m);
  // Never the picture of a view-once photo: the quote would keep showing it.
  // Nor one from the GIF search: a quote is no reason to ask the provider for it.
  const photo = m.media?.type === 'image' && !m.viewOnce && !m.deletedAt && !isGifLink(m.media.uri) ? m.media : null;
  return {
    id: m.id,
    text: replySnippet(m) || (m.importNote ?? ''),
    fromMe: m.fromMe,
    senderName: m.senderName,
    ...(m.senderId ? { senderId: m.senderId } : {}),
    ...(m.imported ? { via: m.imported } : {}),
    ...(icon ? { icon } : {}),
    ...(photo ? { photo: { uri: photo.uri, key: photo.key, mime: photo.mime } } : {}),
  };
}
