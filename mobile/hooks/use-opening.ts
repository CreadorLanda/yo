import { useEffect, useState } from 'react';

/** The page that opens is in place by now. */
const COMES_IN_MS = 320;
/** Frames from when it is on the screen until it has been drawn: the first of them waits for the graphics. */
const FRAMES = 4;

/**
 * For a page with something heavy to draw. `begun`: the page is in place, and
 * it can be put on it. `drawn`: it is there to be seen. `ready` false holds it.
 */
export function useOpening(ready = true): { begun: boolean; drawn: boolean } {
  const [begun, setBegun] = useState(false);
  const [drawn, setDrawn] = useState(false);
  useEffect(() => {
    if (!ready || begun) return;
    const timer = setTimeout(() => setBegun(true), COMES_IN_MS);
    return () => clearTimeout(timer);
  }, [ready, begun]);
  useEffect(() => {
    if (!begun) return;
    let left = FRAMES;
    let id = requestAnimationFrame(function next() {
      left -= 1;
      if (left > 0) id = requestAnimationFrame(next);
      else setDrawn(true);
    });
    return () => cancelAnimationFrame(id);
  }, [begun]);
  return { begun, drawn };
}
