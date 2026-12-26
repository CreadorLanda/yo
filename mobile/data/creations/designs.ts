import { useEffect, useSyncExternalStore } from 'react';

import { drawnFrom, readDesign } from '@/data/creations/design';
import { said, type Item } from '@/data/creations/model';
import type { ThemePack } from '@/data/theme-model';

/**
 * The designs of the themes that are on the screen, for each to show itself in
 * the gallery. They come from the server as they are needed and are only drawn:
 * a theme that is used comes with its seal, through `install`.
 */
const MOST = 120;

const designs = new Map<string, ThemePack | null>();
const asking = new Set<string>();
const listeners = new Set<() => void>();

async function load(item: Item): Promise<void> {
  const { design } = item;
  if (!design || designs.has(design) || asking.has(design)) return;
  asking.add(design);
  try {
    const res = await fetch(design);
    // Not there for good. With no network, the next one to show it asks again.
    const read = res.ok ? readDesign(await res.text(), { id: item.id, name: item.name, by: item.by.name, about: said(item.about, 'en') }) : null;
    if (res.ok || res.status === 404) {
      if (designs.size >= MOST) designs.clear();
      const folder = /^.*?\/m\/[^/]+\/[^/]+\//.exec(design)?.[0] ?? '';
      designs.set(design, read && drawnFrom(read, (path) => folder + path));
      listeners.forEach((l) => l());
    }
  } catch {
    /* no network */
  } finally {
    asking.delete(design);
  }
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => void listeners.delete(l);
};

/** The design of a theme. Undefined while it is on its way, and null when it cannot be drawn. */
export function useDesign(item: Item | null): ThemePack | null | undefined {
  useEffect(() => {
    if (item) void load(item);
  }, [item]);
  const read = () => (item?.design ? designs.get(item.design) : null);
  return useSyncExternalStore(subscribe, read, read);
}
