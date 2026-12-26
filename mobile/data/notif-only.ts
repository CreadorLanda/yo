import { useSyncExternalStore } from 'react';

import type { NotifCategory, NotifPrefs, NotifSource } from '@/data/api/notifications';
import { noteNotifPrefs, noticesPaused } from '@/data/notif-prefs';

/**
 * Being notified only of some people, groups, channels or games.
 *
 * The server holds back the pushes. What the open app announces by itself (the
 * message banner, an invitation to a table or to a live) asks here, so that it
 * does not bring back what was left out.
 */

/** What each category can be narrowed to, as the server has it. */
export const CHOOSABLE: Record<NotifCategory, readonly NotifSource['kind'][]> = {
  messages: ['person'],
  groups: ['group'],
  calls: ['person', 'group'],
  stories: ['person'],
  lives: ['person', 'group', 'channel'],
  channels: ['channel'],
  games: ['game'],
};

export const CATEGORIES = Object.keys(CHOOSABLE) as NotifCategory[];

export type Reach = 'all' | 'only' | 'none';

let known: { userId: string; prefs: NotifPrefs } | null = null;
const listeners = new Set<() => void>();

function set(next: typeof known): void {
  known = next;
  listeners.forEach((l) => l());
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

const current = () => known?.prefs ?? null;

/** What the account has chosen, as the server last said it. */
export const useNotifChoices = (): NotifPrefs | null => useSyncExternalStore(subscribe, current, current);

export function noteNotifChoices(userId: string | null | undefined, prefs: NotifPrefs): void {
  if (!userId) return;
  noteNotifPrefs(userId, prefs);
  set({ userId, prefs });
}

/** Forget them, on sign-out. */
export function resetNotifChoices(): void {
  set(null);
}

/** Who a category notifies of. An older server says nothing of the newer ones: on. */
export function reachOf(prefs: NotifPrefs, category: NotifCategory): Reach {
  if (prefs[category] === false) return 'none';
  return prefs.only?.[category]?.length ? 'only' : 'all';
}

/** What the category was narrowed to. Kept while it is off, to be there when it is on again. */
export const chosenIn = (prefs: NotifPrefs, category: NotifCategory): NotifSource[] => prefs.only?.[category] ?? [];

/**
 * Whether something that comes from these may be announced. Until the choices
 * are known it says yes, as the server does for a new account.
 */
export function noticeWanted(
  userId: string | null | undefined,
  category: NotifCategory,
  ...from: { kind: NotifSource['kind']; id?: string | null }[]
): boolean {
  if (!userId || known?.userId !== userId) return true;
  // Paused (#718): it waits in the activity tab.
  if (noticesPaused()) return false;
  const reach = reachOf(known.prefs, category);
  if (reach !== 'only') return reach === 'all';
  return chosenIn(known.prefs, category).some((c) => from.some((f) => f.kind === c.kind && f.id === c.id));
}

/** The list with these of one kind in it, and the other kinds as they were. */
export function withKind(chosen: NotifSource[], kind: NotifSource['kind'], picked: NotifSource[]): NotifSource[] {
  const kept = chosen.filter((c) => c.kind !== kind || picked.some((p) => p.id === c.id));
  return [...kept, ...picked.filter((p) => p.kind === kind && !kept.some((k) => k.kind === kind && k.id === p.id))];
}

/** The ones that still notify of everybody, when others were narrowed: what "only what I chose" turns off. */
export function stillOpen(prefs: NotifPrefs): NotifCategory[] {
  const reaches = CATEGORIES.map((c) => reachOf(prefs, c));
  return reaches.includes('only') ? CATEGORIES.filter((_, i) => reaches[i] === 'all') : [];
}
