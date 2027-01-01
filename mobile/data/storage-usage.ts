/**
 * How much of the media kept on this phone belongs to each chat, and how much
 * of it could be downloaded again. Pure: the files and the messages are handed
 * in.
 */

/**
 * The server keeps a file for 30 days, counted again each time it is sent on.
 * One day less here, so that nothing is promised on its last day.
 */
export const STILL_ON_SERVER_MS = 29 * 24 * 60 * 60 * 1000;

export type MediaRef = { chatId: string; body: string; createdAt: string };

export type Usage = {
  bytes: number;
  ids: string[];
  /** Files of recent messages, which the server should still have. */
  recentBytes: number;
  recentIds: string[];
};

const none = (): Usage => ({ bytes: 0, ids: [], recentBytes: 0, recentIds: [] });

export function storageByChat(
  files: ReadonlyMap<string, number>,
  refs: readonly MediaRef[],
  now: number,
): { chats: Map<string, Usage>; other: Usage; total: number } {
  const owners = new Map<string, { chats: Set<string>; newest: number }>();
  for (const ref of refs) {
    const at = Date.parse(ref.createdAt) || 0;
    for (const [, id] of ref.body.matchAll(/media\/([0-9a-f-]{36})\/file/gi)) {
      if (!files.has(id)) continue;
      const owner = owners.get(id) ?? { chats: new Set<string>(), newest: 0 };
      owner.chats.add(ref.chatId);
      owner.newest = Math.max(owner.newest, at);
      owners.set(id, owner);
    }
  }

  const chats = new Map<string, Usage>();
  const other = none();
  let total = 0;
  for (const [id, bytes] of files) {
    total += bytes;
    const owner = owners.get(id);
    // A file in two chats is neither's: clearing one must not empty the other.
    const chatId = owner?.chats.size === 1 ? [...owner.chats][0] : null;
    const usage = chatId ? (chats.get(chatId) ?? none()) : other;
    if (chatId) chats.set(chatId, usage);
    usage.bytes += bytes;
    usage.ids.push(id);
    if (chatId && now - owner!.newest < STILL_ON_SERVER_MS) {
      usage.recentBytes += bytes;
      usage.recentIds.push(id);
    }
  }
  return { chats, other, total };
}
