import { useSyncExternalStore } from 'react';

import type { MessageNotice } from '@/data/notification-builder';

/**
 * The in-app message banner and the mini chat it opens (#656).
 *
 * With the app open, a message from another conversation used to become a
 * system notification: not in the app's design, and tapping it always left
 * whatever the person was doing. It now becomes this banner, which opens a
 * mini chat over the current screen. Plain module over useSyncExternalStore,
 * like the other stores.
 */

export type Banner = {
  /** Changes when a different conversation takes the banner over. */
  id: number;
  notice: MessageNotice;
  /** Messages from this conversation since the banner appeared. */
  count: number;
};

export type MiniChat = {
  chatId: string;
  name: string;
  avatarUri?: string;
  isGroup: boolean;
  peerUserId?: string;
};

/** How long the banner stays when left alone. */
export const BANNER_MS = 5000;

/**
 * A new message against the banner on screen: the same conversation updates
 * it in place, another one takes its place. The same message twice changes
 * nothing.
 */
export function mergeBanner(current: Banner | null, notice: MessageNotice, nextId: number): Banner {
  if (current && current.notice.chatId === notice.chatId) {
    if (notice.messageId > 0 && notice.messageId === current.notice.messageId) return current;
    return { id: current.id, notice, count: current.count + 1 };
  }
  return { id: nextId, notice, count: 1 };
}

let banner: Banner | null = null;
let mini: MiniChat | null = null;
// Bumped when a message arrives for the conversation the mini chat shows.
let miniTick = 0;
let nextId = 1;
let hideTimer: ReturnType<typeof setTimeout> | null = null;
const listeners = new Set<() => void>();

function emit() {
  listeners.forEach((l) => l());
}

function subscribe(l: () => void) {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
}

function clearTimer() {
  if (hideTimer) {
    clearTimeout(hideTimer);
    hideTimer = null;
  }
}

/** Show a message in the banner, or refresh the one already there. */
export function showMessageBanner(notice: MessageNotice): void {
  banner = mergeBanner(banner, notice, nextId);
  if (banner.id === nextId) nextId += 1;
  scheduleHide();
  emit();
}

/** Restart the countdown: while a finger is on the banner it stays. */
export function scheduleHide(ms = BANNER_MS): void {
  clearTimer();
  hideTimer = setTimeout(() => dismissBanner(), ms);
}

export function holdBanner(): void {
  clearTimer();
}

export function dismissBanner(): void {
  clearTimer();
  if (!banner) return;
  banner = null;
  emit();
}

export function useMessageBanner(): Banner | null {
  return useSyncExternalStore(subscribe, () => banner);
}

export function openMiniChat(chat: MiniChat): void {
  clearTimer();
  banner = null;
  mini = chat;
  emit();
}

export function closeMiniChat(): void {
  if (!mini) return;
  mini = null;
  emit();
}

export function getMiniChat(): MiniChat | null {
  return mini;
}

export function useMiniChat(): MiniChat | null {
  return useSyncExternalStore(subscribe, () => mini);
}

/** Whether the mini chat is over the screen: a story under it pauses. */
export function useMiniChatOpen(): boolean {
  return useSyncExternalStore(subscribe, () => mini !== null);
}

/** A message for the mini chat's conversation arrived: reload it. */
export function noteMiniChatMessage(chatId: string): boolean {
  if (!mini || mini.chatId !== chatId) return false;
  miniTick += 1;
  emit();
  return true;
}

export function useMiniChatTick(): number {
  return useSyncExternalStore(subscribe, () => miniTick);
}

/** Drop everything on sign-out. */
export function resetInAppBanner(): void {
  clearTimer();
  banner = null;
  mini = null;
  emit();
}
