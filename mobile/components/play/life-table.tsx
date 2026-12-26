import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Animated, { FadeIn, FadeInDown } from 'react-native-reanimated';

import { PlaySheet, plural, TableButton } from '@/components/play/bits';
import { Drawing, useDrawingId } from '@/components/play/drawing';
import { shell, van, VAN_TALL } from '@/components/play/drawings/life';
import { LifeBoard, Wheel } from '@/components/play/life-board';
import { useTableStyles } from '@/components/play/table-theme';
import { Text } from '@/components/ui/text';
import { PlayColors, Radii, Spacing, Typography } from '@/constants/theme';
import type { LifeCar, LifeCard, LifeNote, LifeView, PlayMove, PlayPerson } from '@/data/api/play';
import { COLS, MOST_WIDE, noteKey, PANEL, passengers, ranking, ROWS, signed, squareSize, watchMs } from '@/data/play-life';
import { firstName } from '@/data/play-model';
import type { TableColors } from '@/data/play-theme';
import { useReduceMotion } from '@/hooks/use-reduce-motion';
import { t } from '@/i18n';

/** Whose van is whose, on the corner of a face this wide, and what they have where it fits. */
export function LifeMark({ car, width }: { car: LifeCar; width: number }) {
  const styles = useTableStyles(make);
  const id = useDrawingId();
  return (
    <View style={styles.mark} accessibilityLabel={t('play.life_zimbos', { count: car.money })}>
      <Drawing svg={van(car.side, passengers(car), id)} w={22} h={22 * VAN_TALL} />
      {width >= 56 + String(car.money).length * 8 ? <Text style={styles.markText}>{car.money}</Text> : null}
    </View>
  );
}

const noteText = (note: LifeNote) => {
  const { key, n, what } = noteKey(note);
  return t(key, { n, what: what ? t(what) : '' });
};

