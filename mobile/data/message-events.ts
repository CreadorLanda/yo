import type { Message } from '@/data/mock';
import { applyReceipt } from '@/data/receipts';

/**
 * What a live event does to the messages on screen. Pure, so it can be tested
 * without a socket or a screen.
 */

/**
 * An edit laid over the message on screen. The event names what was written and
 * when; it says nothing about the reader's star, the ticks or the views left, and
 * taking its silence for "none" cleared them until the chat was reopened.
 */
export function withEdit(shown: Message, edited: Message): Message {
  return {
    ...shown,
    ...edited,
    status: shown.status,
    isStarred: shown.isStarred,
    isUnread: shown.isUnread,
    viewsLeft: shown.viewsLeft,
    viewed: shown.viewed,
    expiresAt: edited.expiresAt ?? shown.expiresAt,
    senderAvatarUri: edited.senderAvatarUri || shown.senderAvatarUri,
    // The words changed, and the card belongs to the words.
    linkPreview: edited.linkPreview,
    linkWait: edited.linkWait,
    // And so does what a mod draws in their place.
    mod: edited.mod,
  };
}

type ReceiptState = { message_id?: number; delivered_to?: number; read_by?: number; recipients?: number };
export type ReceiptEvent = ReceiptState & {
  status?: string;
  /** The messages before it that the same read covers. */
  earlier?: ReceiptState[];
};

/** Ticks for the message a receipt names and the ones it covers. */
export function applyReceipts<T extends Pick<Message, 'id' | 'status' | 'fromMe'> & Partial<Message>>(
  list: T[],
  ev: ReceiptEvent,
): T[] {
  const states = new Map<string, ReceiptState>();
  for (const s of [ev, ...(ev.earlier ?? [])]) if (s.message_id) states.set(String(s.message_id), s);
  let changed = false;
  const next = list.map((m) => {
    const state = states.get(m.id);
    const after = state ? applyReceipt(m, { ...state, status: ev.status }) : m;
    if (after !== m) changed = true;
    return after;
  });
  return changed ? next : list;
}

/**
 * The last receipts, laid over messages as they land.
 *
 * A receipt can beat the message it is about: the other phone says "got it"
 * while this one still waits for the answer to its send, or opens the echo.
 * Nothing on screen had that id yet, and the tick was lost until the chat was
 * opened again.
 */
export function receiptLog(keep = 50) {
  let last: ReceiptEvent[] = [];
  return {
    add(ev: ReceiptEvent) {
      last = [...last, ev].slice(-keep);
    },
    over<T extends Pick<Message, 'id' | 'status' | 'fromMe'> & Partial<Message>>(list: T[]): T[] {
      return last.reduce((l, ev) => applyReceipts(l, ev), list);
    },
  };
}
