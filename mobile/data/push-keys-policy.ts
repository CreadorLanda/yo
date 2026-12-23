/**
 * What the iPhone notification extension is allowed to read (#477).
 *
 * The extension is a separate process that wakes for a push, often with the
 * phone locked, and has to open a message to put its text in the notification.
 * It cannot reach the app's database or its default keychain, so the app keeps
 * a small copy of just the keys it needs in a keychain group the two share.
 *
 *  - a direct chat: the roots that open the peer's messages;
 *  - a group: the sender key of one sender in one epoch;
 *  - a locked chat: a marker, so the extension shows no text for it.
 *
 * The names and shapes here are a contract with
 * `targets/notification-service/` (Swift); change both together.
 *
 * Pure, so the contract is tested without a device.
 */
export const PUSH_KEYCHAIN_SERVICE = 'yo.push';
/** The Apple team id, then the group in `app.json` and the extension's config. */
export const PUSH_ACCESS_GROUP = 'YVNU4SKRUT.app.yo.messenger.push';
export const PUSH_INDEX_KEY = 'pk.index';

/** Most roots kept per direct chat: the current one and the ones it replaced. */
export const MAX_ROOTS = 7;
/** Most items copied; the oldest are dropped, which only costs a generic line. */
export const MAX_ITEMS = 400;

export const dmItemKey = (peerUserId: string) => `pk.dm.${peerUserId}`;
export const groupItemKey = (chatId: string, senderId: string, epoch: number) =>
  `pk.g.${chatId}.${senderId}.${epoch}`;
export const lockItemKey = (chatId: string) => `pk.lock.${chatId}`;

/** `{"r": [root, …]}`, newest first. Each root is base64url, as the app stores it. */
export function dmItemValue(rootKey: string, pastRoots: string[] = []): string {
  const roots = [rootKey, ...pastRoots.filter((r) => r !== rootKey)].slice(0, MAX_ROOTS);
  return JSON.stringify({ r: roots });
}

/** `{"k": key}`, base64url. */
export function groupItemValue(key: string): string {
  return JSON.stringify({ k: key });
}

/** The index lists every key written, so sign-out can delete them all. */
export function parseIndex(raw: string | null): string[] {
  if (!raw) return [];
  try {
    const v = JSON.parse(raw);
    return Array.isArray(v) ? v.filter((k): k is string => typeof k === 'string') : [];
  } catch {
    return [];
  }
}

/** Adds a key to the index; returns the new index and any key pushed out by the cap. */
export function indexWith(index: string[], key: string): { index: string[]; dropped: string[] } {
  const next = index.filter((k) => k !== key);
  next.push(key);
  const dropped = next.length > MAX_ITEMS ? next.splice(0, next.length - MAX_ITEMS) : [];
  return { index: next, dropped };
}

/** Which locked-chat markers to add and remove to match the chats locked now. */
export function lockChanges(previous: Iterable<string>, now: Iterable<string>) {
  const before = new Set(previous);
  const after = new Set(now);
  return {
    add: [...after].filter((id) => !before.has(id)),
    remove: [...before].filter((id) => !after.has(id)),
  };
}
