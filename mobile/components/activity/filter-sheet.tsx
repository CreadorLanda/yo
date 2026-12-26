import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import { KeyboardAvoidingView } from 'react-native-keyboard-controller';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { DRAG_AWAY } from '@/components/ui/keyboard-away';
import { PrimaryButton } from '@/components/ui/primary-button';
import { ScrollView as SheetScroll, SheetModal } from '@/components/ui/sheet';
import { SheetGlass } from '@/components/ui/sheet-glass';
import { Text } from '@/components/ui/text';
import { Radii, Sizes, Spacing, Typography } from '@/constants/theme';
import type { OwnFilter } from '@/data/activity-filter';
import { removeOwnFilter, saveOwnFilter } from '@/data/activity-filters';
import { NOTIF_SECTIONS } from '@/data/notif-topics';
import { useLast } from '@/hooks/use-last';
import { useTheme } from '@/hooks/use-theme';
import { t } from '@/i18n';

const NAME_MAX = 24;

/** A filter of one's own for the activity tab: its name, and what is in it. */
export function ActivityFilterSheet({ editing: asked, onClose }: { editing: OwnFilter | 'new' | null; onClose: () => void }) {
  const editing = useLast(asked);
  return (
    <SheetModal visible={asked != null} onRequestClose={onClose}>
      {/* Made anew for each: what was written in the last one is not in the next. */}
      {editing ? <Form key={editing === 'new' ? 'new' : editing.id} filter={editing === 'new' ? null : editing} onClose={onClose} /> : null}
    </SheetModal>
  );
}

function Form({ filter, onClose }: { filter: OwnFilter | null; onClose: () => void }) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const [name, setName] = useState(filter?.name ?? '');
  const [topics, setTopics] = useState<string[]>(filter?.topics ?? []);
  const ready = name.trim().length > 0 && topics.length > 0;

  const toggle = (key: string) => setTopics((was) => (was.includes(key) ? was.filter((k) => k !== key) : [...was, key]));

  return (
    <View style={styles.over}>
      <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel={t('common.close')} />
      <KeyboardAvoidingView behavior="padding">
        <View style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, Spacing.md) }]}>
          <SheetGlass color={colors.surfaceElevated} />
          <View style={styles.head}>
            <Text style={[Typography.h3, styles.fill, { color: colors.text }]} accessibilityRole="header">
              {t(filter ? 'notif_topics.filter_edit' : 'notif_topics.filter_new')}
            </Text>
            <Pressable onPress={onClose} hitSlop={12} accessibilityRole="button" accessibilityLabel={t('common.close')}>
              <Ionicons name="close" size={22} color={colors.text} />
            </Pressable>
          </View>
          {/* In a box: in a browser the glass behind would be over a field on its own. */}
          <View>
            <TextInput
              value={name}
              onChangeText={setName}
              placeholder={t('notif_topics.filter_name')}
              placeholderTextColor={colors.textMuted}
              accessibilityLabel={t('notif_topics.filter_name')}
              maxLength={NAME_MAX}
              style={[styles.name, { backgroundColor: colors.surfaceMuted, color: colors.text, borderColor: colors.border }]}
            />
          </View>
          <SheetScroll keyboardDismissMode={DRAG_AWAY} keyboardShouldPersistTaps="handled" style={styles.scroll} showsVerticalScrollIndicator={false}>
            {NOTIF_SECTIONS.map((section) => (
              <View key={section.key} style={styles.section}>
                <Text style={[Typography.label, { color: colors.textSecondary }]} accessibilityRole="header">
                  {t(`notif_topics.section_${section.key}`)}
                </Text>
                {section.topics.map((topic) => {
                  const on = topics.includes(topic.key);
                  return (
                    <Pressable
                      key={topic.key}
                      onPress={() => toggle(topic.key)}
                      style={({ pressed }) => [styles.row, pressed && { backgroundColor: colors.surfaceMuted }]}
                      accessibilityRole="checkbox"
                      accessibilityState={{ checked: on }}
                      accessibilityLabel={t(`notif_topics.${topic.key}`)}
                    >
                      <Ionicons name={topic.icon} size={20} color={on ? colors.primary : colors.textSecondary} />
                      <Text style={[Typography.body, styles.fill, { color: colors.text }]}>{t(`notif_topics.${topic.key}`)}</Text>
                      <View style={[styles.check, on ? { backgroundColor: colors.primary, borderColor: colors.primary } : { borderColor: colors.textMuted }]}>
                        {on ? <Ionicons name="checkmark" size={14} color={colors.onPrimary} /> : null}
                      </View>
                    </Pressable>
                  );
                })}
              </View>
            ))}
          </SheetScroll>
          <View style={styles.buttons}>
            <PrimaryButton
              label={t(filter ? 'notif_topics.filter_save' : 'notif_topics.filter_create')}
              disabled={!ready}
              onPress={() => {
                void saveOwnFilter({ id: filter?.id, name, topics });
                onClose();
              }}
            />
            {filter ? (
              <PrimaryButton
                label={t('notif_topics.filter_delete')}
                variant="danger"
                onPress={() => {
                  void removeOwnFilter(filter.id);
                  onClose();
                }}
              />
            ) : null}
          </View>
        </View>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  over: { flex: 1, justifyContent: 'flex-end' },
  sheet: {
    borderTopLeftRadius: Radii.xxl,
    borderTopRightRadius: Radii.xxl,
    paddingHorizontal: Spacing.xl,
    paddingTop: Spacing.lg,
    gap: Spacing.md,
    overflow: 'hidden',
  },
  head: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  fill: { flex: 1 },
  name: {
    ...Typography.body,
    borderWidth: 1,
    borderRadius: Radii.md,
    paddingHorizontal: Spacing.lg,
    height: Sizes.control,
  },
  scroll: { maxHeight: 360 },
  section: { paddingBottom: Spacing.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, minHeight: Sizes.control, borderRadius: Radii.md },
  check: { width: 24, height: 24, borderRadius: Radii.pill, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  buttons: { gap: Spacing.sm },
});
