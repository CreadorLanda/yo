import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect, useState, type ReactNode } from 'react';
import { AccessibilityInfo, ActivityIndicator, Modal, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { DarkTable, useDarkTable, useTable } from '@/components/play/table-theme';
import { Text } from '@/components/ui/text';
import { PlayColors, Radii, Sizes, Spacing, Typography } from '@/constants/theme';
import { t } from '@/i18n';

/** Hand the keyboard's or the screen reader's place over to something, without moving the page. */
export function goTo(view: View | null | undefined) {
  if (!view) return;
  if (Platform.OS === 'web') (view as unknown as HTMLElement).focus({ preventScroll: true });
  else AccessibilityInfo.sendAccessibilityEvent(view, 'focus');
}

/** `key_one` or `key_other`, with the count in it. */
export const plural = (key: string, count: number, more?: Record<string, unknown>) =>
  t(`${key}_${count === 1 ? 'one' : 'other'}`, { count, ...more });

/** The time, read again every `every` milliseconds. */
export function useNow(every: number): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), every);
    return () => clearInterval(id);
  }, [every]);
  return now;
}

/**
 * A button at the table: the theme's own colours, in the sizes a game needs.
 * The app's `PrimaryButton` does not know that a call is always dark.
 */
export function TableButton({
  label,
  onPress,
  tone = 'quiet',
  icon,
  busy,
  disabled,
  small,
}: {
  label: string;
  onPress: () => void;
  tone?: 'main' | 'quiet' | 'call' | 'danger';
  icon?: keyof typeof Ionicons.glyphMap;
  busy?: boolean;
  disabled?: boolean;
  small?: boolean;
}) {
  const c = useTable();
  const [back, tint] = {
    main: [c.main, c.mainInk],
    quiet: [c.quiet, c.text],
    call: [PlayColors.win, PlayColors.ink],
    danger: [PlayColors.leave, PlayColors.paper],
  }[tone];
  const ink = disabled ? c.soft : tint;
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || busy}
      hitSlop={small ? 6 : 0}
      style={({ pressed }) => [
        styles.button,
        small ? styles.small : null,
        { backgroundColor: disabled ? c.quiet : back },
        pressed && styles.pressed,
      ]}
      accessibilityRole="button"
      accessibilityLabel={label}
      aria-disabled={!!disabled} aria-busy={!!busy}
    >
      {busy ? (
        <ActivityIndicator size="small" color={ink} />
      ) : (
        <>
          {icon ? <Ionicons name={icon} size={small ? 16 : 19} color={ink} /> : null}
          <Text style={[small ? styles.smallText : styles.buttonText, { color: ink }]} numberOfLines={1}>
            {label}
          </Text>
        </>
      )}
    </Pressable>
  );
}

/** A sheet from the bottom. `dark` when it opens inside a call or a live. */
export function PlaySheet({
  visible,
  onClose,
  title,
  dark: asked,
  children,
}: {
  visible: boolean;
  onClose: () => void;
  title?: string;
  dark?: boolean;
  children: ReactNode;
}) {
  const dark = useDarkTable() || !!asked;
  const insets = useSafeAreaInsets();
  const sheet = (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.modal}>
        <Pressable
          style={[StyleSheet.absoluteFill, styles.scrim]}
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel={t('common.close')}
        />
        <SheetBody title={title} bottom={insets.bottom}>
          {children}
        </SheetBody>
      </View>
    </Modal>
  );
  return dark ? <DarkTable>{sheet}</DarkTable> : sheet;
}

function SheetBody({ title, bottom, children }: { title?: string; bottom: number; children: ReactNode }) {
  const c = useTable();
  return (
    <View style={[styles.sheet, { backgroundColor: c.sheet }]}>
      <View style={[styles.grabber, { backgroundColor: c.line }]} />
      {title ? (
        <Text style={[styles.sheetTitle, { color: c.text }]} accessibilityRole="header">
          {title}
        </Text>
      ) : null}
      <ScrollView
        bounces={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingHorizontal: Spacing.xl, paddingBottom: bottom + Spacing.xl }}
      >
        {children}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: Sizes.control,
    borderRadius: Radii.lg,
    paddingHorizontal: Spacing.xl,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
  },
  buttonText: { ...Typography.bodyStrong },
  small: { minHeight: 36, paddingHorizontal: Spacing.lg, borderRadius: Radii.pill },
  smallText: { ...Typography.label },
  pressed: { opacity: 0.82 },
  modal: { flex: 1, justifyContent: 'flex-end' },
  scrim: { backgroundColor: 'rgba(11,9,20,0.5)' },
  sheet: {
    width: '100%',
    maxWidth: 560,
    maxHeight: '88%',
    alignSelf: 'center',
    borderTopLeftRadius: Radii.xxl,
    borderTopRightRadius: Radii.xxl,
    overflow: 'hidden',
  },
  grabber: { width: 36, height: 4, borderRadius: Radii.pill, alignSelf: 'center', marginTop: Spacing.md, marginBottom: Spacing.lg },
  sheetTitle: { ...Typography.h2, paddingHorizontal: Spacing.xl, marginBottom: Spacing.lg },
});
