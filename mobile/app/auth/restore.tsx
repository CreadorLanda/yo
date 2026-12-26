import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { KeyboardStickyView } from 'react-native-keyboard-controller';
import { SafeAreaView } from 'react-native-safe-area-context';

import Ionicons from '@expo/vector-icons/Ionicons';

import { DRAG_AWAY } from '@/components/ui/keyboard-away';
import { PhoneField } from '@/components/ui/phone-field';
import { PrimaryButton } from '@/components/ui/primary-button';
import { ScreenBackdrop } from '@/components/ui/screen-backdrop';
import { Text } from '@/components/ui/text';
import { TextField } from '@/components/ui/text-field';
import { Sizes, Spacing, Typography } from '@/constants/theme';
import { authRecoverRequestEmail } from '@/data/api/auth';
import { appAlert } from '@/data/dialog-store';
import { homeCountry } from '@/data/home-country';
import { toE164, type PhoneEntry } from '@/data/phone-number';
import { useTheme } from '@/hooks/use-theme';
import { t } from '@/i18n';

/**
 * The onboarding "Restore" screen (#585 §3–4): its own page, not a shortcut
 * into phone login.
 *
 * Two doors: sign in with the number you still have, or "I lost my number".
 * The lost-number door ends on an honest note, not an invented flow: with
 * no server recovery shipped, this build cannot swap numbers by itself.
 * The email button calls POST /auth/recover/request-email { email },
 * which answers uniformly (no account enumeration). Nothing here mails, waits or swaps anything locally.
 */
type Stage = 'choice' | 'lost' | 'note';

export default function RestoreScreen() {
  const { colors } = useTheme();
  const [stage, setStage] = useState<Stage>('choice');
  const [oldNumber, setOldNumber] = useState<PhoneEntry>(() => ({ country: homeCountry(), number: '' }));
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);

  const canContinueLost = toE164(oldNumber) !== null;
  const canRequestEmail = canContinueLost && /.+@.+\..+/.test(email.trim());

  const requestEmailRecovery = async () => {
    if (!canRequestEmail || busy) return;
    setBusy(true);
    try {
      await authRecoverRequestEmail(email.trim());
      appAlert(t('restore.email_sent_title'), t('restore.email_sent_body'));
    } catch {
      appAlert(t('restore.email_unsupported_title'), t('restore.email_unsupported_body'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]} edges={['top', 'bottom']}>
      <ScreenBackdrop />
      <StatusBar style="dark" />

      <ScrollView keyboardDismissMode={DRAG_AWAY} style={styles.flex} contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <View style={styles.header}>
          <Pressable
            onPress={() => {
              if (stage === 'note') setStage('lost');
              else if (stage === 'lost') setStage('choice');
              else router.back();
            }}
            hitSlop={12}
            style={styles.backButton}
            accessibilityRole="button"
            accessibilityLabel={t('auth.back')}
          >
            <Ionicons name="chevron-back" size={24} color={colors.text} />
          </Pressable>
          <Text style={[styles.screenTitle, { color: colors.text }]}>{t('restore.title')}</Text>
          <Text style={[styles.screenSubtitle, { color: colors.textSecondary }]}>
            {t('restore.subtitle')}
          </Text>
        </View>

        {stage === 'choice' ? (
          <View style={styles.body}>
            <PrimaryButton
              label={t('restore.phone_action')}
              onPress={() => router.replace('/auth/phone')}
            />
            <Pressable
              onPress={() => setStage('lost')}
              style={({ pressed }) => [styles.secondary, pressed && { opacity: 0.6 }]}
              accessibilityRole="button"
              accessibilityLabel={t('restore.lost_action')}
            >
              <Text style={[styles.secondaryText, { color: colors.textSecondary }]}>
                {t('restore.lost_action')}
              </Text>
            </Pressable>
          </View>
        ) : null}

        {stage === 'lost' ? (
          <View style={styles.body}>
            <Text style={[styles.heading, { color: colors.text }]}>{t('restore.lost_title')}</Text>
            <Text style={[styles.paragraph, { color: colors.textSecondary }]}>
              {t('restore.lost_body')}
            </Text>
            <PhoneField label={t('restore.old_number_label')} value={oldNumber} onChange={setOldNumber} />
          </View>
        ) : null}

        {stage === 'note' ? (
          <View style={styles.body}>
            <Text style={[styles.heading, { color: colors.text }]}>{t('restore.note_title')}</Text>
            {(
              [
                'restore.note_email_pin',
                'restore.note_email_only',
                'restore.note_pin_only',
                'restore.note_session',
                'restore.note_none',
              ] as const
            ).map((key) => (
              <Text key={key} style={[styles.paragraph, { color: colors.textSecondary }]}>
                {'• '}
                {t(key)}
              </Text>
            ))}
            <TextField
              label={t('restore.email_label')}
              value={email}
              onChangeText={setEmail}
              placeholder={t('restore.email_placeholder')}
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
            />
            <PrimaryButton
              label={busy ? t('auth.sending') : t('restore.email_action')}
              onPress={() => void requestEmailRecovery()}
              disabled={!canRequestEmail || busy}
            />
            <Pressable
              onPress={() => router.replace('/auth/phone')}
              style={({ pressed }) => [styles.secondary, pressed && { opacity: 0.6 }]}
              accessibilityRole="button"
              accessibilityLabel={t('restore.create_new')}
            >
              <Text style={[styles.secondaryText, { color: colors.textSecondary }]}>
                {t('restore.create_new')}
              </Text>
            </Pressable>
          </View>
        ) : null}
      </ScrollView>

      {stage === 'lost' ? (
        <KeyboardStickyView offset={{ closed: 0, opened: 0 }}>
          <View style={styles.footer}>
            <PrimaryButton
              label={t('common.continue')}
              onPress={() => setStage('note')}
              disabled={!canContinueLost}
            />
          </View>
        </KeyboardStickyView>
      ) : null}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  flex: { flex: 1 },
  scroll: { flexGrow: 1, paddingBottom: Spacing.xl },
  header: { paddingHorizontal: Spacing.xl, paddingTop: Spacing.sm, gap: Spacing.sm, paddingBottom: Spacing.xl },
  backButton: {
    width: 40,
    height: 40,
    marginLeft: -Spacing.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  screenTitle: { ...Typography.h1, marginTop: Spacing.md },
  screenSubtitle: { ...Typography.body },
  body: { paddingHorizontal: Spacing.xl, gap: Spacing.lg },
  heading: { ...Typography.h2 },
  paragraph: { ...Typography.body },
  secondary: {
    minHeight: Sizes.control,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryText: { ...Typography.bodyStrong },
  footer: { paddingHorizontal: Spacing.xl, paddingBottom: Spacing.xl },
});
