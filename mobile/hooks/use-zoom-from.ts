import { NavigationRouteContext } from '@react-navigation/native';
import { router, type Href } from 'expo-router';
import { useContext, useEffect, useRef } from 'react';
import type { View } from 'react-native';

import { holdSpot, openDoor } from '@/components/motion/zoom-door';

export type ZoomOpen = (pathname: string, params: Record<string, string>) => Promise<void>;

/**
 * For whatever opens a page out of itself: put `ref` on what the page should
 * grow from, `radius` as round as that is, and go there with `open`. `key` is
 * what the page calls the thing, so that it can find its way back.
 */
export function useZoomFrom(key: string, radius: number) {
  const ref = useRef<View>(null);
  // Not `useRoute`, which throws where there is no page: the chat that opens
  // from a banner is drawn over all of them.
  const screen = useContext(NavigationRouteContext)?.key ?? '';
  const busy = useRef(false);
  useEffect(() => holdSpot({ key, screen, r: radius, node: () => ref.current }), [key, screen, radius]);

  const open: ZoomOpen = async (pathname, params) => {
    // A second tap while the first is on its way opened the page twice.
    if (busy.current) return;
    busy.current = true;
    setTimeout(() => {
      busy.current = false;
    }, 700);
    const zoom = await openDoor({ key, screen, r: radius, node: () => ref.current });
    router.push({ pathname, params: zoom ? { ...params, zoom } : params } as Href);
  };
  return { ref, open };
}
