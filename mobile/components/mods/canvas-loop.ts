import { useEffect, useRef } from 'react';

import { usePlace } from '@/components/mods/place';
import { useStableCallback } from '@/hooks/use-stable-callback';

/** `id` is whatever the system calls it. */
export type Finger = { kind: 'down' | 'move' | 'up' | 'cancel'; id: number; x: number; y: number };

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
    const one = () => {
      if (busy) return;
      busy = true;
      for (const m of moves.current.values()) view.touch(node, 'onTouch', m);
      moves.current.clear();
      const from = performance.now();
      void view.frame(node, from / 1000).then((bytes) => {
        busy = false;
        if (!here || !bytes.byteLength) return;
        show(new Float32Array(bytes));
        onFrame?.(performance.now() - from);
      });
    };
    const go = () => {
      one();
      // Paused, it is drawn once more, and stays.
      if (!paused) next = requestAnimationFrame(go);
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
