import { useState } from 'react';

import type { Part } from '@/data/creations/studio-model';
import { showToast } from '@/data/toast-store';
import type { Asked } from '@/hooks/use-asked';
import { t } from '@/i18n';

/** The rest of a list that came in part, put after what is there. */
export function useMore<T extends { id: string }>(asked: Asked<Part<T>> & { set: (change: (was: Part<T>) => Part<T>) => void }, ask: (next: string) => Promise<Part<T>>): { busy: boolean; more: () => Promise<void> } {
  const [busy, setBusy] = useState(false);
  const more = async () => {
    const next = asked.value?.next;
    if (!next || busy) return;
    setBusy(true);
    try {
      const page = await ask(next);
      asked.set((was) => ({ items: [...was.items, ...page.items.filter((it) => !was.items.some((x) => x.id === it.id))], next: page.next }));
    } catch {
      showToast(t('gallery.failed'), 'error');
    } finally {
      setBusy(false);
    }
  };
  return { busy, more };
}
