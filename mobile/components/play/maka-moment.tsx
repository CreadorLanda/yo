import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withTiming, type SharedValue } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';

import { ForceMark, MAKA_FORCES } from '@/components/play/maka-card';
import { Arrows } from '@/components/play/maka-pile';
import { useTable } from '@/components/play/table-theme';
import { Text } from '@/components/ui/text';
import { PlayColors, Typography } from '@/constants/theme';
import type { MakaColor, MakaView } from '@/data/api/play';
import { MAKA } from '@/data/play-model';
import { t } from '@/i18n';

/**
 * What a card does, seen on the whole table for a moment: a strong one hits, its
 * weight flies to whoever it is for, a new colour floods in, and the game turns
 * round. It takes no touch and holds nobody up, and the next one replaces it.
 * With reduced motion there is only the stamp (`Stamp`).
 */

type Spot = { x: number; y: number };

/** What there is to see. `power` is how hard it lands, from 0 to 1. */
export type Moment = { does: 'card' | 'gives' | 'skips' | 'turns' | 'colour' | 'maka' | 'caught'; power: number; floods: boolean };

export function momentOf({ event: e }: MakaView): Moment | null {
  if (e.kind === MAKA) return { does: 'maka', power: 0.6, floods: false };
  if (e.kind === 'catch') return { does: 'caught', power: 0.6, floods: false };
  if (e.kind !== 'play') return null;
  const value = e.card?.value;
  if (value === '+4') return { does: 'gives', power: 1, floods: true };
  if (value === '+2') return { does: 'gives', power: 0.7, floods: false };
  if (value === 'wild') return { does: 'colour', power: 0.5, floods: true };
  // With two people a card that turns the game passes over the other one, and it is that which matters.
  if (value === 'skip' || (value === 'reverse' && e.target)) return { does: 'skips', power: 0.6, floods: false };
  if (value === 'reverse') return { does: 'turns', power: 0.4, floods: false };
  return { does: 'card', power: 0, floods: false };
}

/** From the pile to whoever it is done to. */
export const THROWN = 300;
/** Whether there is something on its way to somebody, for what is seen on them to wait for it. */
export const thrown = (m: Moment | null) => m?.does === 'gives' || m?.does === 'skips';

export function MakaMoment({ moment, gives, color, from, to, after, dir, width, height, pile }: {
  moment: Moment;
  /** "+4", for what is thrown to say it. */
  gives?: string;
  /** The colour to follow now. */
  color: MakaColor;
  /** The middle of the pile. */
  from: Spot;
  /** Whoever it is done to, or who said it. */
  to?: Spot;
  /** Until the card lands. */
  after: number;
  dir: 1 | -1;
  width: number;
  height: number;
  /** How wide a card on the pile is. */
  pile: number;
}) {
  const c = useTable();
  const { does, power, floods } = moment;
  const { face, ink } = PlayColors.force[color];
  const all = Math.hypot(Math.max(from.x, width - from.x), Math.max(from.y, height - from.y));
  const goes = thrown(moment) && !!to;
  const hits = after + THROWN;
  const flecks = [face, c.gold, face, PlayColors.force[color].shape];
  return (
    <View testID={`maka-moment-${does}`} pointerEvents="none" aria-hidden style={[StyleSheet.absoluteFill, styles.over]}>
      {floods ? <Wave at={from} r={all} color={face} after={after} lasts={760} most={0.5} /> : null}
      {power > 0.5 && does !== 'maka' && does !== 'caught' ? <Wave at={from} r={pile * (1.4 + power)} color={face} after={after} lasts={520} most={0.55} /> : null}
      {power > 0 && does !== 'maka' && does !== 'caught' ? <Wave at={from} r={pile * (1.6 + power * 1.6)} color={face} after={after + 40} lasts={640} ring={5 + power * 6} most={0.95} /> : null}
      {does !== 'maka' && does !== 'caught' ? (
        <Shards at={from} count={power ? 10 + Math.round(power * 8) : 7} clear={pile * 0.55} reach={pile * (power ? 1.3 + power * 1.3 : 0.95)} size={power ? 7 + power * 3 : 5} colors={flecks} after={after} lasts={power ? 620 : 420} />
      ) : null}

      {floods ? <Swirl at={from} chosen={color} size={pile * 0.62} reach={pile * 1.25} after={after + (goes ? 120 : 60)} /> : null}

      {does === 'turns' ? <Round at={from} size={Math.min(width * 0.94, height * 0.98, 420)} color={face} dir={dir} after={after} /> : null}

      {goes && to ? (
        <>
          <Comet from={from} to={to} color={face} size={pile * (0.5 + power * 0.16)} after={after}>
            {does === 'skips' ? <Ionicons name="ban" size={pile * 0.42} color={ink} /> : <Text allowFontScaling={false} style={[styles.gives, { color: ink, fontSize: pile * 0.26, lineHeight: pile * 0.34 }]}>{gives}</Text>}
          </Comet>
          <Wave at={to} r={pile * (0.9 + power * 0.7)} color={face} after={hits} lasts={460} most={0.6} />
          <Wave at={to} r={pile * (1.2 + power)} color={face} after={hits + 30} lasts={560} ring={6} most={0.95} />
          <Shards at={to} count={12} clear={26} reach={pile * (1 + power * 0.6)} size={7} colors={flecks} after={hits} lasts={560} />
        </>
      ) : null}
      {does === 'caught' && to ? (
        <>
          <Wave at={to} r={pile * 1.5} color={c.gold} after={0} lasts={560} ring={7} most={0.95} />
          <Shards at={to} count={14} clear={26} reach={pile * 1.5} size={8} colors={[c.gold, face]} after={0} lasts={600} />
        </>
      ) : null}

      {does === 'maka' ? <Shout at={from} width={width} fill={c.gold} /> : null}
    </View>
  );
}

