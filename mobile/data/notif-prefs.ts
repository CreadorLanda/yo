import { readPause } from '@/data/notif-pause';

/**
 * The account's notification switches for messages and groups (Settings ›
 * Notifications), as this phone last saw them.
 *
 * The server applies them to pushes. The in-app banner now also comes from the
 * live connection (data/realtime-banner), which the server does not filter,
 * so the app applies them too: someone who turned message notifications off
 * must not get a banner for every message instead.
 *
 * Kept per account, so a switch of account never reads the last one's.
 */
type Switches = { userId: string; messages: boolean; groups: boolean; pausedUntil: number | null };

let known: Switches | null = null;

export function noteNotifPrefs(
  userId: string | null | undefined,
  p: { messages: boolean; groups: boolean; paused_until?: string | null },
): void {
  if (!userId) return;
  known = { userId, messages: p.messages, groups: p.groups, pausedUntil: readPause(p.paused_until, Date.now()) };
}

/** Whether these switches are already known for this account. */
export function hasNotifPrefs(userId: string | null | undefined): boolean {
  return !!userId && known?.userId === userId;
}

/**
 * Whether the account paused its notifications (#718). The server holds the
 * pushes back; what the open app announces by itself (messages, invitations to
 * a game or a live) asks here. A call with the app open still rings.
 */
export function noticesPaused(now = Date.now()): boolean {
  return known?.pausedUntil != null && known.pausedUntil > now;
}

/** Forget them, on sign-out. */
export function resetNotifPrefs(): void {
  known = null;
}

/**
 * Whether a message in this kind of chat may be announced. Until the switches
 * are known it says yes, the server's default for a new account.
 */
export function messageNoticesOn(userId: string | null | undefined, isGroup: boolean): boolean {
  if (!userId || known?.userId !== userId) return true;
  if (noticesPaused()) return false;
  return isGroup ? known.groups : known.messages;
}
