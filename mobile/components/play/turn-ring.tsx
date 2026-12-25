import Svg, { Path } from 'react-native-svg';
import { StyleSheet } from 'react-native';

import { useNow } from '@/components/play/bits';
import { useTable } from '@/components/play/table-theme';
import type { PlayMatch } from '@/data/api/play';
import { turnLeft } from '@/data/play-model';

/**
 * Whose turn it is and how long they have, in one mark: the edge of their
 * face, running out: the theme's colour on an edge of the screen's own, so that it is
 * seen in any theme and over any camera. Nobody has to look away from the person to a clock.
 */

const LINE = 3;
const EDGE = 7;

function edge(w: number, h: number, radius: number): { d: string; length: number } {
  const i = EDGE / 2;
  const r = Math.max(0, radius - i);
  const [x0, y0, x1, y1] = [i, i, w - i, h - i];
  const mid = w / 2;
  return {
    // From the top centre, clockwise, so what is left shrinks back to it.
    d:
      `M${mid} ${y0} H${x1 - r} A${r} ${r} 0 0 1 ${x1} ${y0 + r} V${y1 - r} A${r} ${r} 0 0 1 ${x1 - r} ${y1}` +
      ` H${x0 + r} A${r} ${r} 0 0 1 ${x0} ${y1 - r} V${y0 + r} A${r} ${r} 0 0 1 ${x0 + r} ${y0} H${mid}`,
    length: 2 * (x1 - x0 - 2 * r + (y1 - y0 - 2 * r)) + 2 * Math.PI * r,
  };
}

export function TurnRing({
  match,
  skew,
  w,
  h,
  radius,
}: {
  match: PlayMatch;
  skew: number;
  w: number;
  h: number;
  radius: number;
}) {
  const c = useTable();
  const { d, length } = edge(w, h, radius);
  const span = Date.parse(match.turn_deadline ?? '') - Date.parse(match.turn_started_at ?? '');
  // Often enough that the end moves by about a point, never faster.
  const now = useNow(Math.min(1000, Math.max(80, (span || 25000) / length)));
  const left = turnLeft(match, now, skew);
  if (!left) return null;
  // The last fifth of a short turn, the last half minute of a long clock.
  const low = left.ms < Math.min(30000, Math.max(5000, span * 0.2));
  return (
    <Svg width={w} height={h} style={StyleSheet.absoluteFill} pointerEvents="none">
      <Path d={d} fill="none" stroke={c.page} strokeWidth={EDGE} />
      <Path
        d={d}
        fill="none"
        stroke={low ? c.turnLow : c.band}
        strokeWidth={LINE}
        strokeLinecap="round"
        strokeDasharray={`${length * left.part} ${length}`}
      />
    </Svg>
  );
}

/** The same edge with nobody in it yet: a stretch of line going round. */
export function SearchRing({ w, h, radius }: { w: number; h: number; radius: number }) {
  const c = useTable();
  const { d, length } = edge(w, h, radius);
  const now = useNow(40);
  const at = ((now % 2600) / 2600) * length;
  return (
    <Svg width={w} height={h} style={StyleSheet.absoluteFill} pointerEvents="none">
      <Path d={d} fill="none" stroke={c.page} strokeWidth={EDGE} />
      <Path
        d={d}
        fill="none"
        stroke={c.band}
        strokeWidth={LINE}
        strokeLinecap="round"
        strokeDasharray={`${length * 0.2} ${length * 0.8}`}
        strokeDashoffset={-at}
      />
    </Svg>
  );
}
