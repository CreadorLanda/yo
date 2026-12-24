import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, StyleSheet, View } from 'react-native';

import { ScreenSafeArea } from '@/components/ui/screen-safe-area';
import { SheetModal } from '@/components/ui/sheet';
import { SheetEdge } from '@/components/ui/sheet-edge';
import { Text } from '@/components/ui/text';
import { VerificationBadge } from '@/components/ui/verification-badge';
import { BadgeHues, Radii, Spacing, Typography } from '@/constants/theme';
import { closeBadgeSheet, useBadgeSheet } from '@/data/badge-sheet-store';
import { openInApp } from '@/data/browser';
import { badgeArticleUrl } from '@/data/verification';
import { useLast } from '@/hooks/use-last';
import { useTheme } from '@/hooks/use-theme';
import { getLocale, t } from '@/i18n';

/**
 * What a verification badge means, opened by tapping one anywhere in the
 * app. Mounted once at the root, like the dialog host.
 *
 * The badge itself sits in a glowing ring of its own hue; under it, what the
 * kind means, how badges are given, and a way to the article on the site.
 */
export function BadgeSheetHost() {
  const asked = useBadgeSheet();
  const req = useLast(asked);
  const { colors } = useTheme();
  if (!req) return null;

  const hue = BadgeHues[req.kind];
  const title = t(`badges.${req.kind}.title`);

  const learnMore = () => {
    closeBadgeSheet();
    void openInApp(badgeArticleUrl(getLocale()));
  };

  return (
    <SheetModal visible={asked != null} onRequestClose={closeBadgeSheet}>
      <Pressable style={styles.backdrop} onPress={closeBadgeSheet} accessibilityRole="button" />
      <ScreenSafeArea edges={['bottom']} style={[styles.sheet, { backgroundColor: colors.surface }]}>
        <SheetEdge />
        <Pressable
          onPress={closeBadgeSheet}
          hitSlop={10}
          style={[styles.close, { backgroundColor: colors.surfaceMuted }]}
          accessibilityRole="button"
          accessibilityLabel={t('common.close')}
        >
          <Ionicons name="close" size={22} color={colors.text} />
        </Pressable>

        <View style={styles.hero}>
          <View style={[styles.glow, { backgroundColor: `${hue.from}26`, borderColor: `${hue.to}66` }]}>
            <VerificationBadge kind={req.kind} size={64} animated interactive={false} />
          </View>
          <View style={[styles.chip, { borderColor: hue.from, backgroundColor: colors.surface }]}>
            <Text style={[styles.chipLabel, { color: colors.text }]} numberOfLines={1}>
              {req.name ? `${req.name} · ${title}` : title}
            </Text>
          </View>
        </View>

        <Text style={[styles.title, { color: colors.text }]}>{title}</Text>
        <Text style={[styles.body, { color: colors.textSecondary }]}>{t(`badges.${req.kind}.body`)}</Text>
        <Text style={[styles.body, { color: colors.textSecondary }]}>{t('badges.how')}</Text>

        <Pressable
          onPress={closeBadgeSheet}
          style={[styles.primary, { backgroundColor: hue.from }]}
          accessibilityRole="button"
        >
          <Text style={[styles.primaryText, { color: hue.ink }]}>{t('badges.ok')}</Text>
        </Pressable>
        <Pressable
          onPress={learnMore}
          style={styles.secondary}
          accessibilityRole="link"
          accessibilityHint={t('badges.learn_more_hint')}
        >
          <Text style={[styles.secondaryText, { color: colors.primary }]}>{t('badges.learn_more')}</Text>
          <Ionicons name="open-outline" size={15} color={colors.primary} />
        </Pressable>
      </ScreenSafeArea>
    </SheetModal>
  );
}

const styles = StyleSheet.create({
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
  glow: {
    width: 112,
    height: 112,
    borderRadius: 56,
    borderWidth: 2,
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
  secondary: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: Spacing.md,
  },
  secondaryText: { ...Typography.bodyStrong },
});
