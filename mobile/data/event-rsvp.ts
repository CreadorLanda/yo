/**
 * Answering a group event (#336), with or without a network.
 *
 * An answer is kept on the phone first and sent when it can be, so it survives
 * the app closing. Only the last one given to each event is sent.
 */
import { AppState } from 'react-native';

import { answerEvent as apiAnswer } from '@/data/api/messages';
import { loadEventRows, saveEventRow } from '@/data/db/events';
import {
  noteTally,
  onTallyChange,
  pendingAnswer,
  resetTallies,
  setPendingAnswer,
  tallyOf,
  type EventAnswer,
} from '@/data/event-tally';
import { appAlert } from '@/data/dialog-store';
import { isDefinitiveFailure, retryDelayMs } from '@/data/outbox-policy';
import { onRealtimeOpen } from '@/data/realtime-keeper';
import { t } from '@/i18n';

/** The chat of each event with an answer waiting. */
const waiting = new Map<string, string>();
let sending = false;
let attempts = 0;
let retry: ReturnType<typeof setTimeout> | null = null;

// Written one after the other, so an older state never lands on a newer one.
let writes: Promise<unknown> = Promise.resolve();
onTallyChange((id) => {
  const entry = tallyOf(id);
  if (!entry) return;
  const row = { messageId: id, chatId: waiting.get(id) ?? '', server: entry.server, pending: entry.pending };
  // Nowhere to keep it on the web: the answer still goes out.
  writes = writes.then(() => saveEventRow(row)).catch(() => {});
});

/** `''` takes back the answer. */
export function answerEvent(chatId: string, messageId: string, answer: EventAnswer | ''): void {
  ensureEventAnswersRunning();
  waiting.set(messageId, chatId);
  setPendingAnswer(messageId, answer);
  attempts = 0;
  void flush();
}

async function flush(): Promise<void> {
  if (sending) return;
  sending = true;
  if (retry) clearTimeout(retry);
  retry = null;
  try {
    for (;;) {
      const next = waiting.entries().next().value as [string, string] | undefined;
      if (!next) break;
      const [id, chatId] = next;
      const answer = pendingAnswer(id);
      if (answer === undefined) {
        waiting.delete(id);
        continue;
      }
      try {
        const tally = await apiAnswer(chatId, Number(id), answer);
        attempts = 0;
        noteTally(id, tally);
      } catch (err) {
        if (!isDefinitiveFailure(err)) {
          attempts += 1;
          retry = setTimeout(() => void flush(), retryDelayMs(attempts));
          break;
        }
        // Gone, or no longer in the group: what the server had stands.
        if (pendingAnswer(id) === answer) appAlert(t('chats.action_failed_title'), t('chats.action_failed_body'));
      }
      // Changed while it was on its way: the new one goes next.
      if (pendingAnswer(id) !== answer) continue;
      setPendingAnswer(id, undefined);
      waiting.delete(id);
    }
  } finally {
    sending = false;
  }
}

let loaded = false;
let listening = false;

/** Reads what was kept on this phone and sends what waited. Safe to call again. */
export function ensureEventAnswersRunning(): void {
  if (loaded) return;
  loaded = true;
  void loadEventRows()
    .then((rows) => {
      for (const row of rows) {
        if (row.pending !== undefined && row.chatId && !waiting.has(row.messageId)) waiting.set(row.messageId, row.chatId);
        // What came from the server since the app opened is newer.
        if (!tallyOf(row.messageId)) noteTally(row.messageId, row.server);
        if (row.pending !== undefined && pendingAnswer(row.messageId) === undefined) {
          setPendingAnswer(row.messageId, row.pending);
        }
      }
      void flush();
    })
    .catch(() => {});
  if (listening) return;
  listening = true;
  AppState.addEventListener('change', (state) => {
    if (state === 'active') void flush();
  });
  onRealtimeOpen(() => void flush());
}

export function resetEventAnswers(): void {
  waiting.clear();
  if (retry) clearTimeout(retry);
  retry = null;
  loaded = false;
  resetTallies();
}
