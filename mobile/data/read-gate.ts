/**
 * Read receipts wait for the conversation to be in front of the reader.
 *
 * On Android the chat socket can stay alive with the app in the background,
 * so a message arriving then used to be marked read — blue ticks for the
 * sender, and the disappearing-message timer started — with nobody having
 * seen it. A read that cannot go out yet is remembered per chat, and the
 * newest one goes out when the app is visible again.
 */
export function createReadGate(
  isVisible: () => boolean,
  sendRead: (chatId: string, messageId: number) => void,
) {
  const deferred = new Map<string, number>();
  return {
    /** Mark `messageId` read now if the reader can see it, else when they return. */
    readOrDefer(chatId: string, messageId: number) {
      if (isVisible()) {
        deferred.delete(chatId);
        sendRead(chatId, messageId);
        return;
      }
      deferred.set(chatId, Math.max(deferred.get(chatId) ?? 0, messageId));
    },
    /** Send the newest read that had to wait, if any. */
    flush(chatId: string) {
      const messageId = deferred.get(chatId);
      if (messageId == null) return;
      deferred.delete(chatId);
      sendRead(chatId, messageId);
    },
  };
}
