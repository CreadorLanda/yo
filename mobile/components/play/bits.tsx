import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect, useState, type ReactNode } from 'react';
import { AccessibilityInfo, ActivityIndicator, Platform, Pressable, StyleSheet, View } from 'react-native';
import { KeyboardAvoidingView } from 'react-native-keyboard-controller';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useTable } from '@/components/play/table-theme';
import { Fade } from '@/components/ui/fade';
import { ScrollView, SheetModal } from '@/components/ui/sheet';
import { SheetEdge } from '@/components/ui/sheet-edge';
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
 * `call` is the game calling for you: the house gold, whatever the theme is.
 */
export function TableButton({
  label,
  onPress,
  tone = 'quiet',
  icon,
  busy,
  disabled,
  small,
  testID,
}: {
  testID?: string;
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
    call: [c.gold, c.goldInk],
    danger: [PlayColors.leave, PlayColors.paper],
  }[tone];
  const ink = disabled ? c.soft : tint;
  return (
    <Pressable
      onPress={onPress}
      testID={testID}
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

/** A sheet from the bottom. */
export function PlaySheet({
  visible,
  onClose,
  onGone,
  title,
  note,
  foot,
  children,
}: {
  visible: boolean;
  onClose: () => void;
  /** It has left the screen, and another may come up. */
  onGone?: () => void;
  title?: string;
  /** A line under the title. */
  note?: string;
  /** What stays in reach at the bottom while the rest is scrolled: what there is to do. */
  foot?: ReactNode;
  children: ReactNode;
}) {
  const insets = useSafeAreaInsets();
  return (
    <SheetModal visible={visible} onRequestClose={onClose} onGone={onGone}>
      <KeyboardAvoidingView behavior="padding" style={styles.modal}>
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel={t('common.close')}
        />
        <SheetBody title={title} note={note} foot={foot} bottom={insets.bottom}>
          {children}
        </SheetBody>
      </KeyboardAvoidingView>
    </SheetModal>
  );
}

function SheetBody({ title, note, foot, bottom, children }: { title?: string; note?: string; foot?: ReactNode; bottom: number; children: ReactNode }) {
  const c = useTable();
  return (
    <View style={[styles.sheet, { backgroundColor: c.sheet }]}>
      <SheetEdge />
      <View style={[styles.grabber, { backgroundColor: c.line }]} />
      {title ? (
        <Text style={[styles.sheetTitle, note !== undefined && styles.noted, { color: c.text }]} accessibilityRole="header">
          {title}
        </Text>
      ) : null}
      {note !== undefined ? <Text style={[styles.note, { color: c.soft }]}>{note}</Text> : null}
      <ScrollView
        bounces={false}
        keyboardShouldPersistTaps="handled"
        style={foot ? styles.shrinks : null}
        contentContainerStyle={{ paddingHorizontal: Spacing.xl, paddingBottom: foot ? Spacing.md : bottom + Spacing.xl }}
      >
        {children}
      </ScrollView>
      {foot ? (
        <View style={[styles.foot, { paddingBottom: bottom + Spacing.lg }]}>
          {/* What goes under it goes softly, and shows that there is more. */}
          <Fade color={c.sheet} style={styles.under} />
          {foot}
        </View>
      ) : null}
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
  shrinks: { flexGrow: 0, flexShrink: 1 },
  foot: { paddingHorizontal: Spacing.xl, paddingTop: Spacing.sm, gap: Spacing.sm },
  under: { position: 'absolute', left: 0, right: 0, top: -30, height: 31 },
  noted: { marginBottom: Spacing.xs },
  note: { ...Typography.caption, paddingHorizontal: Spacing.xl, marginBottom: Spacing.lg },
});
