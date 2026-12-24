import { memo } from 'react';
import Svg, { Circle, Ellipse, G, Path } from 'react-native-svg';

import { PlayColors } from '@/constants/theme';

/**
 * The pieces of the board games, drawn for this app.
 *
 * Solid shapes with one outline and few inner lines: on a phone a square is
 * 44 points wide, and the engraving of a printed set turns to noise there.
 * Each piece is told by its silhouette alone.
 */

type Kind = 'p' | 'n' | 'b' | 'r' | 'q' | 'k';

const BASE = 'M12.5 36.5 h20 a2 2 0 0 1 2 2 v1.4 a1.1 1.1 0 0 1 -1.1 1.1 h-21.8 a1.1 1.1 0 0 1 -1.1 -1.1 v-1.4 a2 2 0 0 1 2 -2 z';

/** Paths filled and outlined, then lines drawn over them. */
const SHAPES: Record<Kind, { fill: string[]; lines?: string[] }> = {
  p: {
    fill: [
      'M22.5 9.5 a5.8 5.8 0 0 1 3.7 10.3 h1.3 a1.4 1.4 0 0 1 0 2.8 h-1.4 c0.4 5.6 2.6 9.6 5.4 13.9 h-18 c2.8 -4.3 5 -8.3 5.4 -13.9 h-1.4 a1.4 1.4 0 0 1 0 -2.8 h1.3 a5.8 5.8 0 0 1 3.7 -10.3 z',
      BASE,
    ],
  },
  r: {
    fill: [
      'M12.5 8.5 h4.6 v3.4 h3.4 v-3.4 h4 v3.4 h3.4 v-3.4 h4.6 v7.6 l-3.4 3.4 l1.6 14.6 l1.8 2.4 h-20 l1.8 -2.4 l1.6 -14.6 l-3.4 -3.4 z',
      BASE,
    ],
    lines: ['M16.2 19.5 h12.6', 'M14.6 33.6 h15.8'],
  },
  n: {
    fill: [
      'M17.6 7 l3.6 4.1 c8 0.5 12.6 6.6 12.6 15.2 c0 4.4 -0.7 7.6 -1.3 10.2 h-18.2 c-0.3 -5.6 2.6 -8.4 5.6 -11 c1.7 -1.5 2.6 -2.9 2.6 -4.6 c-2 1.5 -4.2 1.9 -6.2 1.9 c-1.4 0 -1.9 1 -2.8 2.3 c-0.9 1.2 -2.4 1.2 -3.4 0.4 l-1.5 -1.2 c-0.9 -0.8 -1 -2 -0.3 -3 c2.2 -3.2 3.2 -4.8 4 -7.4 c0.6 -1.8 1.8 -3 3.6 -3.7 z',
      BASE,
    ],
    lines: ['M26.4 14.6 c3 2.2 4.4 6.2 4.2 11.4'],
  },
  b: {
    fill: [
      'M22.5 5.6 a2.6 2.6 0 0 1 1.9 4.4 c4 2.7 6.7 6.8 6.7 11 c0 3.2 -1.4 5.6 -3.5 7.1 h0.7 a1.4 1.4 0 0 1 0 2.8 h-1 c0.6 2.2 1.8 4 3.4 5.6 h-16.4 c1.6 -1.6 2.8 -3.4 3.4 -5.6 h-1 a1.4 1.4 0 0 1 0 -2.8 h0.7 c-2.1 -1.5 -3.5 -3.9 -3.5 -7.1 c0 -4.2 2.7 -8.3 6.7 -11 a2.6 2.6 0 0 1 1.9 -4.4 z',
      BASE,
    ],
    lines: ['M26.2 13.4 l-4.6 6.4'],
  },
  q: {
    fill: [
      'M9.2 13.2 l5.4 9.2 l1.9 -12.2 l6 11 l6 -11 l1.9 12.2 l5.4 -9.2 l-3.6 18 c-0.4 1.8 -0.4 3.4 0.3 5.3 h-20 c0.7 -1.9 0.7 -3.5 0.3 -5.3 z',
      BASE,
    ],
    lines: ['M13.4 30.2 c5.6 -1.5 12.6 -1.5 18.2 0'],
  },
  k: {
    fill: [
      'M20.9 4.4 h3.2 v2.9 h3 v3.1 h-3 v3.7 c1.2 0.5 2.1 1.4 2.7 2.6 c4.7 -2.4 9.4 0.4 9.4 5 c0 4.4 -3.6 6.8 -4.3 9.9 c-0.4 1.7 -0.3 3.2 0.6 4.9 h-20 c0.9 -1.7 1 -3.2 0.6 -4.9 c-0.7 -3.1 -4.3 -5.5 -4.3 -9.9 c0 -4.6 4.7 -7.4 9.4 -5 c0.6 -1.2 1.5 -2.1 2.7 -2.6 v-3.7 h-3 v-3.1 h3 z',
      BASE,
    ],
    lines: ['M22.5 17.6 v12', 'M13.4 31 c5.6 -1.5 12.6 -1.5 18.2 0'],
  },
};

