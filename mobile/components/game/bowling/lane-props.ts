import type { BowlingCloth } from '@/constants/theme';
import type { Throw, ThrowResult } from '@/data/bowling/physics';

export interface BowlingLaneProps {
  cloth: BowlingCloth;
  /** Pins on the deck for the next ball. */
  standing: boolean[];
  /** Whether the person holding the phone may throw. */
  enabled: boolean;
  /** Somebody else's ball to show, once per key. */
  demo?: { key: string; input: Throw } | null;
  /** The ball has come to rest and the pins are counted. */
  onResult: (result: ThrowResult, input: Throw) => void;
}
