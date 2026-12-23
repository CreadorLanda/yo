import { useEffect, useSyncExternalStore } from 'react';

/**
 * Who has the microphone or the camera besides a live.
 *
 * A live goes on while the person uses the rest of the app, with its microphone
 * open. A screen that records says so here, and the live stops listening until it
 * is done: a voice message to one friend is not for the audience.
 */
type Hold = { microphone?: boolean; camera?: boolean };

const holds = new Set<Hold>();
let held = { microphone: false, camera: false };
const listeners = new Set<() => void>();

function changed() {
  let microphone = false;
  let camera = false;
  holds.forEach((h) => {
    microphone ||= !!h.microphone;
    camera ||= !!h.camera;
  });
  if (microphone === held.microphone && camera === held.camera) return;
  held = { microphone, camera };
  listeners.forEach((l) => l());
}

/** Take it. The answer gives it back, and is safe to call twice. */
export function holdCapture(what: Hold): () => void {
  const mine = { ...what };
  holds.add(mine);
  changed();
  return () => {
    holds.delete(mine);
    changed();
  };
}

export const capturesHeld = () => held;

export function useCapturesHeld() {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    capturesHeld,
    capturesHeld,
  );
}

/** For a screen: held while `active`, given back when it ends or goes away. */
export function useHoldCapture(what: 'microphone' | 'camera', active: boolean): void {
  useEffect(() => (active ? holdCapture({ [what]: true }) : undefined), [what, active]);
}
