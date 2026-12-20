import { File, Paths } from 'expo-file-system';
import { useSyncExternalStore } from 'react';

import { api } from '@/data/api/client';
import { listAnon, type AnonConversation, type AnonMessage } from '@/data/api/anon';

/**
 * The caller's anonymous conversations (#514), as a plain store over
 * useSyncExternalStore like the others.
 */

let conversations: AnonConversation[] = [];
let loaded = false;
const listeners = new Set<() => void>();

function emit() {
  listeners.forEach((l) => l());
}

function subscribe(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}

export async function refreshAnon(): Promise<void> {
  try {
    conversations = (await listAnon()) ?? [];
    loaded = true;
    emit();
  } catch {
    /* keep what we have */
  }
}

export function useAnonConversations(): { conversations: AnonConversation[]; loaded: boolean } {
  const list = useSyncExternalStore(subscribe, () => conversations, () => conversations);
  return { conversations: list, loaded };
}

/** Clear a badge as soon as the conversation is opened. */
export function markAnonSeen(id: string): void {
  const i = conversations.findIndex((c) => c.id === id);
  if (i === -1 || conversations[i].unread === 0) return;
  conversations = conversations.map((c) => (c.id === id ? { ...c, unread: 0 } : c));
  emit();
}

/** Realtime events this store cares about. Returns true when handled. */
export function handleAnonEvent(type: string | undefined): boolean {
  if (!type?.startsWith('anon.')) return false;
  void refreshAnon();
  return true;
}

// ── attachments ─────────────────────────────────────────────────────────────

/**
 * Anonymous attachments are fetched with the session (the endpoint is not
 * public), written to the cache and deleted when the message expires. They
 * never go through the regular media cache, which keeps files until cleared.
 */
const pending = new Map<number, Promise<string | null>>();

function anonFile(messageId: number, mime: string): File {
  const ext = mime.split('/')[1]?.split(';')[0] || 'bin';
  return new File(Paths.cache, 'anon', `${messageId}.${ext}`);
}

export async function anonMediaLocal(m: AnonMessage): Promise<string | null> {
  if (!m.media) return null;
  const file = anonFile(m.id, m.media.mime_type);
  try {
    if (file.exists) return file.uri;
  } catch {
    /* download */
  }
  const running = pending.get(m.id);
  if (running) return running;
  const job = (async () => {
    try {
      const res = await api.raw(m.media!.url);
      if (!res.ok) return null;
      const bytes = new Uint8Array(await res.arrayBuffer());
      file.create({ intermediates: true, overwrite: true });
      file.write(bytes);
      return file.uri;
    } catch {
      return null;
    } finally {
      pending.delete(m.id);
    }
  })();
  pending.set(m.id, job);
  return job;
}

/** Delete local copies of attachments whose message has expired or is gone. */
export function purgeAnonFiles(alive: AnonMessage[], conversationMessages: AnonMessage[]): void {
  const keep = new Set(alive.map((m) => m.id));
  for (const m of conversationMessages) {
    if (keep.has(m.id) || !m.media) continue;
    try {
      const f = anonFile(m.id, m.media.mime_type);
      if (f.exists) f.delete();
    } catch {
      /* already gone */
    }
  }
}
