import type { Message, ReplyRef } from '@/data/mock';
import { quoteOf } from '@/data/reply-preview';

/**
 * Fill in each reply's quote from the message it points at.
 *
 * The server returns only `reply_to_id` — it cannot return the quoted text,
 * because the text is encrypted and it never sees it. So the quote is
 * reconstructed here, from messages already decrypted on this device.
 *
 * Without this a reply showed its quote only while the optimistic bubble was
 * on screen: the moment the server's version replaced it, the quote vanished,
 * and a thread loaded from history had no quotes at all.
 */
export function linkReplies(list: Message[]): Message[] {
  const byId = new Map<string, Message>();
  for (const m of list) byId.set(m.id, m);

  return list.map((m) => {
    const more = m.moreReplyIds ? linkMore(m, byId) : m.moreReplies;
    const target = m.replyToId && !m.replyTo ? byId.get(String(m.replyToId)) : undefined;
    // A reply to something older than the loaded page, or to a message since
    // deleted, keeps its pointer and simply renders without a quote.
    if (!target && more === m.moreReplies) return m;
    return {
      ...m,
      ...(target ? { replyTo: quoteOf(target) } : {}),
      ...(more ? { moreReplies: more } : {}),
    };
  });
}

/** The other quotes of a reply, in order. The same array when nothing was added. */
function linkMore(m: Message, byId: Map<string, Message>): ReplyRef[] | undefined {
  const known = new Map((m.moreReplies ?? []).map((r) => [r.id, r]));
  const quotes = m.moreReplyIds!.flatMap((rid) => {
    const have = known.get(String(rid));
    if (have) return [have];
    const target = byId.get(String(rid));
    return target ? [quoteOf(target)] : [];
  });
  return quotes.length > known.size ? quotes : m.moreReplies;
}

/** Every quote a message shows, oldest first. */
export function quotesOf(m: Message): ReplyRef[] {
  // The ids come from another device: the same message is never quoted twice.
  const others = (m.moreReplies ?? []).filter((r) => r.id !== m.replyTo?.id);
  return m.replyTo ? [m.replyTo, ...others] : others;
}

/**
 * Add one message that arrived live, with its quote filled in from what is
 * already on screen (#367). The history path links a whole page at once;
 * a live reply needs the same, or it shows no quote until the chat reopens.
 *
 * It goes in the server's order. Two messages that arrive together are opened
 * at the same time, and the second can be ready first: put at the end as they
 * came, the conversation read backwards until it was reopened.
 */
export function appendLinked(list: Message[], message: Message): Message[] {
  const linked = linkReplies([...list, message])[list.length];
  const id = numericId(message.id);
  const at = id == null ? -1 : list.findIndex((m) => (numericId(m.id) ?? 0) > id);
  return at < 0 ? [...list, linked] : [...list.slice(0, at), linked, ...list.slice(at)];
}

const numericId = (id: string): number | null => (/^\d+$/.test(id) ? Number(id) : null);
