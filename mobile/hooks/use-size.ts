import { useCallback, useRef, useState } from 'react';
import type { LayoutChangeEvent, View } from 'react-native';

type Size = { w: number; h: number };
/** Nearer than this is the same: a phone rounds to its own pixels. */
const near = (d: number) => (Math.abs(d) < 1 ? 0 : d);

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
 * there is one step. What it was wrong by is kept, for when it changes.
 */
export function useSize(guess?: Size) {
  const gw = guess?.w ?? 0;
  const gh = guess?.h ?? 0;
  const [off, setOff] = useState<Size>({ w: 0, h: 0 });
  const last = useRef(off);
  const put = useCallback((w: number, h: number) => {
    const next = { w: near(w - gw), h: near(h - gh) };
    if (last.current.w === next.w && last.current.h === next.h) return;
    last.current = next;
    setOff(next);
  }, [gw, gh]);
  const ref = useCallback((view: View | null) => view?.measureLayout?.(view, (_x, _y, w, h) => put(w, h)), [put]);
  const onLayout = useCallback((e: LayoutChangeEvent) => put(e.nativeEvent.layout.width, e.nativeEvent.layout.height), [put]);
  return { size: { w: gw + off.w, h: gh + off.h }, ref, onLayout };
}
