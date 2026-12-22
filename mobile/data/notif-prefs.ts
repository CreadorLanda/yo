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
type Switches = { userId: string; messages: boolean; groups: boolean };

let known: Switches | null = null;

export function noteNotifPrefs(
  userId: string | null | undefined,
  p: { messages: boolean; groups: boolean },
): void {
  if (!userId) return;
  known = { userId, messages: p.messages, groups: p.groups };
}

/** Whether these switches are already known for this account. */
export function hasNotifPrefs(userId: string | null | undefined): boolean {
  return !!userId && known?.userId === userId;
}

/**
 * Whether a message in this kind of chat may be announced. Until the switches
 * are known it says yes, the server's default for a new account.
 */
export function messageNoticesOn(userId: string | null | undefined, isGroup: boolean): boolean {
  if (!userId || known?.userId !== userId) return true;
  return isGroup ? known.groups : known.messages;
}
