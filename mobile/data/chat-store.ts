import { useRef, useSyncExternalStore } from 'react';

import {
  clearChatHistory as apiClearHistory,
  deleteChat as apiDeleteChat,
  listChats,
  updateChatSettings as apiUpdateSettings,
  updateChatPrivacy as apiUpdatePrivacy,
  type ChatDTO,
  type ChatSettings,
  type ChatPrivacySettings,
} from './api/messages';
import {
  loadCachedChats,
  saveCachedChats,
  saveCachedPreview,
  type CachedPreview,
} from './db/chats';
import { clearCachedChat } from './db/messages';
import { getCurrentUser } from './auth-store';
import { keepCallKeys } from './crypto/call-key';
import { ackDelivered } from './delivery-ack';
import { forgetThread } from './thread-cache';

/**
 * Chat list store.
 *
 * The list used to live in component state, which meant it was fetched
 * once on mount and then went stale: sending a message and navigating
 * back left the old preview and unread count on screen. Holding it here
 * lets the screen re-render from realtime events and lets chat-info
 * mutate a chat without either of them knowing about the other.
 *
 * Server order (pinned first, then last activity) is authoritative — we
 * never re-sort locally, so the client can't disagree with the backend.
 *
 * The last list is also kept on disk. It is shown the moment the app starts
 * and the network replaces it when it answers, so a cold start or a dead
 * connection still has every chat, and the outbox can still resolve a peer.
 */

let chats: ChatDTO[] = [];
let archived: ChatDTO[] = [];
let loaded = false;
let inFlight: Promise<void> | null = null;

let previews = new Map<string, CachedPreview>();
let hydration: Promise<void> | null = null;
/** Which list the network has already answered for; disk must not overwrite it. */
let fetched = { active: false, archived: false };
/** Bumped on logout, so a late answer cannot refill a list for the next account. */
let session = 0;

const listeners = new Set<() => void>();

/** The list with who is online now. Apart, for that changes all the time and hardly any screen shows it. */
let live: ChatDTO[] = chats;

