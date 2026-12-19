import { postReceipts } from '@/data/api/messages';

/**
 * Tell the sender a message reached this phone.
 *
 * "Delivered" used to go out only from the open conversation, so a message
 * that arrived while the list was showing, or by push, stayed on one tick
 * until the chat was opened and then jumped straight to blue. Anything that
 * learns of a message calls this; each id is acknowledged once per session.
 */
const acked = new Set<string>();

export function ackDelivered(chatId: string, messageId: number | null | undefined): void {
  if (!messageId || !chatId) return;
  const key = `${chatId}:${messageId}`;
  if (acked.has(key)) return;
  acked.add(key);
  postReceipts(chatId, [messageId], 'delivered').catch(() => {
    // Offline: let a later arrival or the next open try again.
    acked.delete(key);
  });
}

/** The chat screen acknowledges in bulk; remember so the list does not repeat it. */
export function noteDelivered(chatId: string, messageIds: number[]): void {
  for (const id of messageIds) acked.add(`${chatId}:${id}`);
}

/** A `message.new` event seen anywhere in the app: acknowledge it unless it is ours. */
export function ackIncomingEvent(
  evt: { chat_id?: string; payload?: unknown } | undefined,
  meId: string | null | undefined,
): void {
  const p = evt?.payload as { id?: number; chat_id?: string; sender_id?: string | null } | undefined;
  if (!p || !meId || p.sender_id === meId) return;
  ackDelivered(evt?.chat_id ?? p.chat_id ?? '', p.id);
}
