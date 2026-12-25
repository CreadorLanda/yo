import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { useDeclaredAge } from '@/data/creations/age-store';
import { askList, shownTo, useGalleryRevision } from '@/data/creations/gallery';
import type { Item } from '@/data/creations/model';

/**
 * A list of the gallery, page after page. What was seen a moment ago is there
 * at once when somebody comes back to it, and an answer that arrives after the
 * question changed is thrown away.
 */
export type GalleryQuery = { kind?: string; category?: string; q?: string; sort?: 'used' | 'new' };
export type GalleryList = {
  items: Item[];
  /** `more`: the next page is on its way. `away`: nobody answered, with nothing to show in its place. */
  state: 'loading' | 'ready' | 'more' | 'away';
  more: () => void;
  refresh: () => Promise<void>;
};

const PAGE = 24;
const FRESH_MS = 3 * 60_000;
const KEPT_MOST = 40;

type Kept = { items: Item[]; next: string | null; at: number };
const kept = new Map<string, Kept>();

export function useGalleryList(query: GalleryQuery, wanted = true): GalleryList {
  const { kind, category, q, sort } = query;
  const key = JSON.stringify([kind, category, q, sort]);
  const [shown, setShown] = useState<{ key: string; list: Kept | null; state: GalleryList['state'] }>(() => ({ key, list: kept.get(key) ?? null, state: kept.has(key) ? 'ready' : 'loading' }));
  // Another question: what is known of it at once, and never what was the answer to the one before.
  if (shown.key !== key) setShown({ key, list: kept.get(key) ?? null, state: kept.has(key) ? 'ready' : 'loading' });
  const asked = useRef(0);

  const ask = useCallback(
    async (from: Kept | null) => {
      const mine = ++asked.current;
      setShown((was) => (was.key === key ? { ...was, state: from ? 'more' : was.list ? 'ready' : 'loading' } : was));
      try {
        const page = await askList({ kind, category, q, sort, limit: PAGE, ...(from?.next ? { before: from.next } : {}) });
        const had = new Set(from?.items.map((it) => it.id));
        const list = { items: [...(from?.items ?? []), ...page.items.filter((it) => !had.has(it.id))], next: page.next, at: Date.now() };
        if (kept.size >= KEPT_MOST) kept.clear();
        kept.set(key, list);
        if (mine === asked.current) setShown({ key, list, state: 'ready' });
      } catch {
        if (mine === asked.current) setShown((was) => (was.key === key ? { ...was, state: was.list ? 'ready' : 'away' } : was));
      }
    },
    [key, kind, category, q, sort],
  );

  useEffect(() => {
    if (!wanted) return;
    const had = kept.get(key);
    if (!had || Date.now() - had.at > FRESH_MS) void ask(null);
  }, [wanted, key, ask]);

  const age = useDeclaredAge();
  const revision = useGalleryRevision();
  const { list, state } = shown;
  // eslint-disable-next-line react-hooks/exhaustive-deps -- the revision stands for what was blocked
  const items = useMemo(() => shownTo(list?.items ?? [], age), [list, age, revision]);
  return {
    items,
    state,
    more: () => {
      if (state === 'ready' && list?.next) void ask(list);
    },
    refresh: () => ask(null),
  };
}

/** Sign-out. */
export function forgetGalleryLists(): void {
  kept.clear();
}
