import Ionicons from '@expo/vector-icons/Ionicons';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { closeKeyboard } from '@/components/ui/keyboard-away';
import { SheetModal } from '@/components/ui/sheet';
import { SheetGlass } from '@/components/ui/sheet-glass';
import { Text } from '@/components/ui/text';
import { Radii, Sizes, Spacing, Typography } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

export type SheetAction<K extends string = string> = {
  key: K;
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  /** What it means, where the words of the label are not enough. */
  hint?: string;
  /** It is how things are now. */
  on?: boolean;
  danger?: boolean;
};

/** What can be done with something, over the screen it is in. */
export function ActionSheet<K extends string>({
  visible,
  title,
  note,
  actions,
  onPick,
  onClose,
}: {
  visible: boolean;
  title: string;
  note?: ReactNode;
  actions: SheetAction<K>[];
  onPick: (key: K) => void;
  onClose: () => void;
}) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <SheetModal visible={visible} onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable
          style={[styles.sheet, { paddingBottom: insets.bottom + Spacing.md }]}
          onPress={(e) => {
            e.stopPropagation();
            closeKeyboard();
          }}
        >
          <SheetGlass color={colors.surface} />
          <View style={styles.handle}>
            <View style={[styles.bar, { backgroundColor: colors.border }]} />
          </View>
          <Text style={[styles.title, { color: colors.text }]} numberOfLines={1}>
            {title}
          </Text>
          {note ? <Text style={[styles.note, { color: colors.textSecondary }]}>{note}</Text> : null}
          {actions.map((a) => (
            <Pressable
              key={a.key}
              onPress={() => onPick(a.key)}
              style={({ pressed }) => [styles.row, pressed && { backgroundColor: colors.surfaceMuted }]}
              accessibilityRole="button"
              accessibilityState={a.on === undefined ? undefined : { selected: a.on }}
              accessibilityLabel={a.hint ? `${a.label}. ${a.hint}` : a.label}
            >
              <Ionicons name={a.icon} size={20} color={a.danger ? colors.danger : a.on ? colors.primary : colors.textSecondary} />
              <View style={styles.words}>
                <Text style={[styles.label, { color: a.danger ? colors.danger : colors.text }]}>{a.label}</Text>
                {a.hint ? <Text style={[Typography.caption, { color: colors.textSecondary }]}>{a.hint}</Text> : null}
              </View>
              {a.on ? <Ionicons name="checkmark" size={20} color={colors.primary} /> : null}
            </Pressable>
          ))}
        </Pressable>
      </Pressable>
    </SheetModal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: 'flex-end' },
  sheet: { borderTopLeftRadius: Radii.xxl, borderTopRightRadius: Radii.xxl, paddingTop: Spacing.lg, overflow: 'hidden' },
  handle: { alignItems: 'center', paddingTop: Spacing.sm, paddingBottom: Spacing.xs },
  bar: { width: 36, height: 4, borderRadius: Radii.pill },
  title: { ...Typography.h3, paddingHorizontal: Spacing.xl, paddingBottom: Spacing.sm },
  note: { ...Typography.callout, paddingHorizontal: Spacing.xl, paddingBottom: Spacing.sm },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.lg,
    paddingHorizontal: Spacing.xl,
    paddingVertical: Spacing.xs,
    minHeight: Sizes.control,
  },
  words: { flex: 1 },
  label: { ...Typography.body },
});
