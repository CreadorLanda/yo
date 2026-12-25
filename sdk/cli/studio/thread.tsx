import { useEffect, useMemo, useRef } from 'react';
import { PlayColors } from '@/constants/theme';
import { drawnLine, type Line } from '@/data/web-games/model';
import { isCalm } from './look.ts';

/** Of the width of a cover, as in the app (mobile/components/web-games/thread.tsx). */
const THICK = 0.0115;
const LEAST = 3.4;
/** The light that runs along it, of its length. */
const LIGHT = 0.16;

/**
 * The thread of the platform over the cover of a game: from where it begins to
 * the knot where it ends. While something is on its way a light runs along it.
 */
export function Thread({ line, w, h, runs = false, knot = true, draws = false }: { line: Line; w: number; h: number; runs?: boolean; knot?: boolean; draws?: boolean }) {
  const { d, length, end } = useMemo(() => drawnLine(line, w, h), [line, w, h]);
  const thick = Math.max(LEAST, w * THICK);
  const gold = useRef<SVGGElement>(null);
  const light = useRef<SVGPathElement>(null);
  const size = thick * 2.9;
  const gap = length + thick * 4;

  useEffect(() => {
    if (!draws || isCalm()) return;
    const all = [...(gold.current?.querySelectorAll('path') ?? [])].map((p) =>
      p.animate({ strokeDashoffset: [gap, 0] }, { duration: 1050, delay: 160, easing: 'cubic-bezier(.5,0,.15,1)', fill: 'backwards' }),
    );
    return () => all.forEach((a) => a.cancel());
  }, [draws, gap]);
  useEffect(() => {
    if (!runs || isCalm()) return;
    const run = light.current?.animate(
      [
        { strokeDashoffset: length * LIGHT, opacity: 0.95 },
        { strokeDashoffset: -(length + thick), opacity: 0.95, offset: 0.88 },
        { strokeDashoffset: -(length + thick), opacity: 0 },
      ],
      { duration: 1310, iterations: Infinity, easing: 'cubic-bezier(.45,0,.35,1)' },
    );
    return () => run?.cancel();
  }, [runs, length, thick]);

  return (
    <svg className="thread" width={w} height={h} aria-hidden fill="none" strokeLinecap="round" strokeLinejoin="round">
      <g ref={gold}>
        <path d={d} stroke={PlayColors.goldInk} strokeOpacity={0.35} strokeWidth={thick * 1.6} strokeDasharray={`${gap} ${gap}`} />
        <path d={d} stroke={PlayColors.gold} strokeWidth={thick} strokeDasharray={`${gap} ${gap}`} />
      </g>
      {runs ? <path ref={light} d={d} stroke={PlayColors.cardPaper} strokeWidth={thick * 0.62} strokeDasharray={`${length * LIGHT} ${length * 3}`} opacity={0} /> : null}
      {knot ? (
        <rect
          x={end.x - size / 2}
          y={end.y - size / 2}
          width={size}
          height={size}
          rx={size * 0.16}
          transform={`rotate(45 ${end.x} ${end.y})`}
          fill={PlayColors.gold}
          stroke={PlayColors.goldInk}
          strokeWidth={Math.max(1, thick * 0.3)}
        />
      ) : null}
    </svg>
  );
}

/** The thread of something that did not open, or stopped: it gives in the middle, and one half falls. */
export function BrokenThread({ line, w, h }: { line: Line; w: number; h: number }) {
  const [held, loose] = useMemo(() => {
    const middle = Math.max(2, Math.round(line.length * 0.54));
    return [line.slice(0, middle), line.slice(Math.min(line.length - 2, middle))];
  }, [line]);
  const [hx, hy] = held[0];
  const [lx, ly] = loose[loose.length - 1];
  const from = (x: number, y: number) => ({ transformOrigin: `${(x / 1000) * w}px ${(y / 1000) * h}px` });
  return (
    <>
      <div className="broken near" style={from(hx, hy)}>
        <Thread line={held} w={w} h={h} knot={false} />
      </div>
      <div className="broken far" style={from(lx, ly)}>
        <Thread line={loose} w={w} h={h} />
      </div>
    </>
  );
}

/** What the app draws over a cover that brings no line of its own: a string that was let go, and settles. */
export const PLAIN_LINE: Line = [
  [90, 640],
  [190, 706],
  [310, 742],
  [440, 738],
  [560, 694],
  [664, 626],
  [764, 566],
  [900, 548],
];
