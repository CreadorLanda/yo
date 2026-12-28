import { useSyncExternalStore } from 'react';

import { ringsInApp } from '@/data/voip-policy';

/** The platform, read lazily so the store stays loadable without React Native. */
function osName(): string {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    return (require('react-native') as { Platform: { OS: string } }).Platform.OS;
  } catch {
    return 'test';
  }
}

/**
 * The call that is ringing right now, if any.
 *
 * A store rather than screen state because a call can arrive while any screen
 * is on top — or none. The websocket handlers that already exist feed it; the
 * host component in the root layout renders it. Neither has to know about the
 * other.
 */
export type IncomingCall = {
  chatId: string;
  callerId: string;
  callerName: string;
  mode: 'voice' | 'video';
  /** When it started ringing, so a stale one can be dropped. */
  at: number;
};

/**
 * How long an unanswered call keeps ringing.
 *
 * Without this a call that the caller abandoned rings until someone touches
 * the screen — and worse, a `call.incoming` that arrives while the app was
 * backgrounded would ring on return, for a call that ended minutes ago.
 */
export const RING_TIMEOUT_MS = 45_000;

/**
 * Stops the native ring for a conversation (Android's full-screen call
 * notification). Injected by the app at startup rather than imported, so this
 * store stays plain TypeScript and testable without React Native.
 */
let ringCanceller: ((chatId: string) => void) | null = null;

/**
 * The call is over for good (it ended, or this phone hung up): take it off the
 * system call list on an iPhone. Injected like the ring canceller.
 */
let voipEnded: ((chatId: string) => void) | null = null;

export function setVoipEnder(fn: ((chatId: string) => void) | null): void {
  voipEnded = fn;
}

/** The call is over for good on this phone. */
export function endCallEverywhere(chatId: string): void {
  try {
    voipEnded?.(chatId);
  } catch {
    // the system drops a call nobody reports as active
  }
}

export function setRingCanceller(fn: ((chatId: string) => void) | null): void {
  ringCanceller = fn;
}

/**
 * The call was answered, declined or ended: silence the notification that may
 * still be ringing on the lock screen. Safe when nothing is ringing.
 */
export function cancelRing(chatId: string): void {
  try {
    ringCanceller?.(chatId);
  } catch {
    // a ring that cannot be cancelled times out by itself after 45 s
  }
}

let current: IncomingCall | null = null;
/** The last call that rang in the app and when, until it is over: its push may come after it was refused. */
let lastRang: { chatId: string; at: number } | null = null;
/** The last call that ended, for a push of it that comes late. */
let lastOver: { chatId: string; at: number } | null = null;
const LATE_PUSH_MS = 10_000;
let timer: ReturnType<typeof setTimeout> | null = null;
const listeners = new Set<() => void>();
const callEndedListeners = new Set<() => void>();
const callDeclinedListeners = new Set<(chatId: string) => void>();
const callLeftListeners = new Set<(chatId: string, userId: string) => void>();
const callOverListeners = new Set<(chatId: string) => void>();

function emit() {
  listeners.forEach((l) => l());
}

export function ringIncoming(call: Omit<IncomingCall, 'at'>): void {
  // A second ring for the same chat is the same call — the caller may retry,
  // or two listeners may both see the event.
  if (current?.chatId === call.chatId) return;
  current = { ...call, at: Date.now() };
  lastRang = { chatId: call.chatId, at: current.at };
  if (timer) clearTimeout(timer);
  timer = setTimeout(() => dismissIncoming(), RING_TIMEOUT_MS);
  emit();
}

/**
 * Feed the store from a call push that reached the app while it was open.
 *
 * The server sends the push to every phone, since a socket that is still open
 * says nothing of who is behind it (#810). An iPhone gets it here only when
 * CallKit did not ring, so it rings even when the websocket event said that
 * CallKit would. Not when the same call has rung in the app already.
 */
export function ringFromPush(payload: unknown, now = Date.now()): boolean {
  const p = payload as Record<string, string> | null | undefined;
  if (!p?.chat_id || p.chat_id === inCallIn) return false;
  if (lastOver?.chatId === p.chat_id && now - lastOver.at < LATE_PUSH_MS) return false;
  if (lastRang?.chatId === p.chat_id && now - lastRang.at < RING_TIMEOUT_MS) return false;
  ringIncoming({
    chatId: p.chat_id,
    callerId: p.caller_id || '',
    callerName: p.caller_name || '',
    mode: p.mode === 'video' ? 'video' : 'voice',
  });
  return true;
}

