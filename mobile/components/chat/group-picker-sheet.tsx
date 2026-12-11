import Ionicons from '@expo/vector-icons/Ionicons';
import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Avatar } from '@/components/ui/avatar';
import { SheetGlass } from '@/components/ui/sheet-glass';
import { Text } from '@/components/ui/text';
import { Radii, Spacing, Typography } from '@/constants/theme';
import type { GroupDTO } from '@/data/api/groups';
import { useTheme } from '@/hooks/use-theme';
import { t } from '@/i18n';

/**
 * Pick one group to add a contact to. The caller passes only the groups that
 * qualify (see groupsToAddTo): the ones where they are an admin and the
 * contact is not a member yet.
 */
export function GroupPickerSheet({
  visible,
  name,
  groups,
  onPick,
  onClose,
}: {
  visible: boolean;
  /** The contact's name, for the title. */
  name: string;
  groups: readonly GroupDTO[];
  onPick: (group: GroupDTO) => void;
  onClose: () => void;
}) {
  const { colors } = useTheme();
  // Clear of the system navigation bar, or the Cancel button sits under it.
  const insets = useSafeAreaInsets();

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.scrim} onPress={onClose}>
        <View style={styles.bottom}>
          <Pressable style={[styles.sheet, { paddingBottom: Spacing.xl + insets.bottom }]} onPress={() => {}}>
            <SheetGlass color={colors.surface} />
            <View style={[styles.grabber, { backgroundColor: colors.border }]} />
            <Text style={[styles.title, { color: colors.text }]}>
              {t('chat_info.add_to_group_title', { name })}
            </Text>
            <Text style={[styles.hint, { color: colors.textSecondary }]}>
              {t('chat_info.add_to_group_admin_hint')}
            </Text>

            <ScrollView style={styles.scroll}>
              {groups.length === 0 ? (
                <Text style={[styles.empty, { color: colors.textMuted }]}>
                  {t('chat_info.add_to_group_empty')}
                </Text>
              ) : null}
              {groups.map((g) => (
                <Pressable
                  key={g.id}
                  onPress={() => onPick(g)}
                  style={({ pressed }) => [styles.row, pressed && { backgroundColor: colors.surfaceMuted }]}
                  accessibilityRole="button"
                  accessibilityLabel={g.title}
                >
                  <Avatar uri={g.avatar_url} id={g.id} username={g.title} size={40} />
                  <View style={styles.rowText}>
                    <Text style={[styles.rowLabel, { color: colors.text }]} numberOfLines={1}>
                      {g.title}
                    </Text>
                    <Text style={[styles.rowSub, { color: colors.textMuted }]}>
                      {t('chat_info.members_count', { count: g.member_count })}
                    </Text>
                  </View>
                  <Ionicons name="add-circle-outline" size={22} color={colors.primary} />
                </Pressable>
              ))}
            </ScrollView>

            <Pressable
              onPress={onClose}
              style={[styles.done, { backgroundColor: colors.surfaceMuted }]}
              accessibilityRole="button"
            >
              <Text style={[styles.doneText, { color: colors.text }]}>{t('common.cancel')}</Text>
            </Pressable>
          </Pressable>
        </View>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  scrim: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)' },
  bottom: { flex: 1, justifyContent: 'flex-end' },
  sheet: {
    borderTopLeftRadius: Radii.xl,
    borderTopRightRadius: Radii.xl,
    padding: Spacing.lg,
    paddingBottom: Spacing.xl,
    gap: Spacing.xs,
    maxHeight: '75%',
    overflow: 'hidden',
  },
  grabber: { width: 40, height: 4, borderRadius: 2, alignSelf: 'center', marginBottom: Spacing.sm },
  title: { ...Typography.h3 },
  hint: { ...Typography.caption, marginBottom: Spacing.xs },
  scroll: { flexGrow: 0 },
  empty: { ...Typography.body, textAlign: 'center', paddingVertical: Spacing.lg },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    paddingVertical: Spacing.sm,
    paddingHorizontal: Spacing.xs,
    borderRadius: Radii.md,
  },
  rowText: { flex: 1, gap: 2 },
  rowLabel: { ...Typography.bodyStrong },
  rowSub: { ...Typography.caption },
  done: { minHeight: 48, borderRadius: Radii.lg, alignItems: 'center', justifyContent: 'center', marginTop: Spacing.sm },
  doneText: { ...Typography.bodyStrong },
});
