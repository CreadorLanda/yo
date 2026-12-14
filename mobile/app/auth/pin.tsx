import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { PinCreateFlow } from '@/components/ui/pin-create-flow';
import { ScreenBackdrop } from '@/components/ui/screen-backdrop';
import { StepHeader } from '@/components/ui/step-header';
import { Text } from '@/components/ui/text';
import { Sizes, Spacing, Typography } from '@/constants/theme';
import { authPinSet, authPinStatus, authReauthStart } from '@/data/api/auth';
import { getSessionPhone } from '@/data/auth-store';
import { appAlert, appPrompt } from '@/data/dialog-store';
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
    // Server requires proof of the account number for a first PIN: a fresh
    // SMS re-auth code (#585 §1). In dev the server returns dev_code and we
    // skip the prompt; in prod the person types the code just texted.
    const phone = await getSessionPhone();
    if (!phone) {
      appAlert(t('account_pin.create_failed_title'), t('account_pin.create_failed_body'));
      throw new Error('pin_create_failed');
    }
    setBusy(true);
    try {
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

      <View style={styles.body}>
        {statusChecked ? (
          <PinCreateFlow
            title={t('account_pin.create_title')}
            subtitle={t('account_pin.create_subtitle')}
            onSubmit={handleCreate}
            busy={busy}
          />
        ) : (
          <Text style={[styles.checking, { color: colors.textMuted }]}>
            {t('account_pin.status_loading')}
          </Text>
        )}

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
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  body: {
    flex: 1,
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