export function dismissIncoming(): void {
  if (!current) return;
  current = null;
  if (timer) {
    clearTimeout(timer);
    timer = null;
  }
  emit();
}

/** Drop any ringing call — called on logout so nothing outlives the account. */
export function resetIncomingCall(): void {
  lastOver = null;
  dismissIncoming();
}

/**
 * The ringing call, read outside React.
 *
 * The hook's snapshot getter, exported: anything that is not a component —
 * a push handler, a websocket handler, a test — needs to know whether a call
 * is already up before acting on one.
 */
export function getIncomingCall(): IncomingCall | null {
  return current;
}

let inCallIn: string | null = null;
const inCallListeners = new Set<() => void>();

/**
 * The chat this phone is in a call in. Two people who call each other at the
 * same moment land in one call, and the ring of the second must not cover it.
 */
export function setInCall(chatId: string | null): void {
  const changed = !!inCallIn !== !!chatId;
  inCallIn = chatId;
  if (chatId && current?.chatId === chatId) dismissIncoming();
  if (changed) inCallListeners.forEach((l) => l());
}

export function isInCall(): boolean {
  return inCallIn !== null;
}

export function onInCallChange(listener: () => void): () => void {
  inCallListeners.add(listener);
  return () => void inCallListeners.delete(listener);
}

/** Whether this phone is in a call, for what cannot go on at the same time. */
export function useInCall(): boolean {
  return useSyncExternalStore(onInCallChange, isInCall, () => false);
}

/** Everyone this phone was calling in a chat said no. */
export function onCallDeclined(listener: (chatId: string) => void): () => void {
  callDeclinedListeners.add(listener);
  return () => void callDeclinedListeners.delete(listener);
}

/** Somebody hung up, and the call goes on without them. */
export function onCallLeft(listener: (chatId: string, userId: string) => void): () => void {
  callLeftListeners.add(listener);
  return () => void callLeftListeners.delete(listener);
}

/** The call of a chat is over, for whoever is still in it here. */
export function onCallOver(listener: (chatId: string) => void): () => void {
  callOverListeners.add(listener);
  return () => void callOverListeners.delete(listener);
}

/** Subscribe to call completion so other stores can refresh derived state. */
export function subscribeToCallEnded(listener: () => void): () => void {
  callEndedListeners.add(listener);
  return () => callEndedListeners.delete(listener);
}

function subscribe(l: () => void): () => void {
  listeners.add(l);
  return () => listeners.delete(l);
}

export function useIncomingCall(): IncomingCall | null {
  return useSyncExternalStore(subscribe, getIncomingCall, () => null);
}

/**
 * Feed the store from a realtime event.
 *
 * Exported so every websocket handler can call it without knowing the shape
 * of the store — there are two of them today and there will be more.
 */
export function handleCallEvent(type: string, payload: unknown): boolean {
  const p = payload as Record<string, string> | null | undefined;

  // The caller gave up, or the last person left. The phone was ringing for a
  // call that no longer exists — and answering it landed in an empty room,
  // because the ring outlived the call by up to 45 seconds.
  if (type === 'call.ended') {
    if (p?.chat_id && current?.chatId === p.chat_id) dismissIncoming();
    // The next one from them is another call.
    if (p?.chat_id && lastRang?.chatId === p.chat_id) lastRang = null;
    if (p?.chat_id) lastOver = { chatId: p.chat_id, at: Date.now() };
    if (p?.chat_id) cancelRing(p.chat_id);
    if (p?.chat_id) voipEnded?.(p.chat_id);
    if (p?.chat_id) callOverListeners.forEach((listener) => listener(p.chat_id));
    callEndedListeners.forEach((listener) => listener());
    return true;
  }

  if (type === 'call.declined') {
    if (p?.chat_id) callDeclinedListeners.forEach((listener) => listener(p.chat_id));
    return true;
  }

  if (type === 'call.left') {
    if (p?.chat_id && p.user_id) callLeftListeners.forEach((listener) => listener(p.chat_id, p.user_id));
    return true;
  }

  if (type !== 'call.incoming') return false;
  if (!p?.chat_id || !p?.caller_id) return false;
  // Another call from there: its push is not a late one.
  if (lastOver?.chatId === p.chat_id) lastOver = null;
  // Rung through CallKit already: a second ring here would be the same call twice.
  if (!ringsInApp(p, osName())) return true;
  if (p.chat_id === inCallIn) return true;
  ringIncoming({
    chatId: p.chat_id,
    callerId: p.caller_id,
    callerName: p.caller_name || '',
    mode: p.mode === 'video' ? 'video' : 'voice',
  });
  return true;
}
