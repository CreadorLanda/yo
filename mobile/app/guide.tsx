import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Switch, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ScreenBackdrop } from '@/components/ui/screen-backdrop';
import { Text } from '@/components/ui/text';
import { Radii, Sizes, Spacing, Typography } from '@/constants/theme';
import { TOPICS } from '@/data/guide-model';
import { loadGuide, setTips, tipsAgain, useGuide } from '@/data/guide-store';
import { showToast } from '@/data/toast-store';
import { useTheme } from '@/hooks/use-theme';
import { t } from '@/i18n';

/** How everything works, by subject, for whoever wants to read it again. From the Help in Settings (#816). */
export default function GuideScreen() {
  const { colors, card, isDark } = useTheme();
  const kept = useGuide();
  const [open, setOpen] = useState<string | null>(null);
  useEffect(() => void loadGuide(), []);
  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]} edges={['top', 'bottom']}>
      <ScreenBackdrop />
      <StatusBar style={isDark ? 'light' : 'dark'} />
      <View style={[styles.header, { borderBottomColor: colors.divider }]}>
        <Pressable onPress={() => (router.canGoBack() ? router.back() : router.replace('/settings'))} hitSlop={12} style={styles.back} accessibilityRole="button" accessibilityLabel={t('common.back')}>
          <Ionicons name="chevron-back" size={26} color={colors.text} />
        </Pressable>
        <Text style={[styles.heading, { color: colors.text }]} accessibilityRole="header">
          {t('guide.title')}
        </Text>
        <View style={styles.back} />
      </View>
      <ScrollView contentContainerStyle={styles.body}>
        <View style={[styles.card, { backgroundColor: card, borderColor: colors.border }]}>
          {TOPICS.map(({ id, icon, lines }, i) => {
            const on = open === id;
            return (
              <View key={id} style={i > 0 && [styles.divided, { borderTopColor: colors.divider }]}>
                <Pressable onPress={() => setOpen(on ? null : id)} style={({ pressed }) => [styles.row, pressed && styles.pressed]} accessibilityRole="button" accessibilityState={{ expanded: on }}>
                  <Ionicons name={icon} size={22} color={on ? colors.primary : colors.textSecondary} />
                  <Text style={[styles.topic, { color: colors.text }]}>{t(`guide.topic.${id}.title`)}</Text>
                  <Ionicons name={on ? 'chevron-up' : 'chevron-down'} size={18} color={colors.textMuted} />
                </Pressable>
                {on ? (
                  <View style={styles.lines}>
                    {Array.from({ length: lines }, (_, n) => (
                      <View key={n} style={styles.line}>
                        <View style={[styles.dot, { backgroundColor: colors.primary }]} />
                        <Text style={[styles.text, { color: colors.textSecondary }]}>{t(`guide.topic.${id}.l${n + 1}`)}</Text>
                      </View>
                    ))}
                  </View>
                ) : null}
              </View>
            );
          })}
        </View>
        <View style={[styles.card, { backgroundColor: card, borderColor: colors.border }]}>
          <View style={styles.row}>
            <Ionicons name="bulb-outline" size={22} color={colors.textSecondary} />
            <Text style={[styles.topic, { color: colors.text }]}>{t('guide.tips_on')}</Text>
            <Switch
              value={!!kept && !kept.off}
              disabled={!kept}
              onValueChange={setTips}
              trackColor={{ false: colors.border, true: colors.primary }}
              thumbColor="#FFFFFF"
              accessibilityLabel={t('guide.tips_on')}
            />
          </View>
          <Pressable
            onPress={() => void tipsAgain().then(() => showToast(t('guide.again_done'), 'success', 2600))}
            style={({ pressed }) => [styles.row, styles.divided, { borderTopColor: colors.divider }, pressed && styles.pressed]}
            accessibilityRole="button"
          >
            <Ionicons name="refresh-outline" size={22} color={colors.textSecondary} />
            <Text style={[styles.topic, { color: colors.text }]}>{t('guide.again')}</Text>
          </Pressable>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: Spacing.md, paddingVertical: Spacing.sm, borderBottomWidth: StyleSheet.hairlineWidth },
  back: { width: Sizes.hitTarget, height: Sizes.hitTarget, alignItems: 'center', justifyContent: 'center' },
  heading: { ...Typography.h3, flex: 1, textAlign: 'center' },
  body: { padding: Spacing.lg, gap: Spacing.lg, paddingBottom: Spacing.xxxl },
  card: { borderRadius: Radii.lg, borderWidth: StyleSheet.hairlineWidth, overflow: 'hidden' },
  row: { minHeight: 54, flexDirection: 'row', alignItems: 'center', gap: Spacing.md, paddingHorizontal: Spacing.lg, paddingVertical: Spacing.sm },
  divided: { borderTopWidth: StyleSheet.hairlineWidth },
  topic: { ...Typography.body, flex: 1 },
  lines: { gap: Spacing.md, paddingLeft: Spacing.lg + 22 + Spacing.md, paddingRight: Spacing.lg, paddingBottom: Spacing.lg },
  line: { flexDirection: 'row', gap: Spacing.md },
  dot: { width: 6, height: 6, borderRadius: 3, marginTop: 8 },
  text: { ...Typography.callout, flex: 1 },
  pressed: { opacity: 0.6 },
});
