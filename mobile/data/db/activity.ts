import { getDB } from './index';

/**
 * Group mentions for the activity tab (#547), in the encrypted file. The
 * text never leaves the device: the server cannot read it.
 */
export type MentionActivityRow = {
  chatId: string;
  messageId: number;
  senderName: string;
  chatTitle: string;
  snippet: string;
  createdAt: string;
  read: boolean;
};

/**
 * Keep a mention, once however many ways it is found: a push, the chat list,
 * the chat itself. A later find fills in the sender's name when the first had
 * none, and can only turn an entry read, never unread again.
 */
export async function addMentionActivity(row: MentionActivityRow): Promise<void> {
  const db = await getDB();
  await db.execute(
    `INSERT INTO mention_activity (chat_id, message_id, sender_name, chat_title, snippet, created_at, read)
     VALUES (?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(chat_id, message_id) DO UPDATE SET
       sender_name = CASE WHEN mention_activity.sender_name = '' THEN excluded.sender_name ELSE mention_activity.sender_name END,
       read        = MAX(mention_activity.read, excluded.read)`,
    [row.chatId, row.messageId, row.senderName, row.chatTitle, row.snippet, row.createdAt, row.read ? 1 : 0],
  );
}

export async function listMentionActivity(limit = 100): Promise<MentionActivityRow[]> {
  const db = await getDB();
  const res = await db.execute(
    'SELECT * FROM mention_activity ORDER BY created_at DESC LIMIT ?',
    [limit],
  );
  return (res.rows ?? []).map((row) => {
    const r = row as Record<string, unknown>;
    return {
      chatId: String(r.chat_id),
      messageId: Number(r.message_id),
      senderName: String(r.sender_name ?? ''),
      chatTitle: String(r.chat_title ?? ''),
      snippet: String(r.snippet ?? ''),
      createdAt: String(r.created_at),
      read: Number(r.read) === 1,
    };
  });
}

export async function markMentionActivityRead(chatId?: string, messageId?: number): Promise<void> {
  const db = await getDB();
  if (chatId === undefined) {
    await db.execute('UPDATE mention_activity SET read = 1 WHERE read = 0');
    return;
  }
  await db.execute('UPDATE mention_activity SET read = 1 WHERE chat_id = ? AND message_id = ?', [chatId, messageId ?? 0]);
}

export async function wipeMentionActivity(): Promise<void> {
  const db = await getDB();
  await db.execute('DELETE FROM mention_activity');
}
