import Ionicons from '@expo/vector-icons/Ionicons';
import { StyleSheet, View } from 'react-native';

import { TableButton } from '@/components/play/bits';
import { useTable } from '@/components/play/table-theme';
import { Text } from '@/components/ui/text';
import { Radii, Spacing, Typography } from '@/constants/theme';
import { allowTests } from '@/data/creations/dev-mode';
import { offWords } from '@/data/creations/flow';
import { useStop, type Stop } from '@/data/creations/running';
import { dayOf } from '@/data/creations/say';
import { getLocale, t } from '@/i18n';

const ICONS = { off: 'power', ended: 'hourglass-outline', tests: 'flask-outline', age: 'lock-closed-outline' } as const satisfies Record<Stop['why'], keyof typeof Ionicons.glyphMap>;

/** Why something that is here does not run, in words. Nothing while it does. */
export function StopNote({ id, name }: { id: string; name: string }) {
  const c = useTable();
  const stop = useStop(id);
  if (!stop) return null;
  const words = stop.why === 'ended' ? t('creations.stop_ended', { name, day: dayOf(stop.at, getLocale()) }) : t(`creations.stop_${stop.why}`, { name });
  return (
    <View style={[styles.note, { backgroundColor: c.quiet }]} accessibilityLiveRegion="polite">
      <Ionicons name={ICONS[stop.why]} size={20} color={c.text} />
      <View style={styles.words}>
        <Text style={[Typography.callout, { color: c.text }]}>{words}</Text>
        {stop.why === 'off' && stop.reason ? <Text style={[Typography.callout, { color: c.soft }]}>{offWords(stop.reason)}</Text> : null}
        {stop.why === 'tests' ? <View style={styles.way}><TableButton small label={t('creations.tests_on')} onPress={() => allowTests(true)} /></View> : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  note: { flexDirection: 'row', gap: Spacing.md, borderRadius: Radii.lg, padding: Spacing.md, marginTop: Spacing.xs },
  words: { flex: 1, gap: Spacing.xs },
  way: { alignSelf: 'flex-start', marginTop: Spacing.xs },
});
