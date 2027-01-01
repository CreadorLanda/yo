import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { KeyboardStickyView } from 'react-native-keyboard-controller';
import { SafeAreaView } from 'react-native-safe-area-context';

import { DRAG_AWAY } from '@/components/ui/keyboard-away';
import { PhoneField } from '@/components/ui/phone-field';
import { PrimaryButton } from '@/components/ui/primary-button';
import { StepHeader } from '@/components/ui/step-header';
import { TeamContactLink } from '@/components/ui/team-contact-link';
import { Text } from '@/components/ui/text';
import { TextField } from '@/components/ui/text-field';
import { Spacing, Typography } from '@/constants/theme';
import { authStart } from '@/data/api/auth';
import { getSessionPhone } from '@/data/auth-store';
import { appAlert } from '@/data/dialog-store';
import { hintOf, readPhone, toE164 } from '@/data/phone-number';
import { looksLikeEmail, signupError } from '@/data/signup-errors';
import { useTheme } from '@/hooks/use-theme';
import { t } from '@/i18n';
import { useRegistration } from '@/store/registration';
import { ScreenBackdrop } from '@/components/ui/screen-backdrop';

export default function PhoneScreen() {
  const { data, set } = useRegistration();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { colors } = useTheme();

  const e164 = toE164(data.phone);

  // A session that ended leaves its number here, and with the same number it is the same account. Whoever signs out takes it along.
  const now = useRef({ data, set });
  useEffect(() => {
    now.current = { data, set };
  });
  useEffect(() => {
    void getSessionPhone().then((was) => {
      const { data: it, set: put } = now.current;
      if (was && !it.phone.number) put('phone', readPhone(was, it.phone.country));
    });
  }, []);

  const handleContinue = async () => {
    if (!e164) return;
    // Another number is another account, and what the last one left on this phone goes with it. The country alone is enough
    // for that, and is easy to miss.
    const was = await getSessionPhone();
    if (was && was !== e164) {
      appAlert(t('auth.phone.other_title'), t('auth.phone.other_body', { was: hintOf(was), now: hintOf(e164) }), [
        { text: t('auth.phone.other_back'), onPress: () => set('phone', readPhone(was, data.phone.country)) },
        { text: t('auth.phone.other_go'), style: 'destructive', onPress: () => void send(e164) },
      ]);
      return;
    }
    await send(e164);
  };

  const send = async (e164: string) => {
    if (data.email && !looksLikeEmail(data.email)) {
      setError(t('auth.errors.email_invalid'));
      return;
    }
    setError(null);
    setBusy(true);
    try {
      const res = await authStart(e164);
      // In dev the server returns the OTP — auto-fill so verify is one step.
      if (res.dev_code) set('otp', res.dev_code);
      router.push('/auth/verify');
    } catch (err) {
      const { key, minutes } = signupError(err, 'auth.phone.send_failed');
      setError(t(key, { minutes: minutes ?? 0 }));
    } finally {
      setBusy(false);
    }
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]} edges={['top', 'bottom']}>
      <ScreenBackdrop />
      <StatusBar style="dark" />

      <ScrollView
        style={styles.flex}
        contentContainerStyle={styles.scroll}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode={DRAG_AWAY}
      >
        <StepHeader
          step={1}
          total={6}
          title={t('auth.phone.title')}
          subtitle={t('auth.phone.subtitle')}
        />

        <View style={styles.body}>
          <PhoneField value={data.phone} onChange={(phone) => set('phone', phone)} />
          <TextField
            label={t('auth.phone.email_label')}
            value={data.email}
            onChangeText={(value) => set('email', value.trim())}
            placeholder={t('auth.phone.email_placeholder')}
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
          />
          {error ? (
            <Text style={[styles.hint, { color: colors.danger }]}>{error}</Text>
          ) : null}
        </View>
      </ScrollView>

      <KeyboardStickyView offset={{ closed: 0, opened: 0 }}>
        <View style={styles.footer}>
          <PrimaryButton
            label={busy ? t('auth.sending') : t('auth.continue')}
            onPress={handleContinue}
            disabled={!e164 || busy}
          />
          <TeamContactLink />
        </View>
      </KeyboardStickyView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  flex: { flex: 1 },
  scroll: { flexGrow: 1 },
  body: { paddingHorizontal: Spacing.xl, gap: Spacing.lg },
  hint: { ...Typography.caption },
  footer: { paddingHorizontal: Spacing.xl, paddingBottom: Spacing.xl, paddingTop: Spacing.md },
});
