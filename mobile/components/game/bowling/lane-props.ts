import type { BowlingCloth } from '@/data/bowling/paint';
import type { Throw, ThrowResult } from '@/data/bowling/physics';

/** What a throw came to, for the lane to show it. */
export interface Verdict {
  /** The pins still up after it. */
  standing: boolean[];
  /** All of them fell: the lane lights up. */
  party: boolean;
  /** Worth seeing again. */
  replay: boolean;
}

export interface BowlingLaneProps {
  cloth: BowlingCloth;
  /** Pins on the deck for the next ball. */
  standing: boolean[];
  /** Where the oil of the lane ends (`laneOil`). */
  oil: number;
  /** Whether the person holding the phone may throw. */
  enabled: boolean;
  /** Somebody else's ball to show, once per key. */
  demo?: { key: string; input: Throw; /** It was thrown just now, and there is no wait before it. */ now?: boolean } | null;
  /** Where somebody else holds the ball now. Left out when it is not known. */
  held?: number;
  /** Where the person holds it, as it moves. */
  onAim?: (x: number) => void;
  /** It is known what falls, long before it is seen: time to write it down. */
  onThrown: (result: ThrowResult, input: Throw) => Verdict;
  /** The pins have been seen to fall: time to say it. */
  onShown: () => void;
  /** Ready for the next ball. */
  onDone: () => void;
  /** The pins were set again, also when that cut a ball short: nothing of the last one is still being shown. */
  onRack: () => void;
}
