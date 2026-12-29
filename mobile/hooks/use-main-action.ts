import { router, useNavigation, type Href } from 'expo-router';
import { useEffect, useRef } from 'react';

import { openDoorAt } from '@/components/motion/zoom-door';
import { tileOf } from '@/data/creations/browse';
import { haveCreation, haveTest, sayCannot, sayTooYoung, stopBringing, useBringing } from '@/data/creations/flow';
import { useInstalled } from '@/data/creations/installed';
import { mainOf, type Main } from '@/data/creations/main-action';
import type { Item } from '@/data/creations/model';
import { openCreation, useCanOpen } from '@/data/creations/openers';
import { useStop } from '@/data/creations/running';
import { acceptMore, moreOf } from '@/data/creations/updates';
import { applyTheme, getActivePack, useActiveThemeId, useThemeTrial } from '@/data/theme-store';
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

  // Bringing something can take a while, and by then somebody may be elsewhere: a game or the camera does not come up over that.
  const navigation = useNavigation();
  const present = useRef(true);
  useEffect(() => {
    present.current = true;
    return () => void (present.current = false);
  }, []);
  const looks = () => present.current && navigation.isFocused();

  const play = async () => {
    console.warn('[teste] play', item.id, item.house, present.current, navigation.isFocused());
    if (!item.house && !(await have())) return;
    if (!looks()) return;
    openWith(item.id);
    const at = tileOf(spot.place, spot.id);
    const zoom = await openDoorAt(screen, at, { web: true });
    console.warn('[teste] door', zoom, present.current, navigation.isFocused());
    if (!looks()) return;
    router.push({ pathname: '/games/web/[id]', params: { id: item.id, at, ...(zoom ? { zoom } : {}) } } as Href);
  };

  const act = useStableCallback(() => {
    console.warn('[teste] act', item.id, main);
    void (async () => {
      switch (main) {
        case 'play':
          return play();
        case 'install':
          await have();
          return;
        case 'use': {
          const worn = getActivePack()?.id;
          if (!(await have())) return;
          // Another theme was put on meanwhile, and the last one they chose is the one they want.
          if (item.kind === 'theme') {
            if (getActivePack()?.id === worn) applyTheme(item.id);
          } else if (looks()) openCreation(item.kind, item.id);
          return;
        }
        case 'open':
          return openCreation(item.kind, item.id);
        case 'update':
          if (!(await acceptMore(item.id))) sayTooYoung(item.id, item.name);
      }
    })().catch(() => sayCannot(item.name, 'away'));
  });
  return { main, act, progress, stop: () => stopBringing(item.id) };
}
