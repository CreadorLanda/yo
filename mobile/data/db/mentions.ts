import { getDB } from './index';

/**
 * Unread mentions of the signed-in account (#385), in the encrypted file.
 *
 * Only which chat and which message: the text stays with the message.
 */

export async function addUnreadMention(chatId: string, messageId: number, createdAt: string): Promise<void> {
  const db = await getDB();
  await db.execute(
    `INSERT INTO unread_mentions (chat_id, message_id, created_at) VALUES (?, ?, ?)
     ON CONFLICT(chat_id, message_id) DO NOTHING`,
    [chatId, messageId, createdAt],
  );
}

/** Each chat with an unread mention, and when the latest of them was sent. */
export async function listChatsWithUnreadMentions(): Promise<[string, string][]> {
  const db = await getDB();
  const res = await db.execute('SELECT chat_id, MAX(created_at) AS latest FROM unread_mentions GROUP BY chat_id');
  return (res.rows ?? []).map((row) => {
    const r = row as { chat_id: string; latest: string };
    return [String(r.chat_id), String(r.latest)];
  });
}

export async function clearUnreadMentions(chatId: string): Promise<void> {
  const db = await getDB();
  await db.execute('DELETE FROM unread_mentions WHERE chat_id = ?', [chatId]);
}

export async function wipeUnreadMentions(): Promise<void> {
  const db = await getDB();
  await db.execute('DELETE FROM unread_mentions');
}
