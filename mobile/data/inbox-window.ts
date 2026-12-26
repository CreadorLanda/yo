/**
 * The 24 hours to answer someone on Instagram and Facebook (#337). They are
 * Meta's rule: outside them only the app itself can write. Pure, for tests.
 */
import type { InboxThreadDTO } from '@/data/api/inbox';

const MIN = 60_000;
/** From here on the time left is shown as running out. */
const SOON_MS = 2 * 60 * MIN;

export type ReplyWindow = { open: false } | { open: true; left: string; soon: boolean };

/** How long is left to answer. A moment too short to be shown is still a minute. */
export function replyWindow(thread: Pick<InboxThreadDTO, 'reply_until'>, now = Date.now()): ReplyWindow {
  const ms = Date.parse(thread.reply_until ?? '') - now;
  if (!(ms > 0)) return { open: false };
  const all = Math.max(1, Math.floor(ms / MIN));
  const h = Math.floor(all / 60);
  const min = all % 60;
  return { open: true, soon: ms < SOON_MS, left: h === 0 ? `${min} min` : min === 0 || h >= 3 ? `${h} h` : `${h} h ${min} min` };
}

/** What an app takes in one message is counted in bytes. */
export const byteLength = (text: string): number => new TextEncoder().encode(text).length;

/** What the app is called, also one this version does not know. */
export const inboxAppName = (app: string): string =>
  ({ instagram: 'Instagram', facebook: 'Facebook' })[app] ?? app.charAt(0).toUpperCase() + app.slice(1);