/** Kota: the road, the wheel, and what there is to decide. */
export function LifeTable({ view, me, people, turn, over, width, height, onMove }: {
  view: LifeView;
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
  const still = useReduceMotion();
  const [listing, setListing] = useState(false);
  const [sending, setSending] = useState(false);
  const [asked, setAsked] = useState<{ seq: number; words: string } | null>(null);
  // Names stay after people go: "left the game" is about someone who has.
  const [names, setNames] = useState<Record<string, string>>({});
  const missing = people.filter((p) => names[p.user_id] !== firstName(p));
  if (missing.length) setNames({ ...names, ...Object.fromEntries(missing.map((p) => [p.user_id, firstName(p)])) });
  const nameOf = (id?: string) => (id === me ? t('play.you') : (id && names[id]) || '');

  // What a turn did is told once the wheel has stopped and the van is there.
  const [watched, setWatched] = useState(view);
  const seq = view.event.seq;
  useEffect(() => {
    const id = setTimeout(() => setWatched(view), watchMs(view.event, still));
    return () => clearTimeout(id);
    // The rest of the view only changes along with the event.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [seq, still]);
  const moving = watched.event.seq !== seq && !over;
  const told = moving ? watched : view;

  const send = async (move: PlayMove) => {
    if (sending) return;
    setSending(true);
    await onMove(move).finally(() => setSending(false));
  };

  if (over) {
    return (
      <ScrollView contentContainerStyle={styles.lives}>
        <Lives cars={ranking(view.cars)} nameOf={nameOf} />
      </ScrollView>
    );
  }

  const size = squareSize(width, height, Spacing.md);
  const mine = turn === me && !moving;
  const whose = told.cars.find((c) => c.user_id === me) ?? told.cars.find((c) => c.user_id === turn);
  const { event } = view;
  const status = moving
    ? t(event.auto ? 'play.life_late' : event.by === me ? 'play.life_spun_you' : 'play.life_spun', { name: nameOf(event.by), count: event.roll })
    : mine
      ? view.ask
        ? t(`play.life_ask_${view.ask}`)
        : t('play.your_turn')
      : t(view.ask ? 'play.life_choosing' : 'play.turn_of', { name: nameOf(turn) });
  const happened =
    asked?.seq === seq
      ? asked.words
      : moving
        ? ''
        : event.kind === 'left'
          ? t('play.ev_left', { name: nameOf(event.by) })
          : event.notes?.length
            ? `${nameOf(event.by)}. ${event.notes.map(noteText).join('. ')}`
            : '';

  return (
    <View style={styles.fill}>
      <View style={{ width: size * COLS, height: size * ROWS }}>
        <LifeBoard
          road={view.road}
          cars={view.cars}
          seated={told.cars}
          event={event}
          size={size}
          still={still}
          turn={moving ? event.by : turn}
          nameOf={nameOf}
          onSquare={(words) => setAsked({ seq, words })}
        />
      </View>
      <View style={[styles.panel, { width: Math.min(width, MOST_WIDE) }]}>
        <View style={styles.head}>
          <Text style={[styles.status, mine && styles.mine]} numberOfLines={1} accessibilityLiveRegion="polite">
            {status}
          </Text>
          <TableButton small icon="people" label={t('play.life_people')} onPress={() => setListing(true)} />
        </View>
        {mine && view.options.length ? (
          <Animated.View key={seq} entering={FadeIn.duration(160)} style={styles.options}>
            {view.options.map((o) => (
              <Option key={o.id} ask={view.ask} option={o} disabled={sending} onPress={() => void send({ type: 'choose', option: o.id })} />
            ))}
          </Animated.View>
        ) : (
          <View style={styles.row}>
            <Pressable
              onPress={() => void send({ type: 'spin' })}
              disabled={!mine || !view.can_spin || sending}
              style={({ pressed }) => pressed && styles.pressed}
              accessibilityRole="button"
              accessibilityLabel={mine && view.can_spin ? t('play.life_spin') : t('play.life_wheel')}
              aria-disabled={!mine || !view.can_spin}
            >
              <Wheel roll={event.roll} seq={seq} size={WHEEL} still={still} />
            </Pressable>
            <View style={styles.life}>
              {whose ? <Life car={whose} /> : null}
              {mine && view.can_spin ? (
                <View style={styles.buttons}>
                  <TableButton small tone="main" label={t('play.life_spin')} disabled={sending} onPress={() => void send({ type: 'spin' })} />
                  {view.can_repay ? <TableButton small label={t('play.life_repay')} disabled={sending} onPress={() => void send({ type: 'repay' })} /> : null}
                </View>
              ) : null}
            </View>
          </View>
        )}
        <View style={styles.event}>
          {happened ? (
            <Animated.View key={`${seq} ${happened}`} entering={FadeInDown.duration(180)}>
              <Text style={styles.eventText} numberOfLines={2}>
                {happened}
              </Text>
            </Animated.View>
          ) : null}
        </View>
      </View>
      <PlaySheet visible={listing} onClose={() => setListing(false)} title={t('play.life_people')}>
        <Lives cars={told.cars} nameOf={nameOf} />
      </PlaySheet>
    </View>
  );
}

const home = (car: LifeCar) => t(car.house ? `play.life_house_${car.house}` : 'play.life_no_house');
const work = (car: LifeCar) =>
  car.career ? t('play.life_salary', { what: t(`play.life_job_${car.career}`), n: car.salary }) : t('play.life_no_career');
const family = (car: LifeCar) =>
  [car.married ? t('play.life_married') : '', car.kids ? plural('play.life_kids', car.kids) : ''].filter(Boolean).join(', ');

/** One life in three lines: what they have, what they do, who and what is theirs. */
function Life({ car }: { car: LifeCar }) {
  const styles = useTableStyles(make);
  return (
    <View>
      <Money n={car.money} debt={car.debt} />
      <Text style={styles.soft} numberOfLines={1}>{work(car)}</Text>
      <Text style={styles.soft} numberOfLines={1}>{[home(car), family(car)].filter(Boolean).join('. ')}</Text>
    </View>
  );
}

function Money({ n, debt }: { n: number; debt: number }) {
  const styles = useTableStyles(make);
  const id = useDrawingId();
  return (
    <View style={styles.money} accessible accessibilityLabel={[t('play.life_zimbos', { count: n }), debt ? t('play.life_debt', { n: debt }) : ''].filter(Boolean).join('. ')}>
      <Drawing svg={shell(id)} w={18} h={18} />
      <Text style={styles.sum}>{n}</Text>
      {debt ? <Text style={styles.soft}>{t('play.life_debt', { n: debt })}</Text> : null}
    </View>
  );
}

/** Everybody's life. Once it is counted, where each one's money came from. */
function Lives({ cars, nameOf }: { cars: readonly LifeCar[]; nameOf: (id?: string) => string }) {
  const styles = useTableStyles(make);
  const id = useDrawingId();
  return (
    <View style={styles.list}>
      {cars.map((car) => {
        const counted = car.total !== undefined;
        const kin = passengers(car) * 40;
        const lines = counted
          ? [
              t('play.life_cash', { n: car.money }),
              car.sale ? t('play.life_sold', { n: signed(car.sale) }) : '',
              kin ? t('play.life_family', { n: signed(kin) }) : '',
              car.debt ? t('play.life_debt', { n: car.debt }) : '',
            ]
          : [work(car), home(car), family(car), car.retired ? t('play.life_arrived') : ''];
        return (
          <View key={car.user_id} style={styles.person}>
            <Drawing svg={van(car.side, passengers(car), id)} w={56} h={56 * VAN_TALL} />
            <View style={styles.fillRow}>
              <Text style={styles.name} numberOfLines={1}>{nameOf(car.user_id)}</Text>
              <Text style={styles.soft}>{lines.filter(Boolean).join('. ')}</Text>
            </View>
            <Money n={car.total ?? car.money} debt={counted ? 0 : car.debt} />
          </View>
        );
      })}
    </View>
  );
}

/** One way to go, with what it costs or brings. */
function Option({ ask, option, disabled, onPress }: { ask: LifeView['ask']; option: LifeCard; disabled: boolean; onPress: () => void }) {
  const styles = useTableStyles(make);
  const { id, n } = option;
  const job = ask === 'career';
  const bought = ask === 'house' && id !== 'rent';
  const title = t(job ? `play.life_job_${id}` : bought ? `play.life_house_${id}` : `play.life_opt_${id}`);
  const hint = t(job ? 'play.life_opt_job_hint' : bought ? 'play.life_opt_house_hint' : `play.life_opt_${id}_hint`, { n: job ? n : signed(n) });
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [styles.option, pressed && styles.pressed]}
      accessibilityRole="button"
      accessibilityLabel={`${title}. ${hint}`}
      aria-disabled={disabled}
    >
      <Text style={styles.optionTitle} numberOfLines={2}>{title}</Text>
      <Text style={styles.optionHint} numberOfLines={3}>{hint}</Text>
    </Pressable>
  );
}

const WHEEL = 100;
/** How tall the road and what is under it want to be at this width. */
export const lifeHeight = (width: number) => squareSize(width, Infinity, Spacing.md) * ROWS + PANEL;

const make = (c: TableColors) => StyleSheet.create({
  fill: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  fillRow: { flex: 1 },
  panel: { height: PANEL, paddingHorizontal: Spacing.lg, paddingTop: Spacing.xs },
  head: { minHeight: 36, flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  status: { ...Typography.callout, color: c.soft, flex: 1 },
  mine: { ...Typography.bodyStrong, color: c.text },
  row: { height: WHEEL, flexDirection: 'row', alignItems: 'center', gap: Spacing.lg },
  life: { flex: 1, gap: Spacing.sm },
  buttons: { flexDirection: 'row', gap: Spacing.sm },
  options: { height: WHEEL, flexDirection: 'row', gap: Spacing.sm, paddingVertical: Spacing.xs },
  option: { flex: 1, borderRadius: Radii.lg, borderWidth: 2, borderColor: c.focus, backgroundColor: c.pane, padding: Spacing.sm, justifyContent: 'center', gap: 2 },
  optionTitle: { ...Typography.label, color: c.text, textAlign: 'center' },
  optionHint: { ...Typography.micro, color: c.soft, textAlign: 'center' },
  pressed: { opacity: 0.8 },
  event: { height: 36, justifyContent: 'center' },
  eventText: { ...Typography.caption, color: c.text },
  soft: { ...Typography.caption, color: c.soft },
  money: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  sum: { ...Typography.h3, color: c.text, fontVariant: ['tabular-nums'] },
  lives: { paddingHorizontal: Spacing.lg, paddingVertical: Spacing.sm, width: '100%', maxWidth: MOST_WIDE, alignSelf: 'center' },
  list: { gap: Spacing.md },
  person: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  name: { ...Typography.bodyStrong, color: c.text },
  mark: { flexDirection: 'row', alignItems: 'center', gap: 4, height: 24, paddingHorizontal: 6, borderRadius: Radii.pill, backgroundColor: PlayColors.scrim },
  markText: { ...Typography.label, color: PlayColors.onScrim, fontVariant: ['tabular-nums'] },
});
