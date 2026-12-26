import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { useEffect, useState, type ComponentProps } from 'react';
import { BackHandler, Keyboard, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Animated, { FadeOut } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { TermsReader } from '@/components/terms/terms-reader';
import { PrimaryButton } from '@/components/ui/primary-button';
import { ScreenBackdrop } from '@/components/ui/screen-backdrop';
import { Text } from '@/components/ui/text';
import { Radii, Sizes, Spacing, Typography } from '@/constants/theme';
import { useCurrentUser } from '@/data/auth-store';
import { openInApp } from '@/data/browser';
import { appAlert } from '@/data/dialog-store';
import { askToDeleteAccount, askToSignOut } from '@/data/leave-account';
import { acceptTerms, useTermsChanged } from '@/data/terms-store';
import { privacyPolicyUrl, termsText } from '@/data/terms/text';
import { withAlpha } from '@/data/theme-model';
import { useTheme } from '@/hooks/use-theme';
import { getLocale, t } from '@/i18n';

const LOGO = require('@/assets/images/icon.png');

/** What matters most, in one line each. The whole text is one tap away. */
const POINTS: [ComponentProps<typeof Ionicons>['name'], string][] = [
  ['lock-closed-outline', 'private'],
  ['people-outline', 'respect'],
  ['eye-off-outline', 'data'],
  ['person-outline', 'age'],
];

/**
 * The terms, before registration and before anything else in the app.
 *
 * Laid over the navigator rather than being a route, like the app lock: no
 * link, notification or back gesture goes round it. What was about to open does
 * so underneath, and is there once the terms are accepted. Whoever already has
 * an account is asked too, and asked again when the terms change.
 */
export function TermsGate() {
  const { colors, card } = useTheme();
  const user = useCurrentUser();
  const changed = useTermsChanged();
  const [reading, setReading] = useState(false);
  const [agreed, setAgreed] = useState(false);

  // It can come up in the middle of signing in, over an open keyboard.
  useEffect(() => Keyboard.dismiss(), []);

  // Android's back would otherwise go back a screen underneath, unseen.
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (reading) setReading(false);
      else BackHandler.exitApp();
      return true;
    });
    return () => sub.remove();
  }, [reading]);

  const refuse = () => {
    if (!user) {
      appAlert(t('terms.refused_title'), t('terms.refused_body'));
      return;
    }
    appAlert(t('terms.refused_title'), t('terms.refused_signed_in'), [
      { text: t('settings.logout'), onPress: askToSignOut },
      { text: t('settings.delete_account'), style: 'destructive', onPress: askToDeleteAccount },
      { text: t('common.cancel'), style: 'cancel' },
    ]);
  };

  const openPolicy = () => {
    void openInApp(privacyPolicyUrl(getLocale())).catch(() =>
      appAlert(t('chats.action_failed_title'), t('chats.action_failed_body')),
    );
  };

  const kind = changed ? 'changed' : user ? 'known' : 'new';
  return (
    <Animated.View
      exiting={FadeOut.duration(220)}
      style={[StyleSheet.absoluteFill, { backgroundColor: colors.background }]}
      accessibilityViewIsModal
    >
      {reading ? (
        <TermsReader onBack={() => setReading(false)} />
      ) : (
        <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
          <ScreenBackdrop />
          <ScrollView contentContainerStyle={styles.page}>
            <Image source={LOGO} style={styles.logo} accessible={false} />
            <Text style={[styles.title, { color: colors.text }]} accessibilityRole="header">
              {t(`terms.title_${kind}`)}
            </Text>
            <Text style={[styles.lead, { color: colors.textSecondary }]}>{t(`terms.lead_${kind}`)}</Text>

            <View style={styles.points}>
              {POINTS.map(([icon, key]) => (
                <View key={key} style={styles.point}>
                  <View style={[styles.badge, { backgroundColor: withAlpha(colors.primary, 0.12) }]}>
                    <Ionicons name={icon} size={20} color={colors.primary} />
                  </View>
                  <View style={styles.pointText}>
                    <Text style={[styles.pointTitle, { color: colors.text }]}>{t(`terms.${key}_title`)}</Text>
                    <Text style={[styles.pointBody, { color: colors.textSecondary }]}>{t(`terms.${key}_body`)}</Text>
                  </View>
                </View>
              ))}
            </View>

            <View style={[styles.card, { backgroundColor: card, borderColor: colors.border }]}>
              <Document icon="document-text-outline" label={termsText(getLocale()).title} onPress={() => setReading(true)} />
              <View style={[styles.rule, { backgroundColor: colors.divider }]} />
              <Document icon="shield-checkmark-outline" label={t('settings.about_privacy')} onPress={openPolicy} />
            </View>
          </ScrollView>

          <View style={[styles.footer, { borderTopColor: colors.divider }]}>
            <Pressable
              onPress={() => setAgreed(!agreed)}
              style={styles.agree}
              accessibilityRole="checkbox"
              aria-checked={agreed}
              accessibilityLabel={t('terms.agree')}
            >
              <Ionicons
                name={agreed ? 'checkbox' : 'square-outline'}
                size={24}
                color={agreed ? colors.primary : colors.textSecondary}
              />
              <Text style={[styles.agreeText, { color: colors.text }]}>{t('terms.agree')}</Text>
            </Pressable>
            <PrimaryButton
              label={t('terms.accept')}
              disabled={!agreed}
              onPress={() => acceptTerms(user?.id ?? null)}
            />
            <Pressable onPress={refuse} style={styles.refuse} accessibilityRole="button" accessibilityLabel={t('terms.refuse')}>
              {({ pressed }) => (
                <Text style={[styles.refuseText, { color: colors.textSecondary }, pressed && styles.pressed]}>
                  {t('terms.refuse')}
                </Text>
              )}
            </Pressable>
          </View>
        </SafeAreaView>
      )}
    </Animated.View>
  );
}