/** From 0 to 1, once, after a while. */
function useOnce(after: number, lasts: number, easing = Easing.linear as (n: number) => number): SharedValue<number> {
  const p = useSharedValue(0);
  useEffect(() => {
    p.set(withDelay(after, withTiming(1, { duration: lasts, easing })));
    // Once: the next one is another moment.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return p;
}

const out = Easing.out(Easing.cubic);

/** A disc, or only its edge, that opens and is gone. */
function Wave({ at, r, color, after, lasts, ring, most }: { at: Spot; r: number; color: string; after: number; lasts: number; ring?: number; most: number }) {
  const p = useOnce(after, lasts, out);
  const style = useAnimatedStyle(() => ({ opacity: p.value === 0 ? 0 : most * (1 - p.value), transform: [{ scale: 0.12 + 0.88 * p.value }] }));
  return (
    <Animated.View
      style={[styles.at, { left: at.x - r, top: at.y - r, width: r * 2, height: r * 2, borderRadius: r }, ring ? { borderWidth: ring, borderColor: color } : { backgroundColor: color }, style]}
    />
  );
}

/** Slivers thrown out all round. */
function Shards({ at, count, clear, reach, size, colors, after, lasts }: { at: Spot; count: number; /** Where they start, off the middle. */ clear: number; reach: number; size: number; colors: string[]; after: number; lasts: number }) {
  const p = useOnce(after, lasts, out);
  return Array.from({ length: count }, (_, i) => (
    // Uneven, and the same each time it is drawn.
    <Shard key={i} p={p} at={at} angle={((i + ((i * 7) % 5) * 0.12) / count) * 360} clear={clear} reach={reach * (0.66 + ((i * 11) % 7) * 0.07)} size={size * (0.7 + ((i * 5) % 4) * 0.16)} color={colors[i % colors.length]} />
  ));
}

function Shard({ p, at, angle, clear, reach, size, color }: { p: SharedValue<number>; at: Spot; angle: number; clear: number; reach: number; size: number; color: string }) {
  const long = size * 3.4;
  const style = useAnimatedStyle(() => ({
    opacity: p.value === 0 ? 0 : Math.min(1, (1 - p.value) * 2.4),
    transform: [{ rotate: `${angle}deg` }, { translateX: clear + (reach - clear) * p.value }, { scaleX: 1 - 0.75 * p.value }],
  }));
  return <Animated.View style={[styles.at, { left: at.x - long / 2, top: at.y - size / 2, width: long, height: size, borderRadius: size, backgroundColor: color }, style]} />;
}

const TAIL = 5;

/** The weight of a card on its way to somebody, in an arc and with a tail. */
function Comet({ from, to, color, size, after, children }: { from: Spot; to: Spot; color: string; size: number; after: number; children?: ReactNode }) {
  const p = useOnce(after, THROWN, Easing.in(Easing.quad));
  const bend = Math.min(90, Math.hypot(to.x - from.x, to.y - from.y) * 0.3) * (to.x < from.x ? -1 : 1);
  return Array.from({ length: TAIL }, (_, k) => TAIL - 1 - k).map((lag) => (
    <Bead key={lag} p={p} from={from} to={to} bend={bend} color={color} size={size} lag={lag}>
      {lag ? null : children}
    </Bead>
  ));
}

function Bead({ p, from, to, bend, color, size, lag, children }: { p: SharedValue<number>; from: Spot; to: Spot; bend: number; color: string; size: number; lag: number; children?: ReactNode }) {
  const style = useAnimatedStyle(() => {
    const at = Math.max(0, p.value - lag * 0.075);
    const side = Math.sin(Math.PI * at) * bend;
    return {
      opacity: p.value === 0 || p.value === 1 ? 0 : 1 - lag * 0.19,
      transform: [
        { translateX: (to.x - from.x) * at + side },
        { translateY: (to.y - from.y) * at },
        { rotate: `${at * 540}deg` },
        { scale: (0.7 + 0.5 * Math.sin(Math.PI * at)) * (1 - lag * 0.15) },
      ],
    };
  });
  return (
    <Animated.View style={[styles.at, styles.middle, { left: from.x - size / 2, top: from.y - size / 2, width: size, height: size, borderRadius: size, backgroundColor: color }, style]}>
      {children}
    </Animated.View>
  );
}

const SWIRLS = 640;

/** The four forces come out of the card, go round it, and are drawn into the one that was chosen. */
function Swirl({ at, chosen, size, reach, after }: { at: Spot; chosen: MakaColor; size: number; reach: number; after: number }) {
  const p = useOnce(after, SWIRLS);
  const q = useOnce(after + SWIRLS - 60, 520, out);
  const won = useAnimatedStyle(() => ({ opacity: q.value === 0 ? 0 : 1 - q.value ** 3, transform: [{ scale: 0.6 + 1.7 * q.value }] }));
  return (
    <>
      {MAKA_FORCES.map((force, i) => (
        <Petal key={force} p={p} at={at} turn={i * 90} size={size} reach={reach}>
          <ForceMark force={force} size={size} />
        </Petal>
      ))}
      <Animated.View style={[styles.at, { left: at.x - size / 2, top: at.y - size / 2 }, won]}>
        <ForceMark force={chosen} size={size} />
      </Animated.View>
    </>
  );
}

function Petal({ p, at, turn, size, reach, children }: { p: SharedValue<number>; at: Spot; turn: number; size: number; reach: number; children: ReactNode }) {
  const style = useAnimatedStyle(() => {
    const off = reach * Math.sin(Math.PI * Math.min(1, p.value * 1.02));
    const a = ((turn + 400 * p.value * p.value) * Math.PI) / 180;
    return {
      opacity: p.value === 0 || p.value === 1 ? 0 : 1,
      transform: [{ translateX: off * Math.cos(a) }, { translateY: off * Math.sin(a) }, { scale: 0.5 + 0.6 * Math.sin(Math.PI * p.value) }],
    };
  });
  return <Animated.View style={[styles.at, { left: at.x - size / 2, top: at.y - size / 2 }, style]}>{children}</Animated.View>;
}

/** The arrows of the pile, as large as the table, go round the way the game goes now. */
function Round({ at, size, color, dir, after }: { at: Spot; size: number; color: string; dir: 1 | -1; after: number }) {
  const p = useOnce(after, 900, Easing.inOut(Easing.cubic));
  const style = useAnimatedStyle(() => ({
    opacity: p.value === 0 ? 0 : Math.min(1, Math.sin(Math.PI * p.value) * 1.8),
    transform: [{ rotate: `${dir * 300 * p.value}deg` }, { scaleX: dir }, { scale: 0.55 + 0.45 * Math.min(1, p.value * 1.6) }],
  }));
  return (
    <Animated.View style={[styles.at, { left: at.x - size / 2, top: at.y - size / 2 }, style]}>
      <Arrows size={size} color={color} thick={14} />
    </Animated.View>
  );
}

const RAYS = 14;
const SHOUTS = 1250;

/** The word itself, over rays, for everybody at the table to see. */
function Shout({ at, width, fill }: { at: Spot; width: number; fill: string }) {
  const p = useOnce(0, SHOUTS);
  const r = Math.min(width * 0.62, 260);
  const word = t('play.call_maka');
  const size = Math.min(76, (width * 1.1) / Math.max(4, word.length));
  const band = useAnimatedStyle(() => {
    const comes = Math.min(1, p.value * 7);
    return { opacity: p.value === 0 ? 0 : 1 - Math.max(0, (p.value - 0.82) / 0.18), transform: [{ rotate: '-5deg' }, { scaleX: comes * (2 - comes) }] };
  });
  const rays = useAnimatedStyle(() => {
    const comes = Math.min(1, p.value * 6);
    return { opacity: p.value === 0 ? 0 : 0.42 * Math.min(1, (1 - p.value) * 4), transform: [{ rotate: `${p.value * 70}deg` }, { scale: 0.3 + 0.7 * comes * (2 - comes) }] };
  });
  return (
    <>
      <Animated.View style={[styles.at, { left: at.x - r, top: at.y - r }, rays]}>
        <Svg width={r * 2} height={r * 2}>
          {Array.from({ length: RAYS }, (_, i) => {
            const [a, b] = [((i - 0.26) / RAYS) * Math.PI * 2, ((i + 0.26) / RAYS) * Math.PI * 2];
            return <Path key={i} d={`M${r} ${r} L${r + r * Math.cos(a)} ${r + r * Math.sin(a)} L${r + r * Math.cos(b)} ${r + r * Math.sin(b)} Z`} fill={fill} />;
          })}
        </Svg>
      </Animated.View>
      <Wave at={at} r={r} color={fill} after={0} lasts={620} ring={9} most={0.95} />
      <Shards at={at} count={18} clear={r * 0.4} reach={r * 1.15} size={9} colors={[fill, ...Object.values(PlayColors.force).map((f) => f.face)]} after={60} lasts={760} />
      {/* Under the word, or it would be lost over the cards. */}
      <Animated.View style={[styles.at, { left: at.x - width / 2 - 20, top: at.y - size * 0.72, width: width + 40, height: size * 1.44, backgroundColor: fill }, band]} />
      <View style={[styles.at, styles.word, { left: at.x - width / 2, top: at.y - size * 0.7, width, height: size * 1.4 }]}>
        {[...word].map((letter, i) => (
          <Letter key={i} p={p} i={i} many={word.length} size={size}>{letter}</Letter>
        ))}
      </View>
    </>
  );
}

function Letter({ p, i, many, size, children }: { p: SharedValue<number>; i: number; many: number; size: number; children: string }) {
  const c = useTable();
  const style = useAnimatedStyle(() => {
    // One after the other, past its size and back.
    const at = Math.max(0, Math.min(1, (p.value * SHOUTS - i * 45) / 260));
    const back = 1 + 2.4 * (at - 1) ** 3 + 1.4 * (at - 1) ** 2;
    const goes = Math.max(0, (p.value - 0.82) / 0.18);
    return {
      opacity: at === 0 ? 0 : 1 - goes,
      transform: [{ translateY: ((many - 1) / 2 - i) * size * 0.045 - 26 * goes }, { rotate: `${(i - (many - 1) / 2) * 3 - 5}deg` }, { scale: back * (1 + 0.25 * goes) }],
    };
  });
  return (
    <Animated.View style={style}>
      <Text allowFontScaling={false} style={[styles.letter, { fontSize: size, lineHeight: size * 1.25, color: c.goldInk }]}>{children}</Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  over: { zIndex: 2500 },
  at: { position: 'absolute' },
  middle: { alignItems: 'center', justifyContent: 'center' },
  word: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
  letter: { ...Typography.title, fontWeight: '800' },
  gives: { ...Typography.title, fontWeight: '800' },
});
