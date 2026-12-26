import { useSyncExternalStore } from 'react';

import {
  getInbox,
  keepInboxThread,
  lookAtInbox,
  type InboxDTO,
  type InboxThreadDTO,
} from '@/data/api/inbox';
import { setSocial } from '@/data/api/integrations';
import { putApp } from '@/data/connections-store';
import { ensureKeysPublished } from '@/data/crypto/device-keys';
import { forgetWords, withWords, type SealedThread } from '@/data/inbox-words';

/** Messages from Instagram and Facebook (#337), shared by the chats tab, their list and each conversation. */
type State = { inbox: InboxDTO | null; failed: boolean };

let state: State = { inbox: null, failed: false };
/** Counts what was asked, so an old answer never covers a newer change. */
let turn = 0;
/** The conversation on screen, whose messages need no announcing. */
let onScreen: string | null = null;
const listeners = new Set<() => void>();

function set(next: State) {
  state = next;
  listeners.forEach((l) => l());
}

export function useInbox(): State {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => state,
    () => state,
  );
}

export const inboxThread = (id: string): InboxThreadDTO | undefined => state.inbox?.threads.find((x) => x.id === id);

/** With `look`, the apps are asked for what is new, which takes a moment. */
export async function refreshInbox(look = false): Promise<void> {
  const mine = ++turn;
  try {
    const inbox = await (look ? lookAtInbox() : getInbox());
    if (mine === turn) set({ inbox, failed: false });
    // What comes next is closed for this phone, so the server needs its key.
    if (inbox.apps.length > 0) void ensureKeysPublished().catch(() => {});
  } catch {
    if (mine === turn) set({ inbox: state.inbox, failed: state.inbox === null });
  }
}

/** Put in what the server answered about one conversation. */
export function putInboxThread(thread: InboxThreadDTO): void {
  turn += 1;
  if (!state.inbox) return;
  const threads = [thread, ...state.inbox.threads.filter((x) => x.id !== thread.id)].sort(
    (a, b) => Date.parse(b.last_at) - Date.parse(a.last_at),
  );
  const unread = threads.reduce((n, x) => n + (x.archived ? 0 : x.unread), 0);
  set({ inbox: { ...state.inbox, threads, unread }, failed: false });
}

/** Pin, mute or archive one. It changes at once, and goes back if the server says no. */
export async function keepInbox(id: string, how: { pinned?: boolean; muted?: boolean; archived?: boolean }): Promise<void> {
  const before = inboxThread(id);
  if (before) {
    const { pinned, ...rest } = how;
    putInboxThread({ ...before, ...rest, ...(pinned === undefined ? {} : { pinned_at: pinned ? new Date().toISOString() : undefined }) });
  }
  try {
    putInboxThread(await keepInboxThread(id, how));
  } catch (e) {
    if (before) putInboxThread(before);
    throw e;
  }
}

/** Whether an app's conversations are among the chats, or only in their own place. */
export async function showInChats(app: string, on: boolean): Promise<void> {
  const put = (value: boolean) => {
    turn += 1;
    if (!state.inbox) return;
    set({ ...state, inbox: { ...state.inbox, apps: state.inbox.apps.map((a) => (a.app === app ? { ...a, in_chats: value } : a)) } });
  };
  put(on);
  try {
    putApp(await setSocial(app, { in_chats: on }));
  } catch (e) {
    put(!on);
    throw e;
  }
}

/**
 * Realtime events this store cares about. Returns true when handled. A message
 * comes closed: `arrived` has its conversation once the words are open.
 */
export function handleInboxEvent(type: string | undefined, payload?: unknown, arrived?: (thread: InboxThreadDTO) => void): boolean {
  if (type === 'inbox.message') {
    const thread = (payload as { thread?: SealedThread } | undefined)?.thread;
    if (thread?.id) {
      void withWords(thread).then((opened) => {
        // Opening takes its time: what came after may be here already.
        if (Date.parse(inboxThread(opened.id)?.last_at ?? '') > Date.parse(opened.last_at)) return;
        putInboxThread(opened);
        arrived?.(opened);
      });
    }
    return true;
  }
  if (type !== 'inbox.changed') return false;
  void refreshInbox();
  return true;
}

export function setInboxOnScreen(id: string | null): void {
  onScreen = id;
}

export const inboxOnScreen = (): string | null => onScreen;

/** Nobody is told about what they are reading, what they muted, or what they wrote. */
export const tellsOfInbox = (thread: InboxThreadDTO): boolean =>
  !thread.mine && !thread.muted && thread.unread > 0 && thread.id !== onScreen;

/** With the app open it shows these by itself, as any other message. */
export function quietInboxPush(data: unknown): boolean {
  return (data as { type?: string } | undefined)?.type === 'inbox.message';
}

export function resetInbox(): void {
  turn += 1;
  onScreen = null;
  forgetWords();
  set({ inbox: null, failed: false });
}
