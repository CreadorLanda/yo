import Ionicons from '@expo/vector-icons/Ionicons';
import { memo, useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { Easing, interpolate, useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import Svg, { Circle, Path, Text as SvgText } from 'react-native-svg';

import { Drawing, useDrawingId } from '@/components/play/drawing';
import { van, VAN_TALL } from '@/components/play/drawings/life';
import { useTable } from '@/components/play/table-theme';
import type { LifeCar, LifeEvent, LifeSquare } from '@/data/api/play';
import { COLS, looksLeft, parked, passengers, ROWS, STEP_MS, WHEEL_MS, wheelTo } from '@/data/play-life';
import { t } from '@/i18n';

/** What each square says at a glance. The stops are the ones nobody drives past. */
const ICONS: Record<string, keyof typeof Ionicons.glyphMap> = {
  start: 'flag', event: 'sparkles', gift: 'gift', pay: 'cash', raise: 'trending-up', degree: 'school', marry: 'heart',
  baby: 'happy', twins: 'people', fork: 'git-branch', house: 'home', tax: 'receipt', end: 'sunny',
};
const STOPS = ['start', 'degree', 'marry', 'fork', 'house', 'end'];

/**
 * The road of Kota: squares joined by a line, in the colours of the theme, and
 * a van for each person. The server sends the road, so another one is drawn
 * without a new version of the app.
 */
export function LifeBoard({ road, cars, seated, event, size, still, turn, nameOf, onSquare }: {
  road: readonly LifeSquare[];
  /** Where everybody is now. */
  cars: readonly LifeCar[];
  /** Who is in each van as far as has been watched. */
  seated: readonly LifeCar[];
  event: LifeEvent;
  /** One square. */
  size: number;
  still: boolean;
  turn?: string;
  nameOf: (id?: string) => string;
  /** Someone wants to know what this square is. */
  onSquare: (words: string) => void;
}) {
  const c = useTable();
  const middle = (n: number) => (n + 0.5) * size;
  const line = road.flatMap((q) => (q.to ?? []).flatMap((to) => (road[to] ? [`M${middle(q.x)} ${middle(q.y)}L${middle(road[to].x)} ${middle(road[to].y)}`] : []))).join('');
  return (
    <View style={{ width: size * COLS, height: size * ROWS }}>
      <Svg width={size * COLS} height={size * ROWS} style={styles.at} pointerEvents="none">
        <Path d={line} stroke={c.line} strokeWidth={Math.max(3, size * 0.1)} strokeLinecap="round" fill="none" />
      </Svg>
      <Squares road={road} size={size} cars={cars} nameOf={nameOf} onSquare={onSquare} />
      {cars.map((car) => (
        <Van
          key={car.user_id}
          car={car}
          people={passengers(seated.find((s) => s.user_id === car.user_id) ?? car)}
          road={road}
          at={parked(cars, car.user_id)}
          path={event.by === car.user_id && event.roll ? event.path : undefined}
          seq={event.seq}
          size={size}
          still={still}
          up={turn === car.user_id}
        />
      ))}
    </View>
  );
}

const Squares = memo(function Squares({ road, size, cars, nameOf, onSquare }: {
  road: readonly LifeSquare[];
  size: number;
  cars: readonly LifeCar[];
  nameOf: (id?: string) => string;
  onSquare: (words: string) => void;
}) {
  const c = useTable();
  const side = Math.round(size * 0.86);
  return road.map((q, i) => {
    const stop = STOPS.includes(q.kind);
    const name = t(`play.life_sq_${q.kind}`);
    const here = cars.filter((car) => car.at === i).map((car) => t('play.life_at', { name: nameOf(car.user_id) }));
    return (
      <Pressable
        key={i}
        onPress={() => onSquare(name)}
        style={[
          styles.at,
          styles.square,
          {
            left: q.x * size + (size - side) / 2, top: q.y * size + (size - side) / 2, width: side, height: side,
            borderRadius: stop ? side / 2 : side * 0.26, backgroundColor: c.boardBase,
          },
        ]}
        accessibilityRole="button"
        accessibilityLabel={[name, ...here].join('. ')}
      >
        <View style={[StyleSheet.absoluteFill, { backgroundColor: stop ? c.main : q.kind === 'pay' ? c.squareDark : c.squareLight }]} />
        <Ionicons name={ICONS[q.kind] ?? 'ellipse'} size={side * 0.5} color={stop ? c.mainInk : q.kind === 'pay' ? c.coordOnDark : c.coordOnLight} />
      </Pressable>
    );
  });
});

type Track = { key: string; xs: number[]; ys: number[]; base: number; drives: boolean };

/** One van. It drives over the squares of its turn once the wheel has stopped, and makes room when another parks beside it. */
function Van({ car, people, road, at, path, seq, size, still, up }: {
  car: LifeCar;
  people: number;
  road: readonly LifeSquare[];
  at: { dx: number; dy: number };
  path?: number[];
  seq: number;
  size: number;
  still: boolean;
  up: boolean;
}) {
  const c = useTable();
  const id = useDrawingId();
  const spot = road[car.at] ?? road[0];
  const [x, y] = [spot.x + at.dx, spot.y + at.dy];
  // The key changes with the turn only for whoever drove in it.
  const key = `${x} ${y} ${path ? seq : ''}`;
  const [track, setTrack] = useState<Track>({ key, xs: [x, x], ys: [y, y], base: 0, drives: false });
  if (track.key !== key) {
    const from = [track.xs[track.xs.length - 1], track.ys[track.ys.length - 1]];
    const over = path && !track.key.endsWith(` ${seq}`) ? path.slice(1, -1).flatMap((i) => road[i] ?? []) : [];
    setTrack({ key, xs: [from[0], ...over.map((q) => q.x), x], ys: [from[1], ...over.map((q) => q.y), y], base: track.base + track.xs.length - 1, drives: !!path });
  }
  const { xs, ys, base, drives } = track;
  const last = base + xs.length - 1;
  const p = useSharedValue(1);
  useEffect(() => {
    if (still || last === base) p.set(last);
    else if (drives) p.set(withDelay(WHEEL_MS, withTiming(last, { duration: (last - base) * STEP_MS, easing: Easing.linear })));
    else p.set(withTiming(last, { duration: 200 }));
  }, [p, base, last, drives, still]);

  const steps = xs.map((_, i) => base + i);
  const end = looksLeft(road, car.at) ? -1 : 1;
  const turns = xs.map((v, i) => (i === xs.length - 1 || xs[i + 1] === v ? end : xs[i + 1] < v ? -1 : 1));
  const w = size * 0.98;
  const h = w * VAN_TALL;
  const style = useAnimatedStyle(() => ({
    transform: [
      { translateX: (interpolate(p.value, steps, xs, 'clamp') + 0.5) * size - w / 2 },
      { translateY: (interpolate(p.value, steps, ys, 'clamp') + 0.5) * size - h / 2 },
      { scaleX: turns[Math.max(0, Math.min(turns.length - 1, Math.floor(p.value - base)))] },
    ],
  }));
  return (
    <Animated.View pointerEvents="none" style={[styles.at, { width: w, height: h, zIndex: up ? 2 : 1 }, style]}>
      {up ? <View style={[styles.up, { borderColor: c.band, backgroundColor: c.page, borderRadius: h * 0.3 }]} /> : null}
      <Drawing svg={van(car.side, people, id)} w={w} h={h} />
    </Animated.View>
  );
}

const NUMBERS = 10;
const slice = (i: number, r: number) => {
  const at = (k: number) => {
    const a = ((k - 0.5) * 2 * Math.PI) / NUMBERS;
    return `${50 + Math.sin(a) * r} ${50 - Math.cos(a) * r}`;
  };
  return `M50 50L${at(i)}A${r} ${r} 0 0 1 ${at(i + 1)}Z`;
};

/** The wheel. The number was drawn on the server; this only shows it coming up. */
export function Wheel({ roll, seq, size, still }: { roll?: number; seq: number; size: number; still: boolean }) {
  const c = useTable();
  const [angle, setAngle] = useState(() => ({ seq, to: roll ? wheelTo(0, roll) : 0 }));
  if (angle.seq !== seq) setAngle({ seq, to: roll ? wheelTo(angle.to, roll) : angle.to });
  const turned = useSharedValue(angle.to);
  useEffect(() => {
    turned.set(still ? angle.to : withTiming(angle.to, { duration: WHEEL_MS, easing: Easing.out(Easing.cubic) }));
  }, [turned, angle.to, still]);
  const style = useAnimatedStyle(() => ({ transform: [{ rotate: `${turned.value}deg` }] }));
  return (
    <View style={{ width: size, height: size }}>
      <Animated.View style={style}>
        <Svg width={size} height={size} viewBox="0 0 100 100">
          {Array.from({ length: NUMBERS }, (_, i) => (
            <Path key={i} d={slice(i, 47)} fill={i % 2 ? c.tile : c.main} />
          ))}
          {Array.from({ length: NUMBERS }, (_, i) => (
            <SvgText key={i} x={50} y={25} fontSize={13} fontWeight="800" textAnchor="middle" fill={i % 2 ? c.text : c.mainInk} transform={`rotate(${(i * 360) / NUMBERS} 50 50)`}>
              {i + 1}
            </SvgText>
          ))}
          <Circle cx={50} cy={50} r={47} fill="none" stroke={c.band} strokeWidth={3} />
          <Circle cx={50} cy={50} r={9} fill={c.page} stroke={c.band} strokeWidth={3} />
        </Svg>
      </Animated.View>
      <Svg width={size} height={size} viewBox="0 0 100 100" style={styles.at} pointerEvents="none">
        <Path d="M42 0 H58 L50 11 Z" fill={c.text} stroke={c.page} strokeWidth={2} strokeLinejoin="round" />
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  at: { position: 'absolute', left: 0, top: 0 },
  square: { alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  up: { position: 'absolute', left: -3, right: -3, top: -3, bottom: -3, borderWidth: 2 },
});
