import type { Ended, Engine, Filmed, Lens } from '@/modules/zwo-lens';

/**
 * How a video of the camera ends, for whoever films it. There are many ways, and
 * in each of them exactly one word comes back, or somebody would look at a clock
 * that goes on over a video that is not there. Pure, but for the time it waits.
 */

/** `worn`: the filter is in the file already, and must not be put on it again. `full`: it ended because the phone has no more room. */
export type Clip = { uri: string; durationMs?: number; width?: number; height?: number; worn: boolean; full?: boolean };
/** Exactly one of the two is called, once, whoever ended it: the person, another app, or the phone. */
export type Filming = { done: (clip: Clip) => void; lost: (why: Ended) => void };

/** What of the engine films. */
type Films = Pick<Engine, 'startRecording' | 'stopRecording' | 'onEnded'>;

/** A video ends in more than one way, and sometimes in two at once. */
export function once({ done, lost }: Filming): Filming {
  let over = false;
  const first = <T,>(then: (what: T) => void) => (what: T) => {
    if (over) return;
    over = true;
    then(what);
  };
  return { done: first(done), lost: first(lost) };
}

/** A file is whole a moment after its video ended by itself, and whoever stops it just then is not told that it is lost. */
export const WHOLE_MS = 6000;

/** With the module, which also ends a video by itself before anything of it is lost. */
export async function filmWith({ engine, lens }: { engine: Films; lens: Lens }, how: { bitRate: number; sound: boolean }, told: Filming): Promise<{ end: () => Promise<void> } | null> {
  let over = false;
  const settle = (film: Filmed | null, why: Ended | null) => {
    if (over) return;
    over = true;
    hearing.remove();
    if (film) told.done({ uri: film.uri, durationMs: film.durationMs, width: film.width, height: film.height, worn: true, ...(why === 'full' ? { full: true } : {}) });
    else told.lost(why ?? 'failed');
  };
  const hearing = engine.onEnded(lens, (why, film) => settle(film, why));
  try {
    await engine.startRecording(lens, how);
  } catch (e) {
    over = true;
    hearing.remove();
    throw e;
  }
  if (over) return null;
  return {
    end: async () => {
      try {
        settle(await engine.stopRecording(lens), null);
      } catch {
        setTimeout(() => settle(null, 'failed'), WHOLE_MS);
      }
    },
  };
}
