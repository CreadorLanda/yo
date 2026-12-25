/**
 * One clock for everybody in a room. The host's is the right one: the others
 * measure how far theirs is from it, and get there little by little, so that it
 * never goes back and never jumps. Pure.
 */

/** How much faster or slower than the phone's own it goes while it is being set right: more when it is far off. */
const BEND = { least: 0.05, most: 0.5, far: 4000 };
/** How far apart two phones drift, at the most, in each ms. */
const DRIFT = 0.0001;
/** What a time that took nobody knows how long to get here may be wrong by. Any time that was measured is better. */
const GUESS = 500;
const LOOKS = 8;

export type RoomClock = ReturnType<typeof roomClock>;

export function roomClock(now: () => number) {
  /** The time of the room is the phone's and this. */
  let off = 0;
  let at = now();
  /** What it should be, how wrong that may be, and when it was measured. */
  let aim = 0;
  let doubt = Infinity;
  let since = at;
  /** The last few times that were only heard. */
  let heard: number[] = [];

  /** Gets closer to where it should be, by as much as the time that went by allows. */
  const settle = () => {
    const t = Math.max(at, now());
    const most = (t - at) * Math.min(BEND.most, Math.max(BEND.least, Math.abs(aim - off) / BEND.far));
    off += Math.min(most, Math.max(-most, aim - off));
    at = t;
    return t;
  };
  const take = (next: number, wrong: number, t: number) => {
    aim = next;
    doubt = wrong;
    since = t;
  };

  return {
    /** The time of the room now, in ms. */
    read: () => settle() + off,
    /** How far it is from the phone's own. */
    gap: () => {
      settle();
      return off;
    },
    /** This is the time: on coming in, and never after that. */
    set(time: number, wrong = 0) {
      at = now();
      off = time - at;
      take(off, wrong, at);
    },
    /** The host read `theirs` while a question went there and back in `trip` ms. */
    measured(theirs: number, trip: number) {
      const t = settle();
      const next = theirs + trip / 2 - t;
      const wrong = trip / 2 + 1;
      const known = doubt + (t - since) * DRIFT;
      // A better look, or one that shows that the last one cannot be right.
      if (wrong <= known || Math.abs(next - aim) > wrong + known) take(next, wrong, t);
    },
    /**
     * The host said `theirs`, and nobody knows how long that took to get here:
     * whoever watches cannot ask. Of the last few, the one that took least is the closest.
     */
    glimpsed(theirs: number) {
      const t = settle();
      heard = [...heard, theirs - t].slice(-LOOKS);
      if (doubt >= GUESS || heard.length === LOOKS) take(Math.max(...heard), GUESS, t);
    },
    /** Another host, or none: what was known of the last one's clock says nothing of this one's. */
    anew() {
      doubt = Infinity;
      heard = [];
    },
    /** This phone is the host now, and its clock is the right one as it is. */
    keep() {
      const t = settle();
      take(off, 0, t);
    },
  };
}
