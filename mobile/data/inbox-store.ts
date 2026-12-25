import { useSyncExternalStore } from 'react';

import { getInbox, lookAtInbox, type InboxDTO, type InboxThreadDTO } from '@/data/api/inbox';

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

/** With `look`, the apps are asked for what is new, which takes a moment. */
export async function refreshInbox(look = false): Promise<void> {
  const mine = ++turn;
  try {
    const inbox = await (look ? lookAtInbox() : getInbox());
    if (mine === turn) set({ inbox, failed: false });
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
  set({ inbox: { ...state.inbox, threads, unread: threads.reduce((n, x) => n + x.unread, 0) }, failed: false });
}

/** Realtime events this store cares about. Returns true when handled. */
export function handleInboxEvent(type: string | undefined): boolean {
  if (type !== 'inbox.changed') return false;
  void refreshInbox();
  return true;
}

export function setInboxOnScreen(id: string | null): void {
  onScreen = id;
}

/** A push about the conversation being read right now. */
export function quietInboxPush(data: unknown): boolean {
  const d = data as { type?: string; thread_id?: string } | undefined;
  return d?.type === 'inbox.message' && !!d.thread_id && d.thread_id === onScreen;
}

export function resetInbox(): void {
  turn += 1;
  onScreen = null;
  set({ inbox: null, failed: false });
}
