import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { ScreenSafeArea } from '@/components/ui/screen-safe-area';
import { SheetModal } from '@/components/ui/sheet';
import { SheetEdge } from '@/components/ui/sheet-edge';
import { Text } from '@/components/ui/text';
import { Radii, Spacing, Typography } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { t } from '@/i18n';

/**
 * A pill over the thread when some messages could not be opened on this phone,
 * and the sheet it opens, after the close-friends badge sheet.
 *
 * It says what happened and what helps, and leads to the PIN key backup,
 * which brings the keys of another phone onto this one.
 *
 * `top` is the bottom of the header, which floats over the thread. `beside`
 * leaves room on the right for the corner of the games.
 */
export function SealedMessagesBanner({ count, top, beside }: { count: number; top: number; beside: boolean }) {
  const { colors } = useTheme();
  const [open, setOpen] = useState(false);
  if (count <= 0) return null;

  const label = count === 1 ? t('chat.sealed_banner_one') : t('chat.sealed_banner_other', { count });

  return (
    <>
      <Pressable
        onPress={() => setOpen(true)}
        style={({ pressed }) => [
          styles.pill,
          beside ? styles.beside : styles.middle,
          { top: top + Spacing.sm, backgroundColor: colors.surfaceElevated, borderColor: colors.border },
          pressed && styles.pressed,
        ]}
        accessibilityRole="button"
        accessibilityLabel={label}
      >
        <Ionicons name="lock-closed" size={14} color={colors.warning} />
        <Text style={[styles.pillText, { color: colors.text }]} numberOfLines={1}>
          {label}
        </Text>
        <Ionicons name="chevron-forward" size={14} color={colors.textMuted} />
      </Pressable>

      <SheetModal visible={open} onRequestClose={() => setOpen(false)}>
        <Pressable style={styles.backdrop} onPress={() => setOpen(false)} accessibilityRole="button" />
        <ScreenSafeArea edges={['bottom']} style={[styles.sheet, { backgroundColor: colors.surface }]}>
          <SheetEdge />
          <Pressable
            onPress={() => setOpen(false)}
            hitSlop={10}
            style={[styles.close, { backgroundColor: colors.surfaceMuted }]}
            accessibilityRole="button"
            accessibilityLabel={t('common.close')}
          >
            <Ionicons name="close" size={22} color={colors.text} />
          </Pressable>

          <View style={styles.hero}>
            <View style={[styles.ring, { borderColor: colors.warning, backgroundColor: `${colors.warning}1F` }]}>
              <Ionicons name="lock-closed" size={44} color={colors.warning} />
            </View>
            <View style={[styles.chip, { borderColor: colors.warning, backgroundColor: colors.surface }]}>
              <Text style={[styles.chipLabel, { color: colors.text }]} numberOfLines={1}>
                {label}
              </Text>
            </View>
          </View>

          <Text style={[styles.title, { color: colors.text }]}>{t('chat.sealed_sheet_title')}</Text>
          <Text style={[styles.body, { color: colors.textSecondary }]}>{t('chat.sealed_sheet_body')}</Text>
          <Text style={[styles.body, { color: colors.textSecondary }]}>{t('chat.sealed_sheet_tip')}</Text>

          <Pressable
            onPress={() => {
              setOpen(false);
              router.push('/key-backup?restore=1');
            }}
            style={[styles.primary, { backgroundColor: colors.primary }]}
            accessibilityRole="button"
          >
            <View style={styles.primaryRow}>
              <Ionicons name="key-outline" size={18} color={colors.onPrimary} />
              <Text style={[styles.primaryText, { color: colors.onPrimary }]}>{t('chat.sealed_sheet_recover')}</Text>
            </View>
          </Pressable>
          <Pressable onPress={() => setOpen(false)} style={styles.secondary} accessibilityRole="button">
            <Text style={[styles.primaryText, { color: colors.textSecondary }]}>{t('common.ok')}</Text>
          </Pressable>
        </ScreenSafeArea>
      </SheetModal>
    </>
  );
}

const styles = StyleSheet.create({
  pill: {
    position: 'absolute',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: Spacing.md,
    paddingVertical: 7,
    borderRadius: Radii.pill,
    borderWidth: StyleSheet.hairlineWidth,
    zIndex: 2,
  },
  middle: { alignSelf: 'center', maxWidth: '90%' },
  beside: { left: Spacing.sm, right: 84 },
  pressed: { opacity: 0.7 },
  pillText: { ...Typography.caption, flexShrink: 1 },
  backdrop: { flex: 1, },
  sheet: {
    borderTopLeftRadius: Radii.xl,
    borderTopRightRadius: Radii.xl,
    paddingHorizontal: Spacing.xl,
    paddingTop: Spacing.xl,
    paddingBottom: Spacing.lg,
  },
  close: {
    position: 'absolute',
    top: Spacing.lg,
    right: Spacing.lg,
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 1,
  },
  hero: { alignItems: 'center', marginTop: Spacing.md },
  ring: {
    width: 104,
    height: 104,
    borderRadius: 52,
    borderWidth: 3,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chip: {
    marginTop: -14,
    paddingHorizontal: Spacing.md,
    paddingVertical: 6,
    borderRadius: Radii.pill,
    borderWidth: 1.5,
    maxWidth: 280,
  },
  chipLabel: { ...Typography.bodyStrong },
  title: { ...Typography.h2, textAlign: 'center', marginTop: Spacing.lg },
  body: { ...Typography.body, textAlign: 'center', marginTop: Spacing.sm },
  primary: {
    marginTop: Spacing.xl,
    height: 52,
    borderRadius: Radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryText: { ...Typography.bodyStrong },
  primaryRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  secondary: { alignItems: 'center', paddingVertical: Spacing.md },
});
