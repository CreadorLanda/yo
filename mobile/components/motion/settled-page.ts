type Leaving<A> = { data: { action: A }; preventDefault: () => void };
type Ended = { data: { closing: boolean } };

/** What is used of a page's navigation. */
export type PageNavigation<A> = {
  addListener(what: 'beforeRemove', does: (e: Leaving<A>) => void): () => void;
  addListener(what: 'transitionEnd', does: (e: Ended) => void): () => void;
  dispatch: (action: A) => void;
};

/** For a page that comes in with no animation, which may never say it has ended. */
const IN_BY_NOW_MS = 1000;

type Clock = { set: (run: () => void, ms: number) => unknown; clear: (timer: never) => void };
const clockOnTheWall: Clock = { set: (run, ms) => setTimeout(run, ms), clear: (timer) => clearTimeout(timer) };

/**
 * A page asked to leave while it is still coming in leaves as soon as it is in.
 *
 * Android's pull-to-refresh cannot be taken off the screen half way in: it is
 * left counting one child too many and the app closes on the next frame.
 */
export function leaveOnceIn<A>(navigation: PageNavigation<A>, clock: Clock = clockOnTheWall): () => void {
  let isIn = false;
  let asked: { action: A } | null = null;
  const settle = () => {
    if (isIn) return;
    isIn = true;
    if (asked) navigation.dispatch(asked.action);
  };
  const timer = clock.set(settle, IN_BY_NOW_MS);
  const ended = navigation.addListener('transitionEnd', (e) => {
    if (!e.data.closing) settle();
  });
  const leaving = navigation.addListener('beforeRemove', (e) => {
    if (isIn) return;
    e.preventDefault();
    asked = { action: e.data.action };
  });
  return () => {
    isIn = true;
    clock.clear(timer as never);
    ended();
    leaving();
  };
}
