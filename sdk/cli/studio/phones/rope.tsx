import { useEffect, useMemo, useRef, type CSSProperties } from 'react';
import { PlayColors } from '@/constants/theme';
import { isCalm } from '../look.ts';

/** Somebody at the table: under which phone their knot is, and how they are. */
export type Knot = { id: number; x: number; y: number; row: number; how: 'sits' | 'watches' | 'fell'; decides: boolean };

const GOLD = 2.4;
/** The slack of a thread between two phones that hear each other at once, and how much more the slowest ones give it. */
const SLACK = 2;
const LOOSEST = 13;
/** For this many ms from one to the other, the thread hangs as far as it goes. */
const SLOWEST = 700;
const slackOf = (ms: number) => SLACK + (LOOSEST - SLACK) * Math.min(1, ms / SLOWEST) ** 0.7;

type Piece = { key: string; d: string; from: number; to: number; loose?: boolean };

/**
 * The room, drawn: one gold thread that ties the phones that are playing
 * together. It is tight between two that hear each other at once and hangs where
 * a word takes its time; it breaks where somebody fell, and a light runs along it
 * when something is said. The largest knot is of whoever decides.
 */
export function Rope({
  knots,
  right,
  delay,
  heard,
}: {
  knots: readonly Knot[];
  right: number;
  delay: (a: number, b: number) => number;
  heard: (ear: (from: number) => void) => () => void;
}) {
  const box = useRef<SVGSVGElement>(null);
  // Along one row and back along the next, so that it never crosses a phone.
  const order = useMemo(() => {
    const rows = new Map<number, Knot[]>();
    for (const k of knots) rows.set(k.row, [...(rows.get(k.row) ?? []), k]);
    return [...rows.values()].flatMap((row, i) => (i % 2 ? [...row].reverse() : row));
  }, [knots]);

  const pieces = useMemo(() => {
    const out: Piece[] = [];
    const ends = order.filter((k) => k.how !== 'fell');
    for (let i = 1; i < order.length; i++) {
      const [a, b] = [order[i - 1], order[i]];
      const key = `${a.id}-${b.id}`;
      if (a.how === 'fell' || b.how === 'fell') {
        // Whoever is still there holds a loose end.
        for (const [k, to] of [
          [a, b],
          [b, a],
        ] as const) {
          if (k.how === 'fell') continue;
          const way = a.row === b.row ? Math.sign(to.x - k.x) : 1;
          // It hangs as low as the name under it leaves room for.
          const far = Math.min(58, Math.abs(to.x - k.x) * 0.34 || 34);
          out.push({
            key: `${key}-${k.id}`,
            d: `M${k.x} ${k.y}Q${k.x + way * far * 0.6} ${k.y - 1} ${k.x + way * far} ${k.y + 9}`,
            from: k.id,
            to: to.id,
            loose: true,
          });
        }
        continue;
      }
      const slack = slackOf(delay(a.id, b.id));
      if (a.row === b.row) out.push({ key, d: `M${a.x} ${a.y}Q${(a.x + b.x) / 2} ${a.y + slack * 2} ${b.x} ${b.y}`, from: a.id, to: b.id });
      else
        out.push({
          key,
          d: `M${a.x} ${a.y}C${right} ${a.y + slack} ${right} ${a.y} ${right} ${a.y + 26}L${right} ${b.y - 26}C${right} ${b.y} ${right} ${b.y + slack} ${b.x} ${b.y}`,
          from: a.id,
          to: b.id,
        });
    }
    return ends.length ? out : [];
  }, [order, right, delay]);

  // A light leaves the phone that spoke, both ways. Not more often than the eye can follow.
  useEffect(() => {
    if (isCalm()) return;
    let last = 0;
    return heard((from) => {
      const now = performance.now();
      if (now - last < 260 || document.hidden) return;
      last = now;
      for (const path of box.current?.querySelectorAll<SVGPathElement>(`[data-from="${from}"], [data-to="${from}"]`) ?? []) {
        const length = path.getTotalLength();
        const light = Math.min(26, length * 0.3);
        path.style.strokeDasharray = `${light} ${length * 2}`;
        const back = path.dataset.to === String(from);
        const way = [light, -length];
        path.animate({ strokeDashoffset: back ? way.reverse() : way, opacity: [0, 1, 1, 0] }, { duration: 420, easing: 'cubic-bezier(.35,0,.35,1)' });
      }
    });
  }, [heard]);

  if (!knots.length) return null;
  return (
    <svg ref={box} className="rope" aria-hidden fill="none" strokeLinecap="round" strokeLinejoin="round">
      {pieces.map((p) => (
        <g key={p.key} className={p.loose ? 'loose' : undefined}>
          <path style={{ d: `path("${p.d}")` } as CSSProperties} stroke="var(--gold-under)" strokeWidth={GOLD * 1.7} />
          <path style={{ d: `path("${p.d}")` } as CSSProperties} stroke={PlayColors.gold} strokeWidth={GOLD} />
          {p.loose ? null : (
            <path
              className="light"
              data-from={p.from}
              data-to={p.to}
              style={{ d: `path("${p.d}")` } as CSSProperties}
              stroke={PlayColors.cardPaper}
              strokeWidth={GOLD * 0.8}
              opacity={0}
            />
          )}
        </g>
      ))}
      {knots.map((k) => {
        const size = k.decides ? 11 : 8;
        return (
          <g key={k.id} className={`knot ${k.how}`} style={{ transform: `translate(${k.x}px, ${k.y}px)` }}>
            <rect
              x={-size / 2}
              y={-size / 2}
              width={size}
              height={size}
              rx={size * 0.16}
              transform="rotate(45)"
              fill={k.how === 'sits' ? PlayColors.gold : 'var(--ground)'}
              stroke={k.how === 'sits' ? PlayColors.goldInk : PlayColors.gold}
              strokeWidth={k.how === 'sits' ? 1 : 1.8}
            />
          </g>
        );
      })}
    </svg>
  );
}
