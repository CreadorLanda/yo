/**
 * A push too big for the 4 KB every push service allows arrives without its
 * ciphertext, marked `content_omitted` (#480). This fetches that one message.
 *
 * `before` is exclusive, so a page of one below id+1 is exactly that message.
 * The lister is passed in so this stays free of the network layer.
 */
export type MessageLister = (
  chatId: string,
  limit: number,
  before?: number,
) => Promise<{ id: number | string; content: string }[] | null | undefined>;

export async function fetchOmittedContent(
  chatId: string,
  messageId: number,
  list: MessageLister,
): Promise<string | null> {
  if (!Number.isFinite(messageId) || messageId <= 0) return null;
  const page = await list(chatId, 1, messageId + 1);
  const found = page?.find((m) => Number(m.id) === messageId);
  return found?.content ?? null;
}
