import type { Message } from '@/data/mock';

/**
 * What the ticks of a message you sent say.
 *
 * `recipients` is how many people it is for. In a direct chat that is one and
 * the first receipt settles it. In a group, "read" means everyone read it:
 * with the first reader turning the ticks blue the sender was told their
 * message had been seen when most of the room had not.
 */
export function tickStatus(
  deliveredTo: number | undefined,
  readBy: number | undefined,
  recipients: number | undefined,
): 'sent' | 'delivered' | 'read' {
  const total = recipients && recipients > 0 ? recipients : 1;
  if ((readBy ?? 0) >= total) return 'read';
  if ((deliveredTo ?? 0) >= total) return 'delivered';
  return 'sent';
}

type ReceiptEvent = {
  message_id?: number;
  status?: string;
  delivered_to?: number;
  read_by?: number;
  recipients?: number;
};

/**
 * A live receipt applied to a message. A group's event carries the counts,
 * which are used as they are; a direct chat's carries only the status, and a
 * message never goes back from read to delivered.
 */
export function applyReceipt<T extends Pick<Message, 'status' | 'fromMe'> & Partial<Message>>(
  m: T,
  ev: ReceiptEvent,
): T {
  if (!m.fromMe) return m;
  if (ev.recipients && ev.recipients > 0) {
    const status = tickStatus(ev.delivered_to, ev.read_by, ev.recipients);
    // Counts only ever grow; an out-of-order event must not walk them back.
    if (status === 'sent' || status === m.status || m.status === 'read') return m;
    return { ...m, status };
  }
  const status = ev.status === 'read' ? 'read' : 'delivered';
  if (m.status === 'read' || m.status === status) return m;
  return { ...m, status };
}