function emit() {
  // Fresh identities so useSyncExternalStore sees a change.
  chats = [...chats];
  live = chats;
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Fill the lists from disk, once. Runs by itself on the first refresh. */
export function hydrateChats(): Promise<void> {
  if (hydration) return hydration;
  const started = session;
  hydration = (async () => {
    try {
      const cached = await loadCachedChats();
      if (started !== session) return;
      if (!fetched.active) [chats, onDisk.active] = [cached.active, [...cached.active]];
      if (!fetched.archived) [archived, onDisk.archived] = [cached.archived, [...cached.archived]];
      previews = cached.previews;
      if (chats.length > 0) loaded = true;
      emit();
    } catch {
      // No database, as on web: the network fills the list instead.
    }
  })();
  return hydration;
}

/** What was last written, so that only what is new is written again. Null when nobody knows. */
const onDisk: { active: ChatDTO[] | null; archived: ChatDTO[] | null } = { active: null, archived: null };

function persist(list: ChatDTO[], isArchived: boolean) {
  const [mine, other] = isArchived ? (['archived', 'active'] as const) : (['active', 'archived'] as const);
  const was = onDisk[mine];
  if (was && was.length === list.length && list.every((c, i) => c === was[i])) return;
  onDisk[mine] = [...list];
  // A chat is one row. What this list takes is no longer there for the other one.
  const ids = new Set(list.map((c) => c.id));
  if (onDisk[other]?.some((c) => ids.has(c.id))) onDisk[other] = null;
  saveCachedChats(list, isArchived, was).catch(() => {
    onDisk[mine] = null;
  });
}

/**
 * The list that came, with the object that was here for each chat in which
 * nothing changed. Whoever shows it can then tell at once which rows are new.
 * The same list comes back when all of it is as it was.
 */
function kept(list: ChatDTO[], was: ChatDTO[]): ChatDTO[] {
  const had = new Map(was.map((c) => [c.id, c]));
  const next = list.map((c) => {
    const old = had.get(c.id);
    return old && JSON.stringify(old) === JSON.stringify(c) ? old : c;
  });
  return next.length === was.length && next.every((c, i) => c === was[i]) ? was : next;
}

const PAGE = 200;
const MAX_PAGES = 10;

/**
 * Every chat, not only the first page. The server answers fifty when it is not
 * told how many, and nothing asked for the rest: past that, a conversation was
 * in no list, and one opened from a notification stayed empty and could not
 * send, because the app did not know who it was with.
 */
async function fetchAll(isArchived: boolean): Promise<ChatDTO[]> {
  const all = new Map<string, ChatDTO>();
  for (let page = 0; page < MAX_PAGES; page++) {
    const list = await listChats({ limit: PAGE, offset: page * PAGE, ...(isArchived ? { archived: true } : {}) });
    // A chat that moved up between two pages comes twice; the first is newer.
    for (const c of list) if (!all.has(c.id)) all.set(c.id, c);
    if (list.length < PAGE) break;
  }
  return [...all.values()];
}

/** An event arrived while a list was on its way: that list may predate it. */
let stale = false;

/**
 * Fetch the list. Concurrent callers share one request — the screen
 * refreshes on focus and the socket can reconnect at the same moment.
 */
export async function refreshChats(opts: { archived?: boolean } = {}): Promise<void> {
  void hydrateChats();
  const started = session;
  if (opts.archived) {
    try {
      const list = kept(withReads(await fetchAll(true)), archived);
      if (started !== session) return;
      const same = list === archived;
      archived = list;
      fetched.archived = true;
      persist(list, true);
      if (!same) emit();
    } catch {
      /* offline — keep what we have */
    }
    return;
  }
  if (inFlight) return inFlight;
  inFlight = (async () => {
    try {
      const list = kept(withReads(await fetchAll(false)), chats);
      if (started !== session) return;
      const same = list === chats && loaded;
      chats = list;
      // What arrived while the app was closed: tell the senders. Only chats
      // with something unread, and the newest message of each.
      const me = getCurrentUser()?.id;
      for (const c of list) {
        const last = c.last_message;
        if (c.unread_count > 0 && last?.id && last.sender_id !== me) ackDelivered(c.id, last.id);
      }
      fetched.active = true;
      loaded = true;
      persist(list, false);
      if (!same) emit();
      void keepCallKeys(list);
    } catch {
      // Leave the previous list in place; an empty list would look like
      // "you have no chats" when it is really "the network blipped".
      loaded = true;
    } finally {
      inFlight = null;
      if (stale) {
        stale = false;
        if (started === session) refreshSoon();
      }
    }
  })();
  return inFlight;
}

/** In a busy group each message, edit and tick asks for the list. Those that come together ask once. */
const TOGETHER_MS = 400;
let soon: ReturnType<typeof setTimeout> | null = null;
let asked = 0;

function refreshSoon(): void {
  if (soon) return;
  const wait = asked + TOGETHER_MS - Date.now();
  const go = () => {
    soon = null;
    asked = Date.now();
    void refreshChats();
  };
  // The first one is not kept waiting.
  if (wait <= 0 || wait > TOGETHER_MS) go();
  else soon = setTimeout(go, wait);
}

/**
 * Apply a realtime event. Anything that changes ordering or unread state
 * triggers a refetch rather than a local guess, so the server stays the
 * single source of truth for order.
 */
export function applyRealtimeEvent(type: string): void {
  switch (type) {
    case 'message.new':
    case 'message.deleted':
    case 'message.hidden':
    case 'message.edited':
    case 'receipt.read':
    // A group's name or photo changed (#587): the list shows the new ones.
    case 'group.updated':
    // Someone put me in a group, or took me out: the list gains or loses it now
    // and not when the next message happens to arrive.
    case 'group.members.changed':
    // My request was accepted: the row stops being a pending one.
    case 'chat.accepted':
      // Sharing a request that left before this happened would leave the new
      // message out of the list until the next one.
      if (inFlight) stale = true;
      else refreshSoon();
      break;
    default:
      break;
  }
}

/**
 * A contact came online or went offline. Applied to the chats held here, so
 * every screen showing the person agrees without refetching the list.
 */
export function applyPresence(userId: string, online: boolean, lastSeenAt?: string): void {
  let changed = false;
  const patch = (c: ChatDTO): ChatDTO => {
    if (c.peer_user_id !== userId) return c;
    changed = true;
    return {
      ...c,
      peer_online: online,
      peer_last_seen_at: online ? undefined : (lastSeenAt ?? c.peer_last_seen_at),
    };
  };
  // In the same lists: a screen that shows one chat sees that it is another object, and the list itself, where nobody is
  // told who is online, is not drawn again for it.
  for (const list of [chats, archived]) list.forEach((c, i) => (list[i] = patch(c)));
  if (!changed) return;
  live = [...chats];
  listeners.forEach((l) => l());
}

/**
 * How far each chat has been read here. A list asked for before a read was
 * recorded can arrive after it, still counting what was just read, and put the
 * badge back on a conversation that is open.
 */
const readTo = new Map<string, number>();

function withReads(list: ChatDTO[]): ChatDTO[] {
  return list.map((c) => {
    const last = c.last_message?.id;
    return c.unread_count > 0 && last && last <= (readTo.get(c.id) ?? 0) ? { ...c, unread_count: 0 } : c;
  });
}

/**
 * Clear a chat's unread badge at once. `upTo` is the message that was read;
 * without it, the last one the list knows.
 */
export function markChatRead(chatId: string, upTo?: number): void {
  const known = upTo ?? getCachedChat(chatId)?.last_message?.id ?? 0;
  readTo.set(chatId, Math.max(readTo.get(chatId) ?? 0, known));
  const i = chats.findIndex((c) => c.id === chatId);
  if (i !== -1 && chats[i].unread_count !== 0) {
    chats[i] = { ...chats[i], unread_count: 0 };
    emit();
  }
  const j = archived.findIndex((c) => c.id === chatId);
  if (j !== -1 && archived[j].unread_count !== 0) {
    archived[j] = { ...archived[j], unread_count: 0 };
    // ensure emit updates identity
    archived = [...archived];
    emit();
  }
}

export async function setChatSettings(chatId: string, settings: ChatSettings): Promise<void> {
  const before = chats;
  // Optimistic: the toggle should feel instant.
  const now = new Date().toISOString();
  chats = chats.map((c) =>
    c.id === chatId
      ? {
          ...c,
          pinned_at: settings.pinned === undefined ? c.pinned_at : settings.pinned ? now : undefined,
          muted_until:
            settings.muted === undefined ? c.muted_until : settings.muted ? now : undefined,
          archived_at:
            settings.archived === undefined ? c.archived_at : settings.archived ? now : undefined,
        }
      : c,
  );
  emit();
  try {
    await apiUpdateSettings(chatId, settings);
    // Pin and archive both reorder or remove rows — take the server's word.
    if (settings.pinned !== undefined || settings.archived !== undefined) {
      await refreshChats();
    }
    // Archiving moves a row between two lists, so refreshing one of them
    // leaves the other stale: the chat vanished from the main list while the
    // archived count stayed at zero, and the entry row that count gates never
    // appeared. Whoever archives has nowhere to go until something else
    // happens to refetch.
    if (settings.archived !== undefined) {
      await refreshChats({ archived: true });
    }
  } catch {
    chats = before;
    emit();
    throw new Error('chat_settings_failed');
  }
}

export async function setChatPrivacy(chatId: string, settings: ChatPrivacySettings): Promise<void> {
  const before = chats;
  chats = chats.map((c) =>
    c.id === chatId ? { ...c, privacy: { ...c.privacy, ...settings } } : c,
  );
  emit();
  try {
    const updated = await apiUpdatePrivacy(chatId, settings);
    chats = chats.map((c) => (c.id === chatId ? updated : c));
    emit();
  } catch {
    chats = before;
    emit();
    throw new Error('chat_privacy_failed');
  }
}

export async function clearChat(chatId: string): Promise<void> {
  await apiClearHistory(chatId);
  forgetThread(chatId);
  await clearCachedChat(chatId).catch(() => {});
  await refreshChats();
}

export async function removeChat(chatId: string): Promise<void> {
  const before = chats;
  chats = chats.filter((c) => c.id !== chatId);
  emit();
  try {
    await apiDeleteChat(chatId);
    forgetThread(chatId);
    await clearCachedChat(chatId).catch(() => {});
  } catch {
    chats = before;
    emit();
    throw new Error('chat_delete_failed');
  }
}

/**
 * A synchronous, cache-only lookup — no fetch, no loading state.
 *
 * For code that runs outside a component (the outbox drain, in particular):
 * it needs a chat's peer/group identity to encrypt a queued message, but it
 * runs on its own schedule, not React's, so a hook is the wrong shape here.
 * Returns undefined before the first successful `refreshChats()` — callers
 * that can't proceed without it should treat that as "try again later", not
 * fall back to fetching, or every drain tick would cost a request.
 */
export function getCachedChat(chatId: string): ChatDTO | undefined {
  return chats.find((c) => c.id === chatId) ?? archived.find((c) => c.id === chatId);
}

/** The decrypted preview for this ciphertext, if it has been opened before. */
export function getCachedPreview(chatId: string, source: string): string | undefined {
  const known = previews.get(chatId);
  return known?.source === source ? known.text : undefined;
}

export function rememberPreview(chatId: string, source: string, text: string): void {
  previews.set(chatId, { source, text });
  saveCachedPreview(chatId, source, text).catch(() => {});
}

/** Make a newly opened chat available before the next list refresh. */
export function upsertChat(chat: ChatDTO): void {
  const index = chats.findIndex((c) => c.id === chat.id);
  if (index === -1) {
    chats = [chat, ...chats];
  } else {
    chats[index] = chat;
  }
  if (!chat.archived_at) {
    archived = archived.filter((c) => c.id !== chat.id);
  }
  emit();
}

export function useChats(): { chats: ChatDTO[]; loaded: boolean } {
  const list = useSyncExternalStore(
    subscribe,
    () => chats,
    () => chats,
  );
  return { chats: list, loaded };
}

/** The same list for a screen that also shows who is online: it is drawn again whenever somebody comes or goes. */
export function useLiveChats(): ChatDTO[] {
  return useSyncExternalStore(
    subscribe,
    () => live,
    () => live,
  );
}

/**
 * One chat, from either list. Keeps the same object until something in it
 * changes, because a refresh hands back new objects for every chat, and a screen
 * showing one of them should not redraw for the others.
 */
export function useChat(chatId: string | undefined): ChatDTO | null {
  const last = useRef<ChatDTO | null>(null);
  const read = () => {
    const next = (chatId ? getCachedChat(chatId) : undefined) ?? null;
    if (next === last.current) return next;
    if (next && last.current && JSON.stringify(next) === JSON.stringify(last.current)) {
      return last.current;
    }
    last.current = next;
    return next;
  };
  return useSyncExternalStore(subscribe, read, read);
}

export function useArchivedChats(): ChatDTO[] {
  return useSyncExternalStore(
    subscribe,
    () => archived,
    () => archived,
  );
}

/** Test/logout hook — drops everything so the next user starts clean. */
export function resetChatStore(): void {
  chats = [];
  archived = [];
  loaded = false;
  inFlight = null;
  previews = new Map();
  readTo.clear();
  if (soon) clearTimeout(soon);
  soon = null;
  asked = 0;
  onDisk.active = onDisk.archived = null;
  hydration = null;
  fetched = { active: false, archived: false };
  session += 1;
  emit();
}
