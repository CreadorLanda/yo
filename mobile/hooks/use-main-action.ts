import { router, type Href } from 'expo-router';

import { openDoorAt } from '@/components/motion/zoom-door';
import { tileOf } from '@/data/creations/browse';
import { haveCreation, sayCannot, stopBringing, useBringing } from '@/data/creations/flow';
import { useInstalled } from '@/data/creations/installed';
import { mainOf, type Main } from '@/data/creations/main-action';
import type { Item } from '@/data/creations/model';
import { openCreation, useCanOpen } from '@/data/creations/openers';
import { useStop } from '@/data/creations/running';
import { acceptMore, moreOf } from '@/data/creations/updates';
import { applyTheme, useActiveThemeId, useThemeTrial } from '@/data/theme-store';
import { openWith } from '@/data/web-games/store';
import { useStableCallback } from '@/hooks/use-stable-callback';
import { useScreenKey } from '@/hooks/use-zoom-from';

/** Where the picture of a creation is on this page, for what opens to grow out of it. */
export type Spotted = { place: string; id: string };

/** What the one main button of a creation says and does. */
export function useMainAction(item: Item, spot: Spotted): { main: Main; act: () => void; progress: number | null; stop: () => void } {
  const it = useInstalled(item.id);
  const stop = useStop(item.id);
  const active = useActiveThemeId();
  const trying = useThemeTrial();
  const progress = useBringing(item.id);
  const screen = useScreenKey();
  const opens = useCanOpen(item.kind, item.id);
  const main = mainOf({
    kind: item.kind,
    house: item.house,
    here: !!it,
    stop,
    waits: !!it && !!moreOf(it),
    inForce: active === item.id && !trying,
    opens,
  });

  const play = async () => {
    if (!item.house && !(await haveCreation(item.id, item.name))) return;
    openWith(item.id);
    const at = tileOf(spot.place, spot.id);
    const zoom = await openDoorAt(screen, at, { web: true });
    router.push({ pathname: '/games/web/[id]', params: { id: item.id, at, ...(zoom ? { zoom } : {}) } } as Href);
  };

  const act = useStableCallback(() => {
    void (async () => {
      switch (main) {
        case 'play':
          return play();
        case 'install':
          await haveCreation(item.id, item.name);
          return;
        case 'use': {
          const here = await haveCreation(item.id, item.name);
          if (!here) return;
          if (item.kind === 'theme') applyTheme(item.id);
          else openCreation(item.kind, item.id);
          return;
        }
        case 'open':
          return openCreation(item.kind, item.id);
        case 'update':
          await acceptMore(item.id);
      }
    })().catch(() => sayCannot(item.name, 'away'));
  });
  return { main, act, progress, stop: () => stopBringing(item.id) };
}
