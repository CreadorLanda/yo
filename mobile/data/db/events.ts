import type { EventAnswer, EventTally } from '@/data/event-tally';
import { getDB } from '@/data/db';

/** One event's numbers, and the answer not yet sent. */
export type EventRow = { messageId: string; chatId: string; server: EventTally; pending?: EventAnswer | '' };

type Row = {
  message_id: string;
  chat_id: string;
  going: number;
  maybe: number;
  declined: number;
  mine: string;
  pending: string | null;
};

export async function loadEventRows(): Promise<EventRow[]> {
  const db = await getDB();
  const res = await db.execute('SELECT message_id, chat_id, going, maybe, declined, mine, pending FROM event_rsvps');
  return ((res.rows ?? []) as unknown as Row[]).map((r) => ({
    messageId: r.message_id,
    chatId: r.chat_id,
    server: { counts: { going: r.going, maybe: r.maybe, no: r.declined }, mine: r.mine as EventAnswer | '' },
    ...(r.pending === null ? {} : { pending: r.pending as EventAnswer | '' }),
  }));
}

/** An empty `chatId` keeps the one already there. */
export async function saveEventRow(row: EventRow): Promise<void> {
  const db = await getDB();
  const { counts, mine } = row.server;
  await db.execute(
    `INSERT INTO event_rsvps (message_id, chat_id, going, maybe, declined, mine, pending)
     VALUES (?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(message_id) DO UPDATE SET
       chat_id = CASE WHEN excluded.chat_id = '' THEN event_rsvps.chat_id ELSE excluded.chat_id END,
       going = excluded.going, maybe = excluded.maybe, declined = excluded.declined,
       mine = excluded.mine, pending = excluded.pending`,
    [row.messageId, row.chatId, counts.going, counts.maybe, counts.no, mine, row.pending ?? null],
  );
}
