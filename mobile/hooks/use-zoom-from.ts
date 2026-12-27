import { NavigationRouteContext } from '@react-navigation/native';
import { router, type Href } from 'expo-router';
import { useContext, useEffect, useRef } from 'react';
import type { View } from 'react-native';

import { holdSpot, openDoor } from '@/components/motion/zoom-door';

/** The page something is on, for telling it from the same thing on another. */
export function useScreenKey(): string {
  // Not `useRoute`, which throws where there is no page: the chat that opens
  // from a banner is drawn over all of them.
  return useContext(NavigationRouteContext)?.key ?? '';
}

/** Put it on a photo that opens out of its place, so that it finds its way back. */
export function useSpot(key: string, radius: number) {
  const ref = useRef<View>(null);
  const screen = useScreenKey();
  useEffect(() => holdSpot({ key, screen, r: radius, node: () => ref.current }), [key, screen, radius]);
  return ref;
}

export type ZoomOpen = (pathname: string, params: Record<string, string>) => Promise<void>;

/**
 * For whatever opens a page out of itself: put `ref` on what the page should
 * grow from, `radius` as round as that is, and go there with `open`. `key` is
 * what the page calls the thing, so that it can find its way back.
 */
export function useZoomFrom(key: string, radius: number, how?: { web?: boolean }) {
  const ref = useSpot(key, radius);
  const screen = useScreenKey();
  const busy = useRef(false);

  const open: ZoomOpen = async (pathname, params) => {
    // A second tap while the first is on its way opened the page twice.
    if (busy.current) return;
    busy.current = true;
    setTimeout(() => {
      busy.current = false;
    }, 700);
    const zoom = await openDoor({ key, screen, r: radius, node: () => ref.current }, how);
    router.push({ pathname, params: zoom ? { ...params, zoom } : params } as Href);
  };
  return { ref, open };
}
