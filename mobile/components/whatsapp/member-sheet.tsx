import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, StyleSheet, View } from 'react-native';

import { Avatar } from '@/components/ui/avatar';
import { ScrollView, SheetModal } from '@/components/ui/sheet';
import { SheetGlass } from '@/components/ui/sheet-glass';
import { Text } from '@/components/ui/text';
import { Radii, Spacing, Typography } from '@/constants/theme';
import type { GroupMember } from '@/data/mock';
import { useTheme } from '@/hooks/use-theme';
import { t } from '@/i18n';

/** Which member of the group somebody in the export is, or none of them. */
export function MemberSheet({
  name,
  members,
  selected,
  onPick,
  onClose,
}: {
  /** Who is being matched; null keeps it closed. */
  name: string | null;
  members: GroupMember[];
  selected: string | undefined;
  onPick: (userId: string | null) => void;
  onClose: () => void;
}) {
  const { colors } = useTheme();
  const row = (id: string | null, label: string, uri?: string) => (
    <Pressable
      key={id ?? 'none'}
      onPress={() => onPick(id)}
      accessibilityRole="radio"
      accessibilityState={{ checked: (selected ?? null) === id }}
      style={({ pressed }) => [styles.row, pressed && { backgroundColor: colors.surfaceMuted }]}
    >
      {id ? (
        <Avatar uri={uri} id={id} username={label} size={36} />
      ) : (
        <View style={[styles.none, { backgroundColor: colors.surfaceMuted }]}>
          <Ionicons name="person-remove-outline" size={18} color={colors.textSecondary} />
        </View>
      )}
      <Text style={[styles.label, { color: colors.text }]} numberOfLines={1}>
        {label}
      </Text>
      {(selected ?? null) === id ? <Ionicons name="checkmark" size={20} color={colors.primary} /> : null}
    </Pressable>
  );
  return (
    <SheetModal visible={name !== null} onRequestClose={onClose}>
      <Pressable style={styles.scrim} onPress={onClose}>
        <Pressable style={styles.sheet}>
          <SheetGlass color={colors.surface} />
          <View style={[styles.grabber, { backgroundColor: colors.border }]} />
          <Text style={[styles.title, { color: colors.text }]} accessibilityRole="header">
            {t('wa_import.member_pick', { name: name ?? '' })}
          </Text>
          <ScrollView style={styles.list}>
            {row(null, t('wa_import.member_none'))}
            {members.map((m) => row(m.id, m.name, m.avatarUri))}
          </ScrollView>
        </Pressable>
      </Pressable>
    </SheetModal>
  );
}

const styles = StyleSheet.create({
  scrim: { flex: 1, justifyContent: 'flex-end' },
  sheet: {
    borderTopLeftRadius: Radii.xl,
    borderTopRightRadius: Radii.xl,
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.sm,
    paddingBottom: Spacing.xxl,
    maxHeight: '75%',
    overflow: 'hidden',
  },
  grabber: { alignSelf: 'center', width: 40, height: 4, borderRadius: 2, marginBottom: Spacing.md },
  title: { ...Typography.h3, marginBottom: Spacing.sm },
  list: { flexGrow: 0 },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, paddingVertical: Spacing.sm + 2, borderRadius: Radii.md },
  none: { width: 36, height: 36, borderRadius: Radii.pill, alignItems: 'center', justifyContent: 'center' },
  label: { ...Typography.body, fontSize: 15, flex: 1 },
});
