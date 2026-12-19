import { useEffect, useSyncExternalStore } from 'react';

import { ApiError } from '@/data/api/client';
import { previewGroupInvite, type GroupInvitePreviewDTO } from '@/data/api/groups';

/**
 * What a group invite link in a chat points to (#581), for the card under the
 * message. Asked of our own server by whoever reads the message, so old
 * messages get a card too and the photo is the group's current one.
 *
 * One request per code however many bubbles show it; kept for a few minutes,
 * and asked again on join so the card turns into "Open group".
 */

export type InvitePreview =
  | { state: 'loading' }
  | { state: 'found'; group: GroupInvitePreviewDTO }
  /** Expired, revoked or never existed. */
  | { state: 'missing' }
  /** Could not ask (offline): no card, and the next bubble to show it asks again. */
  | { state: 'failed' };

type Entry = InvitePreview & { at: number };

const FRESH_MS = 5 * 60 * 1000;
const LOADING: InvitePreview = { state: 'loading' };

const entries = new Map<string, Entry>();
const listeners = new Set<() => void>();

function emit() {
  listeners.forEach((l) => l());
}

function subscribe(l: () => void): () => void {
  listeners.add(l);
  return () => listeners.delete(l);
}

function load(code: string) {
  const known = entries.get(code);
  if (known && known.state !== 'failed' && (known.state === 'loading' || Date.now() - known.at < FRESH_MS)) return;
  entries.set(code, { state: 'loading', at: Date.now() });
  emit();
  previewGroupInvite(code)
    .then((group) => entries.set(code, { state: 'found', group, at: Date.now() }))
    .catch((err) => {
      // A 4xx is the link; anything else may be the network, so try again next time.
      if (err instanceof ApiError && err.status >= 400 && err.status < 500) {
        entries.set(code, { state: 'missing', at: Date.now() });
      } else {
        entries.set(code, { state: 'failed', at: Date.now() });
      }
    })
    .finally(emit);
}

/** The preview for one invite code, fetched on first use. */
export function useInvitePreview(code: string): InvitePreview {
  useEffect(() => load(code), [code]);
  return useSyncExternalStore(
    subscribe,
    () => entries.get(code) ?? LOADING,
    () => LOADING,
  );
}

/** Ask again for a code, e.g. after joining through it, so its cards turn to "Open group". */
export function refreshInvitePreview(code: string) {
  entries.delete(code);
  load(code);
}
