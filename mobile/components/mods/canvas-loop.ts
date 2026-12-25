import { useEffect, useRef } from 'react';

import { usePlace } from '@/components/mods/place';
import { useStableCallback } from '@/hooks/use-stable-callback';

export type Finger = { kind: 'down' | 'move' | 'up' | 'cancel'; id: number; x: number; y: number };

/**
 * Asks the mod for one picture after another, never two at a time: a script that is
 * slow draws less often, and nothing waits in a line behind it. What the fingers
 * did goes just before the picture that shows it.
 */
export function useCanvasLoop(node: number, { width, height, paused, touched, draw }: {
  width: number;
  height: number;
  paused: boolean;
  /** The mod wants to know of touches. */
  touched: boolean;
  draw: (numbers: Float32Array) => void;
}): (finger: Finger) => void {
  const { view, still, onFrame } = usePlace();
  const moves = useRef(new Map<number, Finger>());
  const show = useStableCallback(draw);
  const seen = width > 0 && height > 0;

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
    const turn = () => {
      one();
      // Paused, it is drawn once more in its new size, and stays.
      if (!paused) next = requestAnimationFrame(turn);
    };
    turn();
    return () => {
      here = false;
      cancelAnimationFrame(next);
    };
  }, [view, node, seen, width, height, paused, still, show, onFrame]);

  return useStableCallback((finger: Finger) => {
    if (!touched) return;
    if (finger.kind === 'move') return void moves.current.set(finger.id, finger);
    // Where it was going goes first, or a quick stroke would lose its end.
    const last = moves.current.get(finger.id);
    if (last) view.touch(node, 'onTouch', last);
    moves.current.delete(finger.id);
    view.touch(node, 'onTouch', finger);
  });
}
