import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { LEVEL_ICON, LevelSheet, type Choosing } from '@/components/activity/level-sheet';
import { EmptyState } from '@/components/ui/empty-state';
import { ScreenBackdrop } from '@/components/ui/screen-backdrop';
import { Text } from '@/components/ui/text';
import { Radii, Sizes, Spacing, Typography } from '@/constants/theme';
import { levelOf, refreshActivityRules, useActivityRules } from '@/data/activity-rules';
import { NOTIF_SECTIONS } from '@/data/notif-topics';
import { useTheme } from '@/hooks/use-theme';
import { t } from '@/i18n';

/** What reaches me, one thing at a time: as a notification, only in the activity tab, or not at all. */
export default function NotificationChoicesScreen() {
  const { colors, card } = useTheme();
  const { rules, failed } = useActivityRules();
  const [choosing, setChoosing] = useState<Choosing | null>(null);

  useFocusEffect(
    useCallback(() => {
      void refreshActivityRules();
    }, []),
  );

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: colors.background }]} edges={['top', 'bottom']}>
      <ScreenBackdrop />
      <View style={[styles.header, { borderBottomColor: colors.border }]}>
        <Pressable onPress={() => router.back()} hitSlop={10} accessibilityRole="button" accessibilityLabel={t('common.back')}>
          <Ionicons name="chevron-back" size={26} color={colors.text} />
        </Pressable>
        <Text style={[Typography.h3, { color: colors.text }]} accessibilityRole="header">
          {t('notif_topics.title')}
        </Text>
      </View>
      {rules ? (
        <ScrollView contentContainerStyle={styles.body}>
          <Text style={[Typography.callout, { color: colors.textSecondary }]}>{t('notif_topics.intro')}</Text>
          {NOTIF_SECTIONS.map((section) => {
            const title = t(`notif_topics.section_${section.key}`);
            const free = section.topics.filter((x) => !x.fixed);
            return (
              <View key={section.key} style={styles.section}>
                <View style={styles.sectionHead}>
                  <Text style={[Typography.label, styles.fill, { color: colors.textSecondary }]} accessibilityRole="header">
                    {title}
                  </Text>
                  {free.length > 1 ? (
                    <Pressable
                      onPress={() => setChoosing({ title, topics: free })}
                      hitSlop={10}
                      accessibilityRole="button"
                      accessibilityLabel={`${t('notif_topics.change_all')}, ${title}`}
                    >
                      <Text style={[Typography.label, { color: colors.primary }]}>{t('notif_topics.change_all')}</Text>
                    </Pressable>
                  ) : null}
                </View>
                <View style={[styles.card, { backgroundColor: card, borderColor: colors.border }]}>
                  {section.topics.map((topic, i) => {
                    const label = t(`notif_topics.${topic.key}`);
                    const level = levelOf(topic, rules);
                    const said = topic.fixed ? t(`notif_topics.short_${topic.fixed}`) : t(`notif_topics.level_${level}`);
                    return (
                      <Pressable
                        key={topic.key}
                        onPress={() => setChoosing({ title: label, topics: [topic] })}
                        style={({ pressed }) => pressed && { backgroundColor: colors.surfaceMuted }}
                        accessibilityRole="button"
                        accessibilityLabel={`${label}, ${said}`}
                      >
                        <View style={styles.row}>
                          <Ionicons name={topic.icon} size={22} color={colors.textSecondary} />
                          <View style={styles.words}>
                            <Text style={[Typography.body, { color: colors.text }]}>{label}</Text>
                            <Text style={[Typography.caption, { color: level === 'off' ? colors.danger : colors.textSecondary }]}>{said}</Text>
                          </View>
                          <Ionicons
                            name={topic.fixed ? 'lock-closed-outline' : LEVEL_ICON[level]}
                            size={18}
                            color={topic.fixed || level !== 'all' ? colors.textMuted : colors.primary}
                          />
                        </View>
                        {i === section.topics.length - 1 ? null : <View style={[styles.divider, { backgroundColor: colors.divider }]} />}
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            );
          })}
        </ScrollView>
      ) : failed ? (
        <EmptyState icon="cloud-offline-outline" title={t('chats.action_failed_title')} description={t('chats.action_failed_body')} />
      ) : (
        <ActivityIndicator color={colors.primary} style={styles.loading} />
      )}
      <LevelSheet choosing={choosing} onClose={() => setChoosing(null)} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  loading: { marginTop: Spacing.xxl },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  body: { padding: Spacing.lg, gap: Spacing.xl, width: '100%', maxWidth: 640, alignSelf: 'center' },
  fill: { flex: 1 },
  section: { gap: Spacing.sm },
  sectionHead: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  card: { borderWidth: StyleSheet.hairlineWidth, borderRadius: Radii.lg, overflow: 'hidden' },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    minHeight: Sizes.control,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.sm,
  },
  words: { flex: 1, gap: Spacing.xxs },
  divider: { height: StyleSheet.hairlineWidth, marginLeft: Spacing.lg + 22 + Spacing.md },
});
