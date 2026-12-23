import { useSyncExternalStore } from 'react';

import { leaveLive, type LiveGrant, type LiveStats, type StartLiveInput } from '@/data/api/lives';
import { closeRoom } from '@/data/live-room';

/**
 * The live this phone is in, if any.
 *
 * Like a call (`data/active-call`), it outlives its screen: `LiveHost` in the
 * root layout runs it, and the live screen and the small window over the rest of
 * the app are two views of it. Leaving the screen shrinks it. Closing it is a
 * separate thing, done with the X.
 */

/** The part of a LiveKit room this module needs, so it can load without one. */
type Disconnectable = { disconnect(): Promise<unknown> };

export type LiveRequest = {
  /** The live to watch or come back to, or `new` to start one with `start`. */
  id: string;
  start?: StartLiveInput;
  /** A picture for the wait. */
  cover?: string;
};

export type ActiveLive<Room extends Disconnectable = Disconnectable> = {
  /** Tells one opening from the next, for answers that come late. */
  key: number;
  request: LiveRequest;
  grant: LiveGrant | null;
  room: Room | null;
  /** Whether the live screen is showing. The small window shows when it is not. */
  onScreen: boolean;
  failure: string | null;
  /** What the person allowed when asked. */
  allowed: { camera: boolean; microphone: boolean };
  /** The connection dropped and is being tried again. */
  lost: boolean;
  /** The microphone went off because of something else, and why. */
  mutedBy: 'call' | 'recording' | null;
  /** The numbers, once a host's live is over. */
  stats: LiveStats | null;
};

let current: ActiveLive | null = null;
let seq = 0;
/** How many live screens are in front. Two can overlap while one replaces the other. */
let screens = 0;
const listeners = new Set<() => void>();

function emit() {
  listeners.forEach((l) => l());
}

export function getActiveLive(): ActiveLive | null {
  return current;
}

export function useActiveLive(): ActiveLive | null {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    getActiveLive,
    getActiveLive,
  );
}

const over = (l: ActiveLive) => !!l.failure || !!l.stats;

/**
 * Open a live, or go back to the one already open.
 *
 * Another live takes its place, as there is one microphone and one pair of ears.
 * Except for a host: opening someone else's must not take them off the air, so
 * the answer is `hosting` and theirs stays.
 */
export function openLive(request: LiveRequest): 'opened' | 'same' | 'hosting' {
  if (current && !over(current)) {
    const starting = request.id === 'new' && current.request.id === 'new' && !current.grant;
    if (starting || (request.id !== 'new' && request.id === current.grant?.live.id)) return 'same';
    if (current.grant?.host) return 'hosting';
  } else if (current?.stats && request.id === current.grant?.live.id) {
    return 'same';
  }
  if (current) closeLive();
  current = {
    key: ++seq,
    request,
    grant: null,
    room: null,
    onScreen: screens > 0,
    failure: null,
    allowed: { camera: false, microphone: false },
    lost: false,
    mutedBy: null,
    stats: null,
  };
  emit();
  return 'opened';
}

/** Whether a push about a live says what the open app already shows. */
export function quietLivePush(data: unknown): boolean {
  const { type, live_id: id } = (data ?? {}) as { type?: string; live_id?: string };
  if (type === 'live.invite' || type === 'live.cohost_invite') return true;
  return type === 'live.started' && !!id && id === current?.grant?.live.id;
}

/** Change it. An answer for a live that is no longer open is dropped. */
export function patchLive(key: number, patch: Partial<ActiveLive>): void {
  if (current?.key !== key) return;
  current = { ...current, ...patch };
  emit();
}

/** A live screen came to the front, or left it. Returns how to undo it. */
export function liveScreenShown(): () => void {
  let mine = true;
  const count = (n: number) => {
    screens += n;
    if (current && current.onScreen !== screens > 0) {
      current = { ...current, onScreen: screens > 0 };
      emit();
    }
  };
  count(1);
  return () => {
    if (!mine) return;
    mine = false;
    count(-1);
  };
}

/**
 * Leave the live, from anywhere. For a host this only closes it on this phone:
 * ending it for everyone is `endLive`, which is asked first.
 */
export function closeLive(): void {
  if (!current) return;
  const { grant, room, stats } = current;
  current = null;
  closeRoom();
  emit();
  // Not waited on: leaving must not depend on the network.
  if (grant && !stats) void leaveLive(grant.live.id).catch(() => {});
  void room?.disconnect().catch(() => {});
}
