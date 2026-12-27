import { useEffect, useRef, type Dispatch, type SetStateAction } from 'react';

import { rowKey } from '@/data/land-sent';
import { addLinkCard, CARD_TAKEN_MS, onLinkCard } from '@/data/link-card';
import { encodeTextBody, firstLink, type LinkPreview } from '@/data/link-preview';
import { fetchLinkPreview, readyPreview } from '@/data/link-preview-fetch';
import type { Message } from '@/data/mock';
import { encryptForChat } from '@/data/outbox';

const withCard = (m: Message, card: LinkPreview | null): Message => {
  const { linkWait: _, ...rest } = m;
  return card ? { ...rest, linkPreview: card } : rest;
};

/**
 * Puts the card on my messages that went without one, as soon as it is made:
 * the ones just sent, and those of the last day that the app was closed on.
 */
export function useLateCards(chatId: string | undefined, messages: Message[], setMessages: Dispatch<SetStateAction<Message[]>>) {
  const asked = useRef(new Set<string>());

  useEffect(() => {
    if (!chatId) return;
    return onLinkCard(chatId, (id, card) =>
      setMessages((prev) => prev.map((m) => (m.id === id && m.linkWait ? withCard(m, card) : m))),
    );
  }, [chatId, setMessages]);

  useEffect(() => {
    if (!chatId) return;
    const waiting = messages.filter((m) => m.fromMe && m.linkWait && !m.deletedAt);
    if (waiting.length === 0) return;
    const ready = () =>
      setMessages((prev) =>
        prev.map((m) => {
          const card = m.fromMe && m.linkWait ? readyPreview(firstLink(m.text) ?? '') : undefined;
          return card ? withCard(m, card) : m;
        }),
      );
    // Asked every time, not once: the server's copy of a message can take the
    // place of the one on screen, and that copy waits still.
    if (waiting.some((m) => readyPreview(firstLink(m.text) ?? ''))) ready();
    for (const m of waiting) {
      const row = rowKey(m);
      if (asked.current.has(row)) continue;
      asked.current.add(row);
      const id = Number(m.id);
      if (!Number.isInteger(id)) {
        // On its way: the outbox adds the card once it lands. Here it only shows.
        void fetchLinkPreview(firstLink(m.text)!).then((card) => card && ready());
      } else if (!m.edited && Date.now() - Date.parse(m.sentAt ?? '') < CARD_TAKEN_MS) {
        void addLinkCard(chatId, id, encodeTextBody(m.text, null, m.storyReply, m.moreReplyIds, undefined, true, m.mod, m.quoted), encryptForChat);
      }
    }
  }, [chatId, messages, setMessages]);
}
