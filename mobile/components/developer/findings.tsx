import Ionicons from '@expo/vector-icons/Ionicons';
import { StyleSheet, View } from 'react-native';

import { useTable } from '@/components/play/table-theme';
import { Code } from '@/components/ui/code';
import { Text } from '@/components/ui/text';
import { Radii, Spacing, Typography } from '@/constants/theme';
import { said } from '@/data/creations/model';
import type { Finding } from '@/data/creations/studio-model';
import { getLocale, t } from '@/i18n';

const LOOKS = { error: 'close-circle', warning: 'eye', hint: 'bulb-outline' } as const;
const ORDER = ['error', 'warning', 'hint'] as const;

/** What the checks found, what has to change first, each with where it is and how to put it right. */
export function Findings({ all }: { all: readonly Finding[] }) {
  const c = useTable();
  const lang = getLocale();
  return (
    <>
      {ORDER.map((level) => {
        const some = all.filter((f) => f.level === level);
        if (!some.length) return null;
        return (
          <View key={level} style={styles.block}>
            <View style={styles.head}>
              <Ionicons name={LOOKS[level]} size={18} color={level === 'error' ? c.error : c.soft} />
              <Text style={[Typography.bodyStrong, { color: c.text }]} accessibilityRole="header">{t(`developer.found_${level}`)}</Text>
            </View>
            {some.map((f, i) => (
              <View key={`${f.rule}-${f.path}-${i}`} style={[styles.one, { backgroundColor: c.tile }]}>
                <Text style={[Typography.body, { color: c.text }]}>{said(f.message, lang)}</Text>
                {f.path ? <Code style={[Typography.caption, { color: c.soft }]} selectable>{f.line ? `${f.path}:${f.line}` : f.path}</Code> : null}
                {f.fix ? <Text style={[Typography.callout, { color: c.soft }]}>{said(f.fix, lang)}</Text> : null}
              </View>
            ))}
          </View>
        );
      })}
    </>
  );
}

const styles = StyleSheet.create({
  block: { gap: Spacing.sm },
  head: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  one: { borderRadius: Radii.xl, padding: Spacing.lg, gap: Spacing.xs },
});
