import * as Haptics from 'expo-haptics';
import { useMemo, useState } from 'react';
import { Platform, StyleSheet, View, type GestureResponderEvent } from 'react-native';
import Svg, { Line as Rule, Path } from 'react-native-svg';

import { useTable } from '@/components/play/table-theme';
import { Text } from '@/components/ui/text';
import { Spacing, Typography } from '@/constants/theme';
import { dayOf, lasting, many } from '@/data/creations/say';
import type { Usage } from '@/data/creations/studio-model';
import { withAlpha } from '@/data/theme-model';
import { getLocale, t } from '@/i18n';

const TALL = 96;
const GAP = 2;
const ROUND = 4;

/** A column that stands on the line, round only at its end. */
const column = (x: number, w: number, h: number) => {
  const r = Math.min(ROUND, w / 2, h);
  return `M${x} ${TALL} V${TALL - h + r} Q${x} ${TALL - h} ${x + r} ${TALL - h} H${x + w - r} Q${x + w} ${TALL - h} ${x + w} ${TALL - h + r} V${TALL} Z`;
};

/**
 * How many times the people who test something opened it, on each day of a
 * month. A finger along it says each day in words, and a screen reader goes
 * through them one by one.
 */
export function DaysChart({ days }: { days: Usage }) {
  const c = useTable();
  const lang = getLocale();
  const [w, setW] = useState(0);
  const [at, setAt] = useState<number | null>(null);
  const most = Math.max(1, ...days.map((d) => d.opened));
  const top = days.findIndex((d) => d.opened === most);
  const wide = Math.max(1, (w - GAP * (days.length - 1)) / days.length);
  const paths = useMemo(() => days.map((d, i) => (d.opened ? column(i * (wide + GAP), wide, Math.max(2, (d.opened / most) * (TALL - 4))) : null)), [days, wide, most]);
  const total = days.reduce((n, d) => n + d.opened, 0);

  const point = (x: number) => {
    const i = Math.min(days.length - 1, Math.max(0, Math.floor((x / Math.max(1, w)) * days.length)));
    if (i === at) return;
    setAt(i);
    void Haptics.selectionAsync().catch(() => {});
  };
  const say = (i: number) => t(days[i].opened === 1 ? 'developer.day_one' : 'developer.day', { day: dayOf(Date.parse(days[i].day), lang), count: many(days[i].opened, lang), time: lasting(days[i].seconds) });
  const step = (by: number) => setAt((was) => Math.min(days.length - 1, Math.max(0, (was ?? days.length - 1) + by)));
  return (
    <View style={styles.chart}>
      <Text style={[Typography.caption, { color: at === null ? c.soft : c.text }]} numberOfLines={1}>
        {at === null ? t(total === 1 ? 'developer.month_one' : 'developer.month', { count: many(total, lang) }) : say(at)}
      </Text>
      <View
        onLayout={(e) => setW(e.nativeEvent.layout.width)}
        style={styles.plot}
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel={t(total === 1 ? 'developer.month_one' : 'developer.month', { count: many(total, lang) })}
        accessibilityValue={{ text: say(at ?? days.length - 1) }}
        accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
        onAccessibilityAction={(e) => step(e.nativeEvent.actionName === 'increment' ? 1 : -1)}
        onStartShouldSetResponder={() => true}
        onResponderGrant={(e: GestureResponderEvent) => point(e.nativeEvent.locationX)}
        onResponderMove={(e: GestureResponderEvent) => point(e.nativeEvent.locationX)}
        onResponderRelease={() => setAt(null)}
        onResponderTerminate={() => setAt(null)}
        {...(Platform.OS === 'web' ? { onPointerMove: (e: { nativeEvent: { offsetX: number } }) => point(e.nativeEvent.offsetX), onPointerLeave: () => setAt(null) } : {})}
      >
        {w ? (
          <Svg width={w} height={TALL} pointerEvents="none">
            {paths.map((d, i) => (d ? <Path key={days[i].day} d={d} fill={at === null || at === i ? c.band : withAlpha(c.band, 0.36)} /> : null))}
            <Rule x1={0} x2={w} y1={TALL - 0.5} y2={TALL - 0.5} stroke={c.line} strokeWidth={1} />
          </Svg>
        ) : null}
      </View>
      <View style={styles.ends}>
        <Text style={[Typography.micro, { color: c.soft }]}>{dayOf(Date.parse(days[0].day), lang)}</Text>
        <Text style={[Typography.micro, { color: c.soft }]}>{t('developer.best_day', { count: many(days[Math.max(0, top)].opened, lang) })}</Text>
        <Text style={[Typography.micro, { color: c.soft }]}>{t('developer.today')}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  chart: { gap: Spacing.sm },
  plot: { height: TALL },
  ends: { flexDirection: 'row', justifyContent: 'space-between', gap: Spacing.sm },
});
