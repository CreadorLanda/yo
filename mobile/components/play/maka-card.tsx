import { memo } from 'react';
import { Platform, View } from 'react-native';
import Svg, { Circle, Defs, G, LinearGradient, Path, Rect, Stop, Text as SvgText } from 'react-native-svg';

import { useTable } from '@/components/play/table-theme';
import { Fonts, PlayColors } from '@/constants/theme';
import type { MakaCard as Card, MakaColor } from '@/data/api/play';

/**
 * One card, drawn rather than shipped as a picture: it is sharp at any size
 * and weighs nothing.
 *
 * Every colour has a shape of its own (red circle, yellow triangle, green
 * diamond, blue square), in the corners and large behind the value. About one
 * man in twelve cannot tell the red card from the green one; the shapes mean
 * nobody has to.
 */

const W = 100;
const H = 150;
// A browser draws SVG text in the page's own serif unless told otherwise.
const FACE = Platform.OS === 'web' ? Fonts?.sans : undefined;
const COLORS: readonly MakaColor[] = ['r', 'y', 'g', 'b'];

/** The shape of a colour, centred on x, y and about 2r across. */
export function ColorShape({ color, x, y, r, fill }: { color: MakaColor; x: number; y: number; r: number; fill: string }) {
  switch (color) {
    case 'r':
      return <Circle cx={x} cy={y} r={r} fill={fill} />;
    case 'y': {
      const h = r * 1.12;
      return (
        <Path
          d={`M${x} ${y - h} L${x + h} ${y + h * 0.78} L${x - h} ${y + h * 0.78} Z`}
          fill={fill}
          stroke={fill}
          strokeWidth={r * 0.28}
          strokeLinejoin="round"
        />
      );
    }
    case 'g':
      return (
        <Path
          d={`M${x} ${y - r * 1.12} L${x + r * 1.12} ${y} L${x} ${y + r * 1.12} L${x - r * 1.12} ${y} Z`}
          fill={fill}
          stroke={fill}
          strokeWidth={r * 0.2}
          strokeLinejoin="round"
        />
      );
    case 'b':
      return <Rect x={x - r * 0.9} y={y - r * 0.9} width={r * 1.8} height={r * 1.8} rx={r * 0.3} fill={fill} />;
  }
}

/** A colour and its shape, on their own: the picker, the colour in play. */
export function ColorChip({ color, size }: { color: MakaColor; size: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 40 40">
      <ColorShape color={color} x={20} y={color === 'y' ? 21 : 20} r={14} fill={PlayColors.maka[color]} />
    </Svg>
  );
}

const inkOn = (color?: MakaColor) => (color === 'y' ? PlayColors.ink : PlayColors.paper);

function Value({ value, ink, x, y, size }: { value: string; ink: string; x: number; y: number; size: number }) {
  if (value === 'skip') {
    const r = size * 0.38;
    const d = r * 0.68;
    return (
      <G stroke={ink} strokeWidth={size * 0.14} fill="none" strokeLinecap="round">
        <Circle cx={x} cy={y} r={r} />
        <Path d={`M${x - d} ${y + d} L${x + d} ${y - d}`} />
      </G>
    );
  }
  if (value === 'reverse') {
    const s = size / 60;
    return (
      <G transform={`translate(${x} ${y}) scale(${s})`} stroke={ink} strokeWidth={8} fill="none" strokeLinecap="round" strokeLinejoin="round">
        <Path d="M-22 -9 H16 M5 -21 L18 -9 L5 3" />
        <Path d="M22 11 H-16 M-5 -1 L-18 11 L-5 23" />
      </G>
    );
  }
  return (
    <SvgText
      x={x}
      y={y + size * 0.35}
      fill={ink}
      fontSize={size}
      fontWeight="800"
      fontFamily={FACE}
      textAnchor="middle"
      letterSpacing={value.length > 1 ? -size * 0.04 : 0}
    >
      {value}
    </SvgText>
  );
}