function Document({
  icon,
  label,
  onPress,
}: {
  icon: ComponentProps<typeof Ionicons>['name'];
  label: string;
  onPress: () => void;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.document, pressed && { backgroundColor: colors.surfaceMuted }]}
      accessibilityRole="button"
      accessibilityLabel={label}
    >
      <Ionicons name={icon} size={20} color={colors.textSecondary} />
      <Text style={[styles.documentText, { color: colors.text }]}>{label}</Text>
      <Ionicons name="chevron-forward" size={18} color={colors.textSecondary} />
    </Pressable>
  );
}

const WIDTH = 520;

const styles = StyleSheet.create({
  safe: { flex: 1 },
  page: {
    flexGrow: 1,
    width: '100%',
    maxWidth: WIDTH,
    alignSelf: 'center',
    paddingHorizontal: Spacing.xl,
    paddingTop: Spacing.xl,
    paddingBottom: Spacing.xl,
  },
  logo: { width: 64, height: 64, borderRadius: Radii.lg },
  title: { ...Typography.h1, marginTop: Spacing.lg },
  lead: { ...Typography.callout, marginTop: Spacing.sm },
  points: { gap: Spacing.lg, marginTop: Spacing.xl },
  point: { flexDirection: 'row', gap: Spacing.md },
  badge: { width: 40, height: 40, borderRadius: Radii.pill, alignItems: 'center', justifyContent: 'center' },
  pointText: { flex: 1, gap: Spacing.xxs },
  pointTitle: { ...Typography.bodyStrong },
  pointBody: { ...Typography.callout },
  card: { borderWidth: StyleSheet.hairlineWidth, borderRadius: Radii.lg, overflow: 'hidden', marginTop: Spacing.xl },
  rule: { height: StyleSheet.hairlineWidth, marginLeft: Spacing.lg },
  document: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    minHeight: Sizes.control,
    paddingHorizontal: Spacing.lg,
  },
  documentText: { ...Typography.body, flex: 1 },
  footer: {
    width: '100%',
    maxWidth: WIDTH,
    alignSelf: 'center',
    paddingHorizontal: Spacing.xl,
    paddingTop: Spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  agree: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    minHeight: Sizes.control,
    marginBottom: Spacing.sm,
  },
  agreeText: { ...Typography.callout, flex: 1 },
  refuse: { minHeight: Sizes.hitTarget, alignItems: 'center', justifyContent: 'center' },
  refuseText: { ...Typography.bodyStrong },
  pressed: { opacity: 0.6 },
});
