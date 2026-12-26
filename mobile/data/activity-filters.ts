import { useSyncExternalStore } from 'react';

import { filterId, type OwnFilter } from '@/data/activity-filter';
import { activityFilter, setActivityFilter } from '@/data/activity-store';
import { getCurrentUser } from '@/data/auth-store';
import { getSecret, setSecret } from '@/data/db/secrets';

/**
 * The filters a person made for the activity tab, after the ones that come
 * with it. They stay on this phone, as the ones over the chat list do.
 */
let filters: OwnFilter[] = [];
let whose: string | null = null;
let ready: Promise<void> = Promise.resolve();
const listeners = new Set<() => void>();
const place = (id: string) => `activity.filters.${id}`;

export const OWN_FILTERS_MAX = 20;

function set(next: OwnFilter[]) {
  filters = next;
  listeners.forEach((l) => l());
}

export function useOwnFilters(): OwnFilter[] {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => filters,
    () => filters,
  );
}

/** Read once for each person. Safe to call every time the tab opens. */
export function loadOwnFilters(): Promise<void> {
  const me = getCurrentUser()?.id;
  if (!me) return Promise.resolve();
  if (whose === me) return ready;
  whose = me;
  ready = getSecret(place(me)).then(
    (raw) => {
      if (raw && whose === me) set(JSON.parse(raw) as OwnFilter[]);
    },
    // No database: the ones that come with the tab are still there.
    () => {},
  );
  return ready;
}

/** Once the ones there were are known, not to write over them. */
async function keep(change: (now: OwnFilter[]) => OwnFilter[]): Promise<void> {
  await loadOwnFilters();
  set(change(filters));
  if (whose) await setSecret(place(whose), JSON.stringify(filters)).catch(() => {});
}

/** A new one, or another shape of one there is. It is the one in use from here. */
export function saveOwnFilter(what: { id?: string; name: string; topics: string[] }): Promise<void> {
  const filter: OwnFilter = { id: what.id ?? `own-${Date.now().toString(36)}`, name: what.name.trim(), topics: what.topics };
  void setActivityFilter(filter);
  return keep((now) =>
    now.some((f) => f.id === filter.id) ? now.map((f) => (f.id === filter.id ? filter : f)) : [...now, filter].slice(0, OWN_FILTERS_MAX),
  );
}

export function removeOwnFilter(id: string): Promise<void> {
  if (filterId(activityFilter()) === id) void setActivityFilter('all');
  return keep((now) => now.filter((f) => f.id !== id));
}

/** They stay on the phone for when their person is back. */
export function resetActivityFilters(): void {
  whose = null;
  set([]);
}
