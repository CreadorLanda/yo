import type { Line, LineEars } from '@/data/web-games/line';

/**
 * A line that whoever makes a game can make worse, to see what it does then: slow,
 * as a phone far from a mast has it, or none at all. Between the room and the real
 * line, so that everything over it behaves as it would.
 */
export type Rough = 'fine' | 'slow' | 'none';

/** Each way, in ms, and how much of what may be lost is. */
const SLOW = { least: 260, more: 240, loses: 0.15 };

export function roughLine({ now = Date.now, random = Math.random, later = (f, ms) => void setTimeout(f, ms) }: {
  now?: () => number;
  random?: () => number;
  later?: (f: () => void, ms: number) => void;
} = {}) {
  let how: Rough = 'fine';
  let real = false;
  let ears: LineEars | null = null;
  /** What is being waited for of before a fall does not come after it. */
  let fall = 0;
  /** What loses nothing keeps its order. */
  const after = { in: 0, out: 0 };

  const pass = (way: 'in' | 'out', keeps: boolean, go: () => void) => {
    if (how === 'none') return;
    if (how === 'fine' && after[way] <= now()) return go();
    if (!keeps && random() < SLOW.loses) return;
    const mine = fall;
    const wait = how === 'slow' ? SLOW.least + random() * SLOW.more : 0;
    let at = now() + wait;
    if (keeps) after[way] = at = Math.max(at, after[way] + 1);
    later(() => mine === fall && go(), at - now());
  };

  return {
    get how() {
      return how;
    },
    set(next: Rough): void {
      if (next === how) return;
      const was = how;
      how = next;
      if (next === 'none') {
        fall++;
        after.in = after.out = 0;
        if (real) ears?.fell();
      } else if (was === 'none' && real) ears?.open();
    },
    over(open: (ears: LineEars) => Line): (ears: LineEars) => Line {
      return (given) => {
        ears = given;
        const line = open({
          ...given,
          open: () => {
            real = true;
            if (how !== 'none') given.open();
          },
          fell: () => {
            real = false;
            if (how !== 'none') given.fell();
          },
          // How it was sent is not told to whoever hears it: what comes is kept in order.
          heard: (who, topic, bytes) => pass('in', true, () => given.heard(who, topic, bytes)),
        });
        return { ...line, send: (topic, bytes, more) => pass('out', !more?.fast, () => line.send(topic, bytes, more)) };
      };
    },
  };
}
