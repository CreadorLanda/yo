import { useCallback, useState } from 'react';
import type { LayoutChangeEvent, View } from 'react-native';

type Size = { w: number; h: number };
/** A size, and what had been worked out when it was measured. */
type Known = Size & { gw?: number; gh?: number };
/** Nearer than this is the same: a phone rounds to its own pixels. */
const near = (said: number, guess?: number) => (guess !== undefined && Math.abs(said - guess) < 1 ? guess : said);

/**
 * The room something has, for what cannot be drawn without knowing it: `ref`
 * and `onLayout` go on the view that takes the room.
 *
 * `onLayout` by itself answers after the view is on the screen, empty, and a
 * table that takes a moment to draw leaves it empty for that long. So a phone is
 * also asked as soon as the view is made, and it answers at once. Asked relative
 * to itself, a page that is still growing into place gives the size it will have.
 *
 * Even that is a second step, and something moving elsewhere on the screen may
 * show the first. Whoever can work the room out gives it as `guess`, and then
 * there is one step. What was measured holds until there is another guess: what
 * the last one was wrong by may be the very thing the new one counts on.
 */
export function useSize(guess?: Size) {
  const gw = guess?.w;
  const gh = guess?.h;
  const [size, setSize] = useState<Known>({ w: gw ?? 0, h: gh ?? 0, gw, gh });
  if (gw !== undefined && gh !== undefined && (size.gw !== gw || size.gh !== gh)) setSize({ w: gw, h: gh, gw, gh });
  const put = useCallback((w: number, h: number) => {
    const next = { w: near(w, gw), h: near(h, gh), gw, gh };
    setSize((is) => (is.w === next.w && is.h === next.h && is.gw === gw && is.gh === gh ? is : next));
  }, [gw, gh]);
  const ref = useCallback((view: View | null) => view?.measureLayout?.(view, (_x, _y, w, h) => put(w, h)), [put]);
  const onLayout = useCallback((e: LayoutChangeEvent) => put(e.nativeEvent.layout.width, e.nativeEvent.layout.height), [put]);
  return { size, ref, onLayout };
}
