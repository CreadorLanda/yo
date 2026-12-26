import { router, type Href } from 'expo-router';

import { openDoorAt } from '@/components/motion/zoom-door';
import { tileOf } from '@/data/creations/browse';
import { haveCreation, haveTest, sayCannot, stopBringing, useBringing } from '@/data/creations/flow';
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

/** What the one main button of a creation says and does. `test`: on the page of something this person tests, where it is that version it is about. */
export function useMainAction(item: Item, spot: Spotted, test = false): { main: Main; act: () => void; progress: number | null; stop: () => void } {
  const here = useInstalled(item.id);
  // With the one from the gallery on the phone, the one to be tested is still to come.
  const it = test && here?.channel !== 'beta' ? undefined : here;
  const have = () => (test ? haveTest(item.id, item.name) : haveCreation(item.id, item.name));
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
    if (!item.house && !(await have())) return;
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
          await have();
          return;
        case 'use': {
          if (!(await have())) return;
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
