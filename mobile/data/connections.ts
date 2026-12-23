import * as Linking from 'expo-linking';

import { openAuthSession } from '@/data/browser';
import { confirmConnection, startConnection, type ToolkitDTO } from '@/data/api/integrations';

/**
 * Connecting an account (#337): the server asks the provider for a consent
 * screen, the in-app browser shows it, and back in the app the server checks
 * with the provider that the account is really connected — the redirect
 * itself proves nothing.
 *
 * `pending` survives the browser handing the deep link to the app instead of
 * to the session (the callback route finishes it).
 */
let pending: string | null = null;

const RETURN_PATH = 'connections/callback';

export type ConnectResult =
  | { ok: true; toolkit: ToolkitDTO }
  | { ok: false; reason: 'cancel' | 'pending' | 'failed' };

export async function connect(toolkit: string): Promise<ConnectResult> {
  const { url } = await startConnection(toolkit, Linking.createURL(RETURN_PATH));
  pending = toolkit;
  const res = await openAuthSession(url, RETURN_PATH);
  if (!res.ok && res.reason !== 'dismiss') {
    pending = null;
    return { ok: false, reason: res.reason === 'cancel' ? 'cancel' : 'failed' };
  }
  // Android can close the sheet as "dismiss" while the redirect still goes
  // through: ask the server either way.
  return finishPending();
}

/** Ask the server whether the connection that was started went through. */
export async function finishPending(): Promise<ConnectResult> {
  const toolkit = pending;
  if (!toolkit) return { ok: false, reason: 'cancel' };
  try {
    const view = await confirmConnection(toolkit);
    pending = null;
    return { ok: true, toolkit: view };
  } catch (err) {
    const code = (err as { code?: string }).code;
    if (code === 'connection_pending') return { ok: false, reason: 'pending' };
    pending = null;
    return { ok: false, reason: code === 'not_connected' ? 'cancel' : 'failed' };
  }
}

export function hasPending(): boolean {
  return pending !== null;
}
