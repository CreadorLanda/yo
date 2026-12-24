import { LaneUnavailable } from './lane-unavailable';
import type { BowlingLaneProps } from './lane-props';

/** The browser has no CanvasKit loaded, so the lane cannot be drawn there. */
export function BowlingLane(_: BowlingLaneProps) {
  return <LaneUnavailable />;
}
