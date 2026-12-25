/**
 * Where the mark of the open tab is at each point of the pager, for
 * `position.interpolate`. Halfway between two tabs it is `reach` times as wide,
 * so it is seen being pulled from one to the other. Null when it has nowhere to go.
 */
export function tabTrack(count: number, itemW: number, reach: number) {
  if (count < 2 || itemW <= 0) return null;
  const inputRange: number[] = [];
  const shift: number[] = [];
  const stretch: number[] = [];
  for (let at = 0; at <= count - 1; at += 0.5) {
    inputRange.push(at);
    shift.push(at * itemW);
    stretch.push(at % 1 ? reach : 1);
  }
  return { inputRange, shift, stretch };
}
