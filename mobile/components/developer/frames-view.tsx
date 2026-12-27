import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Line as Rule, Path } from 'react-native-svg';

import { Card, ListRow } from '@/components/gallery/list-row';
import { ThreadNote } from '@/components/gallery/thread-note';
import { useTable } from '@/components/play/table-theme';
import { Text } from '@/components/ui/text';
import { PlayColors, Spacing, Typography } from '@/constants/theme';
import { healthOf, HOLDS, SECONDS_MOST, sumOf, type Health, type Second } from '@/data/creations/frames';
import { waitOf, weight } from '@/data/creations/say';
import type { Tools } from '@/data/creations/tools';
import { getLocale, t } from '@/i18n';

const TALL = 92;
const GAP = 2;
/** A phone may draw more than this. What is over it says nothing more. */
const TOP = 60;
const LOOK: Record<Health, keyof typeof Ionicons.glyphMap> = { fine: 'checkmark-circle', low: 'warning', bad: 'alert-circle' };

/** How it runs on this phone: pictures a second over the last minute, and what else is asked of it. */
export function FramesView({ tools, size }: { tools: Tools; size: number }) {
  const c = useTable();
  const lang = getLocale();
  const { seconds, opened, health } = tools;
  const last = seconds[seconds.length - 1];
  const sum = sumOf(seconds);
  if (!last || !sum) return <ThreadNote how="waiting" title={t('developer.frames_waits')} body={t('developer.frames_waits_body')} />;
  const memory = last.memory;
  const colour = health === 'bad' ? c.error : health === 'low' ? PlayColors.gold : c.band;
  return (
    <View style={styles.view}>
      <View style={styles.top}>
        <View>
          <Text style={[styles.big, { color: c.text }]}>{Math.round(last.fps)}</Text>
          <Text style={[Typography.callout, { color: c.soft }]}>{t('developer.frames_a_second')}</Text>
        </View>
        <View style={styles.state}>
          <Ionicons name={LOOK[health]} size={18} color={colour} />
          <Text style={[Typography.label, styles.stateWords, { color: c.text }]}>{t(`developer.runs_${health}`)}</Text>
        </View>
      </View>
      <Minute seconds={seconds} />
      <Card>
        {opened === null ? null : <Held title={t('developer.opened_in')} value={waitOf(opened, lang)} health={healthOf(opened, HOLDS.opens)} says={t('developer.opened_late')} />}
        <Held title={t('developer.worst_wait')} value={waitOf(sum.worst, lang)} health={sum.worst > 250 ? 'low' : 'fine'} says={t('developer.worst_long')} />
        <Held title={t('developer.hiccups')} value={String(sum.long)} health="fine" says="" line={t('developer.hiccups_what')} />
        {memory ? <Held title={t('developer.memory')} value={weight(memory, lang)} health={healthOf(memory, HOLDS.memory)} says={t('developer.memory_much')} /> : null}
        <Held title={t('developer.size')} value={weight(size, lang)} health="fine" says="" />
      </Card>
    </View>
  );
}

function Held({ title, value, health, says, line }: { title: string; value: string; health: Health; says: string; line?: string }) {
  const c = useTable();
  return (
    <ListRow title={title} line={health === 'fine' ? line : says} strong={health !== 'fine'} value={value}>
      {health === 'fine' ? undefined : <Ionicons name={LOOK[health]} size={18} color={health === 'bad' ? c.error : PlayColors.gold} />}
    </ListRow>
  );
}

/** A column for each second, the last one at the right, over the line that it should stay above. */
function Minute({ seconds }: { seconds: readonly Second[] }) {
  const c = useTable();
  const [w, setW] = useState(0);
  const wide = Math.max(1, (w - GAP * (SECONDS_MOST - 1)) / SECONDS_MOST);
  const yOf = (fps: number) => TALL - (Math.min(TOP, fps) / TOP) * (TALL - 6);
  const from = SECONDS_MOST - seconds.length;
  const limit = yOf(HOLDS.fps.low);
  return (
    <View style={styles.minute} accessible accessibilityRole="image" accessibilityLabel={t('developer.frames_minute', { least: Math.round(Math.min(...seconds.map((s) => s.fps))), most: Math.round(Math.max(...seconds.map((s) => s.fps))) })}>
      <View style={{ height: TALL }} onLayout={(e) => setW(e.nativeEvent.layout.width)}>
        {w ? (
          <Svg width={w} height={TALL}>
            {seconds.map((s, i) => {
              const x = (from + i) * (wide + GAP);
              const y = yOf(Math.max(1, s.fps));
              const r = Math.min(wide / 2, 2.5);
              const how = healthOf(s.fps, HOLDS.fps);
              return <Path key={s.at} d={`M${x} ${TALL} V${y + r} Q${x} ${y} ${x + r} ${y} H${x + wide - r} Q${x + wide} ${y} ${x + wide} ${y + r} V${TALL} Z`} fill={how === 'bad' ? c.error : how === 'low' ? PlayColors.gold : c.band} />;
            })}
            <Rule x1={0} x2={w} y1={TALL - 0.5} y2={TALL - 0.5} stroke={c.line} strokeWidth={1} />
            <Rule x1={0} x2={w} y1={limit} y2={limit} stroke={c.soft} strokeWidth={1.5} strokeDasharray={[6, 4]} />
          </Svg>
        ) : null}
      </View>
      <View style={styles.ends}>
        <Text style={[Typography.micro, { color: c.soft }]}>{t('developer.minute_ago')}</Text>
        <Text style={[Typography.micro, { color: c.soft }]}>{t('developer.frames_limit', { count: HOLDS.fps.low })}</Text>
        <Text style={[Typography.micro, { color: c.soft }]}>{t('developer.now')}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  view: { gap: Spacing.xl },
  top: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-end', justifyContent: 'space-between', gap: Spacing.md },
  big: { fontSize: 56, lineHeight: 62, fontWeight: '700', letterSpacing: -1.5 },
  state: { flexDirection: 'row', alignItems: 'center', gap: 6, flexShrink: 1, paddingBottom: 3 },
  stateWords: { flexShrink: 1 },
  minute: { gap: Spacing.xs },
  ends: { flexDirection: 'row', justifyContent: 'space-between', gap: Spacing.sm },
});
