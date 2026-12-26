import { memo, useMemo } from 'react';
import { qrOf } from '../src/qr.ts';

const MARGIN = 3;

/** A code for the camera of a phone. Always dark on white: many cameras read nothing else. */
export const Qr = memo(function Qr({ of, size, label }: { of: string; size: number; label: string }) {
  const { d, wide } = useMemo(() => {
    const grid = qrOf(of);
    // A row of dark ones is one piece, so that no hairline shows between them.
    const pieces = grid.flatMap((row, y) =>
      [
        ...row
          .map((v) => (v ? '1' : '0'))
          .join('')
          .matchAll(/1+/g),
      ].map((m) => `M${m.index} ${y}h${m[0].length}v1h-${m[0].length}z`),
    );
    return { d: pieces.join(''), wide: grid.length };
  }, [of]);
  return (
    <svg
      className="qr"
      role="img"
      aria-label={label}
      width={size}
      height={size}
      viewBox={`${-MARGIN} ${-MARGIN} ${wide + MARGIN * 2} ${wide + MARGIN * 2}`}
      shapeRendering="crispEdges"
    >
      <path d={d} fill="#12101c" />
    </svg>
  );
});