/** Four quarters, one per colour, each with its shape. */
function WildFace({ value }: { value: string }) {
  const four = value === '+4';
  const cy = four ? 58 : 75;
  const spots: [MakaColor, number, number][] = [
    ['r', 33, cy - 17],
    ['y', 67, cy - 17],
    ['b', 33, cy + 17],
    ['g', 67, cy + 17],
  ];
  return (
    <G>
      {spots.map(([c, x, y]) => (
        <ColorShape key={c} color={c} x={x} y={c === 'y' ? y + 1 : y} r={12.5} fill={PlayColors.maka[c]} />
      ))}
      {four ? <Value value="+4" ink={PlayColors.paper} x={50} y={114} size={38} /> : null}
    </G>
  );
}

function Face({ card }: { card: Card }) {
  const { color, value } = card;
  const wild = value === 'wild' || value === '+4';
  const ink = inkOn(wild ? undefined : color);
  const back = wild ? PlayColors.ink : PlayColors.maka[color ?? 'r'];
  const word = value === 'skip' || value === 'reverse';
  return (
    <>
      <Rect x={1.5} y={1.5} width={W - 3} height={H - 3} rx={13} fill={back} stroke={PlayColors.paper} strokeWidth={3} />
      {wild ? (
        <WildFace value={value} />
      ) : (
        <>
          <ColorShape color={color!} x={50} y={color === 'y' ? 80 : 75} r={36} fill={ink === PlayColors.paper ? 'rgba(255,255,255,0.17)' : 'rgba(27,23,48,0.12)'} />
          <Value value={value} ink={ink} x={50} y={75} size={word ? 62 : value.length > 1 ? 54 : 70} />
          {/* The corner is all that shows of a card held in a hand: its value
              first, its shape under it. */}
          <Value value={value} ink={ink} x={value.length > 1 && !word ? 19 : 17} y={20} size={word ? 19 : 22} />
          <ColorShape color={color!} x={17} y={color === 'y' ? 40 : 39} r={5.5} fill={ink} />
          <G transform={`rotate(180 ${W / 2} ${H / 2})`}>
            <Value value={value} ink={ink} x={value.length > 1 && !word ? 19 : 17} y={20} size={word ? 19 : 22} />
            <ColorShape color={color!} x={17} y={color === 'y' ? 40 : 39} r={5.5} fill={ink} />
          </G>
        </>
      )}
    </>
  );
}

/**
 * The Z of the logo on the theme's two inks, for a card nobody may see. The id
 * carries the colours: on the web every card shares one page.
 */
function Back() {
  const c = useTable();
  const id = `back${c.backFrom}${c.backTo}`.replace(/[^a-z0-9]/gi, '');
  return (
    <>
      <Defs>
        <LinearGradient id={id} x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0.1" stopColor={c.backFrom} />
          <Stop offset="0.95" stopColor={c.backTo} />
        </LinearGradient>
      </Defs>
      <Rect x={1.5} y={1.5} width={W - 3} height={H - 3} rx={13} fill={c.backInk} />
      <Rect x={1.5} y={1.5} width={W - 3} height={H - 3} rx={13} fill={`url(#${id})`} stroke={PlayColors.paper} strokeWidth={3} />
      <Rect x={11} y={11} width={W - 22} height={H - 22} rx={7} fill="none" stroke="rgba(255,255,255,0.28)" strokeWidth={1.5} />
      <Path d="M33 56 H67 L35 94 H67" fill="none" stroke={PlayColors.paper} strokeWidth={9} strokeLinecap="round" strokeLinejoin="round" />
    </>
  );
}

export const MakaCardView = memo(function MakaCardView({
  card,
  width,
  dim,
}: {
  /** Absent for a card face down. */
  card?: Card;
  width: number;
  dim?: boolean;
}) {
  const height = width * (H / W);
  const { ground } = useTable();
  return (
    <View style={{ width, height }}>
      <Svg width={width} height={height} viewBox={`0 0 ${W} ${H}`}>
        {card ? <Face card={card} /> : <Back />}
        {/* Darkened, not faded: a see-through card shows the one under it. */}
        {dim ? <Rect x={0} y={0} width={W} height={H} rx={14} fill={ground} opacity={0.5} /> : null}
      </Svg>
    </View>
  );
});

export const MAKA_COLORS = COLORS;
export const cardHeight = (width: number) => width * (H / W);