export const ChessPiece = memo(function ChessPiece({ piece, size }: { piece: string; size: number }) {
  const kind = piece.toLowerCase() as Kind;
  const white = piece !== kind;
  const body = white ? PlayColors.pieceLight : PlayColors.pieceDark;
  const edge = white ? PlayColors.pieceLightEdge : PlayColors.pieceDarkEdge;
  const line = white ? PlayColors.pieceLightEdge : 'rgba(255,255,255,0.62)';
  const { fill, lines } = SHAPES[kind];
  return (
    <Svg width={size} height={size} viewBox="0 0 45 45">
      <G fill={body} stroke={edge} strokeWidth={1.7} strokeLinejoin="round">
        {fill.map((d) => (
          <Path key={d} d={d} />
        ))}
        {kind === 'q'
          ? ([
              [9, 11.4],
              [16.4, 8.4],
              [28.6, 8.4],
              [36, 11.4],
            ] as const).map(([x, y]) => <Circle key={x} cx={x} cy={y} r={2.5} />)
          : null}
      </G>
      {lines ? (
        <G fill="none" stroke={line} strokeWidth={1.6} strokeLinecap="round">
          {lines.map((d) => (
            <Path key={d} d={d} />
          ))}
        </G>
      ) : null}
      {kind === 'n' ? <Circle cx={20.4} cy={15.4} r={1.35} fill={line} /> : null}
      {/* A dark piece needs a light rim to stand off a dark square. */}
      {white ? null : (
        <G fill="none" stroke="rgba(255,255,255,0.34)" strokeWidth={0.7} strokeLinejoin="round">
          {fill.map((d) => (
            <Path key={d} d={d} />
          ))}
        </G>
      )}
    </Svg>
  );
});

const DISCS = {
  ivory: [PlayColors.discIvory, PlayColors.discIvoryDeep, 'rgba(27,23,48,0.2)'],
  red: [PlayColors.discRed, PlayColors.discRedDeep, 'rgba(255,255,255,0.42)'],
  yellow: [PlayColors.discYellow, PlayColors.discYellowDeep, 'rgba(255,255,255,0.5)'],
} as const;

/** A draughts man or a connect-four counter: a thick disc seen from above. */
export const Disc = memo(function Disc({
  tone,
  size,
  king,
}: {
  tone: keyof typeof DISCS;
  size: number;
  king?: boolean;
}) {
  const [face, deep, groove] = DISCS[tone];
  return (
    <Svg width={size} height={size} viewBox="0 0 40 40">
      <Ellipse cx={20} cy={22} rx={16.5} ry={16.5} fill="rgba(15,11,31,0.32)" />
      <Circle cx={20} cy={20.8} r={16.5} fill={deep} />
      <Circle cx={20} cy={19} r={16.5} fill={face} />
      <Circle cx={20} cy={19} r={12} fill="none" stroke={groove} strokeWidth={1.8} />
      {king ? (
        <Path
          d="M11.6 13.6 l4.6 3.9 l3.8 -6.6 l3.8 6.6 l4.6 -3.9 l-1.7 11 h-13.4 z"
          fill={tone === 'ivory' ? PlayColors.discRed : PlayColors.discYellow}
          stroke={PlayColors.ink}
          strokeWidth={1.3}
          strokeLinejoin="round"
        />
      ) : null}
    </Svg>
  );
});
