import { encodeMediaContent } from '@/data/api/media';
import { isGifLink } from '@/data/gif/link';
import { encodeTextBody } from '@/data/link-preview';
import { PENDING_TEXT } from '@/data/message-sync';
import type { Message } from '@/data/mock';
import { encodeStickerContent } from '@/data/sticker-audio';

/**
 * What a forwarded message is at the other end: its type and its body, before
 * it is sealed for the new chat.
 *
 * A file's address and key are inside the body, which only the first chat can
 * open. Forwarding the words alone left whoever got them with an empty
 * message, so a body with both is written again for the new one.
 *
 * Null for what does not leave its chat: what is seen only once, not even its
 * words, and what would be an empty message at the other end.
 */
export type Forwarded = { type: string; body: string; mediaIds: string[] };

const FILE = /\/api\/media\/([0-9a-f-]{36})\/file$/i;

/** The words of a message that may be copied: none of one with a view limit. */
export const copyText = (m: Message): string => (m.viewOnce ? '' : m.text);

export function forwardBody(m: Message): Forwarded | null {
  if (m.viewOnce || m.deletedAt || m.sealed || m.system || m.call) return null;
  const { media, attachment } = m;
  // With the card it has: the new chat's people do not get it any other way.
  const words: Forwarded = { type: 'text', body: encodeTextBody(m.text, media || attachment ? null : m.linkPreview, null, undefined, undefined, undefined, m.mod), mediaIds: [] };
  if (media) {
    if (media.gif && isGifLink(media.uri)) {
      return { ...words, body: encodeTextBody('', null, null, undefined, { url: media.uri, w: media.width, h: media.height }) };
    }
    const file = FILE.exec(media.uri);
    // Still on its way to the server.
    if (!file) return null;
    const shape = { w: media.width, h: media.height, ms: media.durationSec ? media.durationSec * 1000 : undefined, gif: media.gif };
    return { type: media.type, body: encodeMediaContent(file[0], m.text, media.key, shape), mediaIds: [file[1]] };
  }
  if (attachment?.kind === 'sticker') {
    const [picture, sound] = [FILE.exec(attachment.uri), FILE.exec(attachment.audioUri ?? '')];
    if (!picture) return null;
    return { type: 'sticker', body: encodeStickerContent(picture[0], sound?.[0]), mediaIds: [picture[1], ...(sound ? [sound[1]] : [])] };
  }
  if (attachment?.kind === 'document') {
    const file = FILE.exec(attachment.url ?? '');
    return file && { type: 'document', body: encodeMediaContent(file[0], attachment.name, attachment.key), mediaIds: [file[1]] };
  }
  return attachment || !m.text.trim() || m.text === PENDING_TEXT ? null : words;
}
