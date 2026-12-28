import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { PinCreateFlow } from '@/components/ui/pin-create-flow';
import { ScreenBackdrop } from '@/components/ui/screen-backdrop';
import { StepHeader } from '@/components/ui/step-header';
import { Text } from '@/components/ui/text';
import { Sizes, Spacing, Typography } from '@/constants/theme';
import { authPinSet, authPinStatus, authReauthStart } from '@/data/api/auth';
import { ApiError } from '@/data/api/client';
import { getSessionPhone } from '@/data/auth-store';
import { appAlert, appPrompt } from '@/data/dialog-store';
import { useSignupStep } from '@/data/signup';
import { useTheme } from '@/hooks/use-theme';
import { t } from '@/i18n';

/**
 * "Create your account PIN" — right after the profile step (#585 §1).
 *
 * Skipping is a first-class answer, not a failure: "Not now" proceeds to
 * the username step exactly as registration did before this screen existed.
 * The screen itself only steps aside early when the server positively says
 * a PIN is already set; a status endpoint that has not shipped yet cannot
 * strand sign-up, because creation then simply fails with a skip on offer.
 */
export default function AccountPinSetupScreen() {
  const { colors } = useTheme();
  const [busy, setBusy] = useState(false);
  const [statusChecked, setStatusChecked] = useState(false);
  const navigatedRef = useRef(false);
  useSignupStep('pin');

  const goNext = () => {
    if (navigatedRef.current) return;
    navigatedRef.current = true;
    router.replace('/auth/username');
  };

  useEffect(() => {
    let alive = true;
    authPinStatus()
      .then((status) => {
        if (!alive) return;
        setStatusChecked(true);
        if (status.pinSet) goNext();
      })
      .catch(() => {
        // Unknown status: show the prompt. Registration must never depend
        // on this endpoint existing.
        if (alive) setStatusChecked(true);
      });
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleCreate = async (pin: string) => {
    setBusy(true);
    try {
      // Fresh OTP session (<10 min): the server accepts the PIN with no
      // second SMS (#585 review answer 1). Older sessions get
      // reauthentication_required and fall through to the SMS code prompt.
      try {
        await authPinSet(pin);
        appAlert(t('account_pin.created_title'), t('account_pin.created_body'));
        goNext();
        return;
      } catch (e) {
        if (!(e instanceof ApiError) || e.code !== 'reauthentication_required') throw e;
      }
      const phone = await getSessionPhone();
      if (!phone) throw new Error('pin_create_failed');
      const res = await authReauthStart(phone);
      const submit = async (reauthCode: string) => {
        await authPinSet(pin, reauthCode);
        appAlert(t('account_pin.created_title'), t('account_pin.created_body'));
        goNext();
      };
      if (res.dev_code) {
        await submit(res.dev_code);
      } else {
        appPrompt(t('account_pin.reauth_title'), {
          message: t('account_pin.reauth_hint'),
          placeholder: '000000',
          secure: true,
          keyboard: 'number-pad',
          cancelLabel: t('common.cancel'),
          submitLabel: t('common.confirm'),
          onSubmit: async (value) => {
            const code = value.trim();
            if (!/^\d{6}$/.test(code)) return false;
            try {
              await submit(code);
              return true;
            } catch {
              return false;
            }
          },
        });
      }
    } catch {
      appAlert(t('account_pin.create_failed_title'), t('account_pin.create_failed_body'));
      throw new Error('pin_create_failed');
    } finally {
      setBusy(false);
    }
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]} edges={['top', 'bottom']}>
      <ScreenBackdrop />
      <StatusBar style="dark" />

      <StepHeader
        step={4}
        total={6}
        title={t('account_pin.create_title')}
        subtitle={t('account_pin.skip_warning')}
      />

      {/* On a short screen the pad is taller than what is left. "Not now" is under it, always in sight. */}
      <ScrollView contentContainerStyle={styles.body} alwaysBounceVertical={false} keyboardShouldPersistTaps="handled">
        {statusChecked ? (
          <PinCreateFlow
            title=""
            subtitle={t('account_pin.create_subtitle')}
            onSubmit={handleCreate}
            busy={busy}
          />
        ) : (
          <Text style={[styles.checking, { color: colors.textMuted }]}>
            {t('account_pin.status_loading')}
          </Text>
        )}
      </ScrollView>
      <Pressable
        onPress={goNext}
        disabled={busy}
        style={({ pressed }) => [styles.skip, pressed && { opacity: 0.6 }]}
        accessibilityRole="button"
        accessibilityLabel={t('account_pin.skip_now')}
      >
        <Text style={[styles.skipText, { color: colors.textSecondary }]}>
          {t('account_pin.skip_now')}
        </Text>
      </Pressable>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  body: {
    flexGrow: 1,
    paddingVertical: Spacing.lg,
    paddingHorizontal: Spacing.xl,
    gap: Spacing.xl,
    justifyContent: 'center',
  },
  checking: { ...Typography.caption, textAlign: 'center' },
  skip: {
    minHeight: Sizes.control,
    alignItems: 'center',
    justifyContent: 'center',
  },
  skipText: { ...Typography.bodyStrong },
});
