import { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Animated, { Easing, FadeIn, FadeInDown, LinearTransition, withTiming } from 'react-native-reanimated';
import Svg, { G, Path } from 'react-native-svg';

import { TableButton } from '@/components/play/bits';
import { cardHeight, ForceMark, MAKA_FORCES, MakaCardView } from '@/components/play/maka-card';
import { useTable, useTableStyles } from '@/components/play/table-theme';
import { Text } from '@/components/ui/text';
import { PlayColors, Radii, Spacing, Typography } from '@/constants/theme';
import type { PlayMove, PlayPerson, MakaCard, MakaColor, MakaView } from '@/data/api/play';
import { firstName, handLayout, MAKA, sortHand } from '@/data/play-model';
import type { TableColors } from '@/data/play-theme';
import { t } from '@/i18n';

/**
 * The card table: what was played in the middle, the deck beside it, my hand
 * along the bottom. A ring in the colour to follow goes round the pile, and
 * its arrows are the direction of play.
 */
export function MakaTable({
  view,
  me,
  people,
  turn,
  over,
  width,
  height,
  onMove,
}: {
  view: MakaView;
  me: string;
  people: PlayPerson[];
  turn?: string;
  over: boolean;
  width: number;
  height: number;
  /** Resolves false when the server refused it. */
  onMove: (move: PlayMove) => Promise<boolean>;
}) {
  const styles = useTableStyles(make);
  const c = useTable();
  const [picking, setPicking] = useState<number | null>(null);
  /** Played and not yet confirmed: out of the hand at once. */
  const [sent, setSent] = useState<number | null>(null);
  const [middle, setMiddle] = useState(180);
  const mine = turn === me && !over;
  const hand = useMemo(() => sortHand(view.hand.filter((c) => c.id !== sent)), [view.hand, sent]);
  const playing = view.seats.some((s) => s.user_id === me);
  // After the end, what is left in the hand gives way to the result.
  const showHand = playing && (!over || height >= MIDDLE + handHeight(width));
  // Names stay after people go: "left the game" is about someone who has.
  const [names, setNames] = useState<Record<string, string>>({});
  const missing = people.filter((p) => names[p.user_id] !== firstName(p));
  if (missing.length) setNames({ ...names, ...Object.fromEntries(missing.map((p) => [p.user_id, firstName(p)])) });
  const nameOf = (id?: string) => (id && names[id]) || '';

  useEffect(() => {
    setPicking(null);
    setSent(null);
  }, [view.event.seq]);

  const play = async (card: MakaCard, color?: MakaColor) => {
    setPicking(null);
    setSent(card.id);
    if (!(await onMove({ type: 'play', card: card.id, ...(color ? { color } : {}) }))) setSent(null);
  };
  const tap = (card: MakaCard) => {
    if (!mine || !view.playable.includes(card.id)) return;
    if (card.color) void play(card);
    else setPicking(card.id);
  };

  // The ring round the pile, the deck and the colour share the width.
  const pile = Math.max(54, Math.min(116, (middle - 40) / 1.5 / 1.24, (width - SIDE * 2 - Spacing.md * 4) / 1.86));
  const picked = view.hand.find((c) => c.id === picking);
  const exposed = view.exposed && view.exposed !== me && playing ? view.exposed : '';

  return (
    <View style={styles.fill}>
      <View style={styles.middle} onLayout={(e) => setMiddle(e.nativeEvent.layout.height)}>
        {picked ? (
          <Animated.View entering={FadeIn.duration(140)} style={styles.picker}>
            <Text style={styles.pickTitle}>{t('play.pick_force')}</Text>
            <View style={styles.pickRow}>
              {MAKA_FORCES.map((color) => (
                <Pressable
                  key={color}
                  onPress={() => void play(picked, color)}
                  style={({ pressed }) => [styles.pick, pressed && { backgroundColor: c.quiet }]}
                  accessibilityRole="button"
                  accessibilityLabel={t(`play.force_${color}`)}
                >
                  <ForceMark force={color} size={Math.min(64, width * 0.17)} />
                  <Text style={styles.pickName}>{t(`play.force_${color}`)}</Text>
                </Pressable>
              ))}
            </View>
          </Animated.View>
        ) : (
          <>
            <View style={styles.row}>
              <Pressable
                onPress={() => void onMove({ type: 'draw' })}
                disabled={!mine || !view.can_draw}
                style={({ pressed }) => [styles.side, pressed && { opacity: 0.8 }]}
                accessibilityRole="button"
                accessibilityLabel={t('play.draw_card')}
                aria-disabled={!mine || !view.can_draw}
              >
                <View>
                  <View style={[styles.under, { transform: [{ translateX: -4 }, { translateY: 4 }] }]}>
                    <MakaCardView width={pile * 0.72} dim />
                  </View>
                  <MakaCardView width={pile * 0.72} />
                </View>
                <Text style={[styles.sideText, mine && view.can_draw && styles.sideOn]} numberOfLines={1}>
                  {mine && view.can_draw ? t('play.draw_card') : String(view.deck_size)}
                </Text>
              </Pressable>
              <Pile view={view} size={pile} mine={view.event.by === me} />
              <View style={styles.side}>
                <ForceMark force={view.color} size={pile * 0.72} />
                <Text style={styles.sideText}>{t(`play.force_${view.color}`)}</Text>
              </View>
            </View>
            <EventLine view={view} me={me} nameOf={nameOf} />
          </>
        )}
      </View>

      {over ? null : (
      <View style={styles.actions}>
        <Text style={[styles.status, mine && styles.statusMine]} numberOfLines={1} accessibilityLiveRegion="polite">
          {mine ? t('play.your_turn') : t('play.turn_of', { name: nameOf(turn) })}
        </Text>
        {exposed ? (
          <TableButton small tone="danger" label={t('play.catch', { name: nameOf(exposed) })} onPress={() => void onMove({ type: 'catch', player: exposed })} />
        ) : null}
        {view.can_pass && mine ? <TableButton small label={t('play.pass')} onPress={() => void onMove({ type: 'pass' })} /> : null}
        {view.can_call ? <TableButton small tone="call" label={t('play.call_maka')} onPress={() => void onMove({ type: MAKA })} /> : null}
      </View>
      )}

      {showHand ? <Hand hand={hand} playable={mine ? view.playable : null} width={width} drew={view.drew} onTap={tap} /> : null}
    </View>
  );
}

/** The last two cards played, the newer one landing on the other. */
function Pile({ view, size, mine }: { view: MakaView; size: number; mine: boolean }) {
  const styles = useTableStyles(make);
  const [stack, setStack] = useState<MakaCard[]>([view.top]);
  if (stack[stack.length - 1].id !== view.top.id) setStack([stack[stack.length - 1], view.top]);
  const ring = cardHeight(size) * 1.24;
  return (
    <View style={{ width: ring, height: ring, alignItems: 'center', justifyContent: 'center' }}>
      <Direction size={ring} color={PlayColors.force[view.color].face} dir={view.dir} />
      {stack.map((c, i) => (
        <Animated.View
          key={c.id}
          entering={i > 0 ? land(mine ? size * 1.4 : -size * 1.4) : undefined}
          style={styles.at}
        >
          {/* The tilt is the card's own, so it does not shift when covered. */}
          <View style={{ transform: [{ rotate: `${((c.id * 37) % 15) - 7}deg` }] }}>
            <MakaCardView card={c} width={size} />
          </View>
        </Animated.View>
      ))}
    </View>
  );
}

function land(from: number) {
  return () => {
    'worklet';
    const how = { duration: 220, easing: Easing.out(Easing.cubic) };
    return {
      initialValues: { opacity: 0.4, transform: [{ translateY: from }, { scale: 0.86 }] },
      animations: { opacity: withTiming(1, how), transform: [{ translateY: withTiming(0, how) }, { scale: withTiming(1, how) }] },
    };
  };
}

function Direction({ size, color, dir }: { size: number; color: string; dir: 1 | -1 }) {
  const c = size / 2;
  const r = c - 7;
  const at = (deg: number) => {
    const a = (deg * Math.PI) / 180;
    return [c + r * Math.cos(a), c + r * Math.sin(a)] as const;
  };
  const arc = (from: number, to: number) => {
    const [x0, y0] = at(from);
    const [x1, y1] = at(to);
    return `M${x0} ${y0} A${r} ${r} 0 0 1 ${x1} ${y1}`;
  };
  // Two arcs with a gap each, and an arrow in each gap.
  return (
    <Svg width={size} height={size} style={StyleSheet.absoluteFill}>
      <G stroke={color} strokeWidth={5} fill="none" strokeLinecap="round">
        <Path d={arc(14, 166)} />
        <Path d={arc(194, 346)} />
      </G>
      {[0, 180].map((deg) => {
        const [x, y] = at(deg);
        // Clockwise on screen is down on the right side and up on the left.
        const down = (deg === 0) === (dir === 1);
        return (
          <Path
            key={deg}
            d="M-7 -5 L0 6 L7 -5 Z"
            transform={`translate(${x} ${y}) rotate(${down ? 0 : 180})`}
            fill={color}
            stroke={color}
            strokeWidth={2}
            strokeLinejoin="round"
          />
        );
      })}
    </Svg>
  );
}

function EventLine({ view, me, nameOf }: { view: MakaView; me: string; nameOf: (id?: string) => string }) {
  const styles = useTableStyles(make);
  const e = view.event;
  const text = (() => {
    const target = e.target === me;
    const by = e.by === me;
    const count = e.count ?? 1;
    switch (e.kind) {
      case 'draw':
        if (e.auto && !by) return t('play.ev_late', { name: nameOf(e.by) });
        return by ? t('play.ev_draw_you', { count }) : t('play.ev_draw', { name: nameOf(e.by), count });
      case MAKA:
        return t('play.ev_maka', { name: by ? t('play.you') : nameOf(e.by) });
      case 'catch':
        return target ? t('play.ev_catch_you', { count }) : t('play.ev_catch', { name: nameOf(e.target), count });
      case 'left':
        return t('play.ev_left', { name: nameOf(e.by) });
      case 'play':
        if (e.card?.value === '+2' || e.card?.value === '+4')
          return target ? t('play.ev_plus_you', { count: e.count }) : t('play.ev_plus', { name: nameOf(e.target), count: e.count });
        if (e.card?.value === 'skip' || (e.card?.value === 'reverse' && e.target))
          return target ? t('play.ev_skip_you') : t('play.ev_skip', { name: nameOf(e.target) });
        if (e.card?.value === 'reverse') return t('play.ev_reverse');
        return '';
      default:
        return '';
    }
  })();
  return (
    <View style={styles.event}>
      {text ? (
        <Animated.View key={e.seq} entering={FadeInDown.duration(180)}>
          <Text style={styles.eventText} numberOfLines={1}>
            {text}
          </Text>
        </Animated.View>
      ) : null}
    </View>
  );
}

const LIFT = 14;
const handCard = (width: number) => Math.max(60, Math.min(86, width * 0.19));
/** How much of the bottom my cards take, for what floats above them. */
export const handHeight = (width: number) => cardHeight(handCard(width)) + LIFT + Spacing.sm;
const SIDE = 84;
/** The least the pile, and what is said under it, take. */
const MIDDLE = 132;

function Hand({
  hand,
  playable,
  width,
  drew,
  onTap,
}: {
  hand: MakaCard[];
  /** Null when it is someone else's turn: nothing is dimmed then. */
  playable: number[] | null;
  width: number;
  drew?: number;
  onTap: (card: MakaCard) => void;
}) {
  const styles = useTableStyles(make);
  const card = handCard(width);
  const room = width - Spacing.lg * 2;
  const { step, total, scrolls } = handLayout(hand.length, room, card);
  const high = cardHeight(card) + LIFT;
  const row = (
    <View style={{ width: total, height: high }}>
      {hand.map((c, i) => {
        const can = playable?.includes(c.id) ?? false;
        const value = /^\d$|^\+/.test(c.value) ? c.value : t(`play.value_${c.value}`);
        return (
          <Animated.View
            key={c.id}
            layout={LinearTransition.duration(180)}
            entering={FadeInDown.duration(200)}
            style={[styles.at, { left: i * step, top: can || c.id === drew ? 0 : LIFT, zIndex: i }]}
          >
            <Pressable
              onPress={() => onTap(c)}
              accessibilityRole="button"
              accessibilityLabel={t('play.card_a11y', { value, color: c.color ? t(`play.force_${c.color}`) : '' }).trim()}
              disabled={!can}
            >
              <MakaCardView card={c} width={card} dim={playable !== null && !can} />
            </Pressable>
          </Animated.View>
        );
      })}
    </View>
  );
  return (
    <View style={[styles.hand, { height: high + Spacing.sm }]}>
      {scrolls ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: Spacing.lg }}>
          {row}
        </ScrollView>
      ) : (
        row
      )}
    </View>
  );
}

const make = (c: TableColors) => StyleSheet.create({
  fill: { flex: 1 },
  middle: { flex: 1, minHeight: 120, alignItems: 'center', justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: Spacing.md },
  side: { width: SIDE, alignItems: 'center', gap: Spacing.sm },
  sideText: { ...Typography.micro, color: c.soft, textAlign: 'center' },
  sideOn: { color: c.text, fontWeight: '700' },
  under: { position: 'absolute' },
  at: { position: 'absolute' },
  event: { height: 24, marginTop: Spacing.sm, justifyContent: 'center' },
  eventText: { ...Typography.callout, color: c.text },
  picker: { alignItems: 'center', gap: Spacing.md },
  pickTitle: { ...Typography.h3, color: c.text },
  pickRow: { flexDirection: 'row', gap: Spacing.xs },
  pick: { alignItems: 'center', gap: Spacing.xs, padding: Spacing.sm, borderRadius: Radii.lg },
  pickName: { ...Typography.micro, color: c.text },
  actions: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, paddingHorizontal: Spacing.lg },
  status: { ...Typography.callout, color: c.soft, flex: 1 },
  statusMine: { ...Typography.bodyStrong, color: c.text },
  hand: { alignItems: 'center', justifyContent: 'flex-start' },
});
