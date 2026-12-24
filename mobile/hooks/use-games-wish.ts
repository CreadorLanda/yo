import { useEffect, useRef } from 'react';

import { useStableCallback } from '@/hooks/use-stable-callback';

/** How long a wish to see the games holds, once the call is on screen. */
export const WISH_MS = 3000;

type Wish = {
  /** The screen was opened to show the games. */
  asked: boolean;
  /** There is somebody to play with. */
  can: boolean;
  /** The wish was read: take it out of the address, or coming back would repeat it. */
  onTaken: () => void;
  onGrant: () => void;
};

/**
 * The games asked for on the way into a call. The people of a call that is
 * already running only arrive a moment after its screen, so the wish waits for
 * them; but a list that opened by itself minutes later, when somebody answers,
 * would be nobody's wish.
 */
export function useGamesWish({ asked, can, onTaken, onGrant }: Wish): void {
  const until = useRef(0);
  const taken = useStableCallback(onTaken);
  const grant = useStableCallback(onGrant);
  useEffect(() => {
    if (!asked) return;
    until.current = Date.now() + WISH_MS;
    taken();
  }, [asked, taken]);
  useEffect(() => {
    if (!can || Date.now() > until.current) return;
    until.current = 0;
    grant();
  }, [asked, can, grant]);
}
