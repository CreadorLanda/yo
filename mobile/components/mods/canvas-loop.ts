import { useEffect, useRef } from 'react';

import { usePlace } from '@/components/mods/place';
import { useStableCallback } from '@/hooks/use-stable-callback';

/** `id` is whatever the system calls it. */
export type Finger = { kind: 'down' | 'move' | 'up' | 'cancel'; id: number; x: number; y: number };

/** After a picture that took long the app rests as long, whichever canvas it was of: what draws has half of it at most. */
let rests = 0;
const LONG = 6;

/**
 * Asks the mod for one picture after another, never two at a time: a script that is
 * slow draws less often, and nothing waits in a line behind it. What the fingers
 * did goes just before the picture that shows it.
 */
export function useCanvasLoop(node: number, { width, height, paused, turn, touched, draw }: {
  width: number;
  height: number;
  paused: boolean;
  /** Another number while it is paused: there is something new to show. */
  turn: unknown;
  /** The mod wants to know of touches. */
  touched: boolean;
  draw: (numbers: Float32Array) => void;
}): (finger: Finger) => void {
  const { view, still, onFrame } = usePlace();
  const moves = useRef(new Map<number, Finger>());
  /** The fingers that are down, each in its place: the mod knows them as 0, 1, 2. */
  const down = useRef<(number | null)[]>([]);
  const show = useStableCallback(draw);
  const seen = width > 0 && height > 0;
  const again = paused ? turn : null;

  useEffect(() => {
    if (!seen) return;
    view.canvas(node, width, height);
  }, [view, node, seen, width, height]);
  useEffect(() => () => view.canvas(node, 0, 0), [view, node]);

  useEffect(() => {
    if (!seen || still) return;
    let here = true;
    let busy = false;
    let next = 0;
    /** False when it has to be asked again. */
    const one = (): boolean => {
      if (busy) return true;
      if (performance.now() < rests) return false;
      busy = true;
      for (const m of moves.current.values()) view.touch(node, 'onTouch', m);
      moves.current.clear();
      const from = performance.now();
      void view.frame(node, from / 1000).then((bytes) => {
        busy = false;
        if (!here || !bytes.byteLength) return;
        const drawn = performance.now();
        show(new Float32Array(bytes));
        const now = performance.now();
        if (now - drawn > LONG) rests = now + (now - drawn);
        onFrame?.(now - from);
      });
      return true;
    };
    const go = () => {
      // Paused, it is drawn once more, and stays.
      if (!one() || !paused) next = requestAnimationFrame(go);
    };
    go();
    return () => {
      here = false;
      cancelAnimationFrame(next);
    };
  }, [view, node, seen, width, height, paused, again, still, show, onFrame]);

  return useStableCallback(({ kind, id, x, y }: Finger) => {
    if (!touched) return;
    let place = down.current.indexOf(id);
    if (kind === 'down') {
      if (place < 0) place = down.current.includes(null) ? down.current.indexOf(null) : down.current.length;
      down.current[place] = id;
    }
    // A mouse that only goes by is not a finger.
    if (place < 0) return;
    const finger = { kind, id: place, x, y };
    if (kind === 'move' && !paused) return void moves.current.set(place, finger);
    // Where it was going goes first, or a quick stroke would lose its end.
    const last = moves.current.get(place);
    if (last) view.touch(node, 'onTouch', last);
    moves.current.delete(place);
    if (kind === 'up' || kind === 'cancel') down.current[place] = null;
    view.touch(node, 'onTouch', finger);
  });
}

const HELD_MS = 420;
const HELD_STILL = 10;
/** A finger that stays where it was put. A canvas takes every touch for itself, so it has to say this one too. */
export function useHold(hold: (() => void) | undefined): (kind: Finger['kind'], x: number, y: number) => void {
  const from = useRef<{ x: number; y: number; timer: ReturnType<typeof setTimeout> } | null>(null);
  const forget = () => {
    if (from.current) clearTimeout(from.current.timer);
    from.current = null;
  };
  useEffect(() => forget, []);
  return useStableCallback((kind, x, y) => {
    if (!hold) return;
    if (kind === 'down') {
      const again = from.current !== null;
      forget();
      // A second finger is playing, and not holding.
      if (!again) from.current = { x, y, timer: setTimeout(() => { from.current = null; hold(); }, HELD_MS) };
    } else if (kind !== 'move' || (from.current && Math.hypot(x - from.current.x, y - from.current.y) > HELD_STILL)) forget();
  });
}
