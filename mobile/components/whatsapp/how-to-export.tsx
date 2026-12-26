import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui/text';
import { Radii, Spacing, Typography } from '@/constants/theme';
import { withAlpha } from '@/data/theme-model';
import { useTheme } from '@/hooks/use-theme';
import { t } from '@/i18n';

const STEPS = [1, 2, 3, 4] as const;

const ABOUT = [
  ['who', 'eye-off-outline'],
  ['confirm', 'checkmark-done-outline'],
  ['safe', 'lock-closed-outline'],
  ['comes', 'checkmark-circle-outline'],
  ['not', 'remove-circle-outline'],
  ['one', 'albums-outline'],
] as const;

/** Where to tap in WhatsApp, on this kind of phone unless another is asked for. */
export function HowToExport() {
  const { colors, card } = useTheme();
  const [system, setSystem] = useState<'android' | 'iphone'>(Platform.OS === 'ios' ? 'iphone' : 'android');
  return (
    <View style={[styles.card, { backgroundColor: card, borderColor: colors.border }]}>
      <Text style={[styles.title, { color: colors.text }]} accessibilityRole="header">
        {t('wa_import.how_title')}
      </Text>
      <View style={[styles.tabs, { backgroundColor: colors.surfaceMuted }]} accessibilityRole="tablist">
        {(['android', 'iphone'] as const).map((s) => {
          const on = s === system;
          return (
            <Pressable
              key={s}
              onPress={() => setSystem(s)}
              accessibilityRole="tab"
              accessibilityState={{ selected: on }}
              style={[styles.tab, on && { backgroundColor: colors.primary }]}
            >
              <Ionicons name={s === 'android' ? 'logo-android' : 'logo-apple'} size={15} color={on ? colors.onPrimary : colors.textSecondary} />
              <Text style={[styles.tabText, { color: on ? colors.onPrimary : colors.textSecondary }]}>{t(`wa_import.how_${s}`)}</Text>
            </Pressable>
          );
        })}
      </View>
      {STEPS.map((n) => (
        <View key={n} style={styles.step}>
          <View style={[styles.number, { backgroundColor: withAlpha(colors.primary, 0.14) }]}>
            <Text style={[styles.numberText, { color: colors.primary }]}>{n}</Text>
          </View>
          <Text style={[styles.body, styles.grow, { color: colors.text }]}>{t(`wa_import.${system}_${n}`)}</Text>
        </View>
      ))}
    </View>
  );
}

/** Who sees it, where it is kept, and what cannot come. */
export function AboutImport() {
  const { colors, card } = useTheme();
  return (
    <View style={[styles.card, { backgroundColor: card, borderColor: colors.border }]}>
      <Text style={[styles.title, { color: colors.text }]} accessibilityRole="header">
        {t('wa_import.about_title')}
      </Text>
      {ABOUT.map(([key, icon]) => (
        <View key={key} style={styles.point}>
          <Ionicons name={icon} size={20} color={colors.primary} style={styles.icon} />
          <View style={styles.grow}>
            <Text style={[styles.pointTitle, { color: colors.text }]}>{t(`wa_import.${key}_title`)}</Text>
            <Text style={[styles.hint, { color: colors.textSecondary }]}>{t(`wa_import.${key}_body`)}</Text>
          </View>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: StyleSheet.hairlineWidth, borderRadius: Radii.lg, padding: Spacing.lg, gap: Spacing.md },
  title: { ...Typography.bodyStrong },
  tabs: { flexDirection: 'row', borderRadius: Radii.pill, padding: 3 },
  tab: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.xs,
    paddingVertical: Spacing.sm,
    borderRadius: Radii.pill,
  },
  tabText: { ...Typography.caption, fontWeight: '600' },
  step: { flexDirection: 'row', gap: Spacing.md },
  number: { width: 26, height: 26, borderRadius: Radii.pill, alignItems: 'center', justifyContent: 'center' },
  numberText: { ...Typography.caption, fontWeight: '700' },
  body: { ...Typography.body, fontSize: 15, lineHeight: 21 },
  grow: { flex: 1 },
  point: { flexDirection: 'row', gap: Spacing.md },
  icon: { marginTop: 1 },
  pointTitle: { ...Typography.body, fontSize: 15, fontWeight: '600' },
  hint: { ...Typography.caption, marginTop: 2 },
});
