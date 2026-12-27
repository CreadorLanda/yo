import type { Message, ReplyRef } from '@/data/mock';
import { QUOTED_ICONS, type Quoted, type QuotedKind } from '@/data/quoted';
import { t } from '@/i18n';

/** How the quote of an imported message (`quoted.ts`) is drawn. */
const LABELS: Record<QuotedKind, () => string> = {
  image: () => t('chat.photo'),
  gif: () => 'GIF',
  video: () => t('chat.video'),
  audio: () => t('chat.voice_message'),
  sticker: () => t('chat.sticker'),
  document: () => t('chat.attach_document'),
};

/** The quote as a bubble draws it. `mine`: this account sent the reply. */
export function replyOfQuoted(q: Quoted, mine: boolean, meId?: string | null): ReplyRef {
  return {
    // Only the importer has the message to go to.
    id: (mine && q.ref) || 'quoted',
    text: q.text || LABELS[q.kind!](),
    fromMe: !!q.by && q.by === meId,
    via: 'whatsapp',
    ...(q.by ? { senderId: q.by } : {}),
    ...(q.kind ? { icon: QUOTED_ICONS[q.kind] } : {}),
  };
}

/** Puts a name on each quote that came with only an account. The same list when there is none to put. */
export function nameQuotes(list: Message[], nameOf: (userId: string) => string | undefined): Message[] {
  let changed = false;
  const out = list.map((m) => {
    const r = m.replyTo;
    if (!r?.via || r.fromMe || r.senderName || !r.senderId) return m;
    const senderName = nameOf(r.senderId);
    if (!senderName) return m;
    changed = true;
    return { ...m, replyTo: { ...r, senderName } };
  });
  return changed ? out : list;
}
