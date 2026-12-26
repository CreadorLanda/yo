import * as Device from 'expo-device';
import { router } from 'expo-router';
import {
  Platform as RNPlatform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef, useState } from 'react';
import { KeyboardStickyView } from 'react-native-keyboard-controller';
import { SafeAreaView } from 'react-native-safe-area-context';

import { DRAG_AWAY } from '@/components/ui/keyboard-away';
import { PinPad } from '@/components/ui/pin-pad';
import { PrimaryButton } from '@/components/ui/primary-button';
import { StepHeader } from '@/components/ui/step-header';
import { Text, TextInput, type TextInputHandle } from '@/components/ui/text';
import { Radii, Spacing, Typography } from '@/constants/theme';
import {
  authEmailVerify,
  authPinVerify,
  authStart,
  authVerify,
  type ApiUser,
  type Platform,
  type Tokens,
  type VerificationResponse,
} from '@/data/api/auth';
import { appAlert } from '@/data/dialog-store';
import { enterApp } from '@/data/navigation';
import { ApiError } from '@/data/api/client';
import { showPhone, toE164 } from '@/data/phone-number';
import { me } from '@/data/api/users';
import { leftBehindBySomeoneElse, setSession, setUser } from '@/data/auth-store';
import { resetAllStores } from '@/data/reset';
import { recordTerms } from '@/data/terms-store';
import { ensureKeysPublished } from '@/data/crypto';
import { syncImports } from '@/data/imports-store';
import { notifyWelcome, registerPushWithServer } from '@/data/push';
import { useTheme } from '@/hooks/use-theme';
import { getInstallId } from '@/data/install-id';
import { t } from '@/i18n';
import { useRegistration } from '@/store/registration';
import { ScreenBackdrop } from '@/components/ui/screen-backdrop';

const OTP_LENGTH = 6;
const RESEND_SECONDS = 30;

function devicePlatform(): Platform {
  if (RNPlatform.OS === 'ios') return 'ios';
  if (RNPlatform.OS === 'android') return 'android';
  if (RNPlatform.OS === 'web') return 'web';
  return 'desktop';
}

export default function VerifyScreen() {
  const { data, set } = useRegistration();
  const [digits, setDigits] = useState<string[]>(() => {
    // If /auth/start returned a dev_code, pre-fill so the user can just confirm.
    if (data.otp && data.otp.length === OTP_LENGTH && /^\d+$/.test(data.otp)) {
      return data.otp.split('');
    }
    return Array(OTP_LENGTH).fill('');
  });
  const [secondsLeft, setSecondsLeft] = useState(RESEND_SECONDS);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // PIN-gated sign-in (#585): the SMS code was accepted but the server is
  // withholding the session until the account PIN verifies. No tokens exist
  // on this device yet — only this short-lived pending token, in memory.
  const [pinPending, setPinPending] = useState<{ token: string; pinLength?: number } | null>(null);
  const [pinError, setPinError] = useState<string | null>(null);
  const inputs = useRef<(TextInputHandle | null)[]>([]);
  const { colors, card } = useTheme();
  const e164 = toE164(data.phone) ?? '';

  useEffect(() => {
    if (secondsLeft <= 0) return;
    const id = setInterval(() => setSecondsLeft((s) => s - 1), 1000);
    return () => clearInterval(id);
  }, [secondsLeft]);

  const handleChange = (value: string, index: number) => {
    const clean = value.replace(/\D/g, '').slice(-1);
    setDigits((d) => {
      const next = [...d];
      next[index] = clean;
      return next;
    });
    if (clean && index < OTP_LENGTH - 1) inputs.current[index + 1]?.focus();
  };

  const handleKeyPress = (e: { nativeEvent: { key: string } }, index: number) => {
    if (e.nativeEvent.key === 'Backspace' && !digits[index] && index > 0) {
      inputs.current[index - 1]?.focus();
    }
  };

  const code = digits.join('');
  const isValid = code.length === OTP_LENGTH;

  /**
   * Everything that happens once a session exists — shared by the plain OTP
   * path and the PIN-completed path, so the two can never drift apart.
   */
  const completeLogin = async (
    user: ApiUser,
    tokens: Tokens,
    emailVerification?: VerificationResponse,
  ) => {
    // A session that ended by itself left its history here for the same person
    // to come back to. Somebody else signing in must not find it.
    if (await leftBehindBySomeoneElse(user.id)) await resetAllStores();
    await setSession(user, tokens, e164);
    // Accepted before there was an account to put it on.
    void recordTerms(user.id);

    if (emailVerification?.sent && data.email.trim()) {
      if (emailVerification.dev_code) {
        await authEmailVerify(emailVerification.dev_code);
        await setUser(await me());
      } else {
        router.push('/auth/email');
        return;
      }
    }

      // Publish keys and register for push the moment a session exists.
      //
      // Both used to run only from the root layout, on a launch that already
      // had a session — so someone who registered and went straight into the
      // app had neither. The consequences were silent and asymmetric: nobody
      // could message them (their key bundle did not exist, so the sender's
      // encryption was refused with "this person has not set up encryption"),
      // and no notification ever arrived. The database showed it plainly —
      // an account with 0 keys and 0 push devices.
      //
      // Not awaited: neither is needed for the next screen, and a slow
      // network must not hold someone on the verification step.
      ensureKeysPublished().catch(() => {});
      // Registered first, then a local notification to prove this phone can
      // show one at all. Push has three halves that fail independently and
      // silently; this narrows which.
      registerPushWithServer()
        .then(() => notifyWelcome(user.display_name || undefined))
        .catch(() => {});

      // Returning users land straight in the app. The backend marks a fresh
      // account with an empty display_name + a `u<hash>` placeholder username
      // — so a non-empty display_name is a reliable "already onboarded" flag.
      if (user.display_name.trim().length > 0) {
        enterApp();
        void syncImports();
        return;
      }
      // Seed the registration store so the profile/username steps can prefill.
      set('username', user.username);
      set('displayName', user.display_name);
      router.push('/auth/profile');
  };

  const handleContinue = async () => {
    set('otp', code);
    setError(null);
    setBusy(true);
    try {
      const res = await authVerify({
        phone: e164,
        code,
        // The model, so Active sessions can say which phone this is; the
        // literal "mobile" told the person nothing (#653).
        device: Device.modelName?.trim() || 'mobile',
        // Without this the server cannot tell this phone from a new one and
        // registers another device row on every sign-in.
        device_key: await getInstallId(),
        platform: devicePlatform(),
        email: data.email.trim() || undefined,
      });
      // Defensive gate (#585): only branch when the server actually asks.
      // A server that returns plain tokens — today's behaviour — lands
      // exactly where it always did. With `pin_required` set there is no
      // session yet, so nothing is stored until the PIN step completes.
      if (res.pin_required) {
        if (!res.pin_pending_token) {
          setError(t('account_pin.pending_missing'));
          return;
        }
        setPinPending({ token: res.pin_pending_token });
        return;
      }
      if (!res.tokens) {
        setError(t('auth.verify.failed'));
        return;
      }
      await completeLogin(res.user as ApiUser, res.tokens, res.email_verification);
    } catch (err) {
      if (err instanceof ApiError && (err.code === 'invalid_code' || err.code === 'code_expired')) {
        setError(t('auth.verify.invalid'));
      } else {
        setError(t('auth.verify.failed'));
      }
    } finally {
      setBusy(false);
    }
  };

  const handlePinSubmit = async (pin: string) => {
    if (!pinPending) return;
    setPinError(null);
    try {
      const res = await authPinVerify(pinPending.token, pin);
      setPinPending(null);
      await completeLogin(res.user as ApiUser, res.tokens, res.email_verification);
    } catch (err) {
      // The pad clears and shakes on the error changing; rethrowing would
      // shake it a second time from inside the pad.
      if (err instanceof ApiError && err.code === 'invalid_pin') {
        setPinError(t('account_pin.login_wrong'));
      } else if (
        err instanceof ApiError &&
        (err.code === 'rate_limited' || err.code === 'pin_locked')
      ) {
        setPinError(t('auth.phone.rate_limited'));
      } else {
        setPinError(t('account_pin.login_failed'));
      }
    }
  };

  const handlePinForgot = () => {
    // No session exists yet on this device, so the in-settings reset (SMS
    // re-auth) cannot run from here. Say what the paths are, honestly.
    appAlert(t('account_pin.forgot_title'), t('account_pin.forgot_body'));
  };

  const handleResend = async () => {
    try {
      const res = await authStart(e164);
      if (res.dev_code) set('otp', res.dev_code);
    } catch {
      /* silent — the timer reset still gives feedback */
    }
    setSecondsLeft(RESEND_SECONDS);
    setDigits(Array(OTP_LENGTH).fill(''));
    inputs.current[0]?.focus();
  };

  if (pinPending) {
    return (
      <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]} edges={['top', 'bottom']}>
        <ScreenBackdrop />
        <StatusBar style="dark" />
        <View style={styles.pinBody}>
          <PinPad
            title={t('account_pin.login_title')}
            subtitle={t('account_pin.login_subtitle')}
            onSubmit={handlePinSubmit}
            onCancel={() => {
              setPinPending(null);
              setPinError(null);
            }}
            onForgot={handlePinForgot}
            error={pinError}
            expectedLength={pinPending.pinLength}
          />
        </View>
      </SafeAreaView>
    );
  }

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
          step={2}
          total={6}
          title={t('auth.verify.title')}
          subtitle={t('auth.verify.subtitle', {
            phone: showPhone(data.phone),
          })}
        />

        <View style={styles.body}>
          <View style={styles.otpRow}>
            {digits.map((d, i) => (
              <TextInput
                key={i}
                ref={(el) => {
                  inputs.current[i] = el;
                }}
                value={d}
                onChangeText={(v) => handleChange(v, i)}
                onKeyPress={(e) => handleKeyPress(e, i)}
                keyboardType="number-pad"
                maxLength={1}
                style={[
                  styles.otpCell,
                  { borderColor: colors.border, backgroundColor: card, color: colors.text },
                  !!d && { borderColor: colors.primary, backgroundColor: colors.surfaceMuted },
                ]}
                selectTextOnFocus
              />
            ))}
          </View>

          {secondsLeft > 0 ? (
            <Text style={[styles.timer, { color: colors.textMuted }]}>
              {t('auth.verify.resend_in', { seconds: secondsLeft })}
            </Text>
          ) : (
            <Pressable onPress={handleResend} hitSlop={8}>
              <Text style={[styles.resend, { color: colors.primary }]}>
                {t('auth.verify.resend')}
              </Text>
            </Pressable>
          )}

          {error ? <Text style={[styles.timer, { color: colors.danger }]}>{error}</Text> : null}
        </View>
      </ScrollView>

      <KeyboardStickyView offset={{ closed: 0, opened: 0 }}>
        <View style={styles.footer}>
          <PrimaryButton
            label={busy ? t('auth.verifying') : t('auth.verify.cta')}
            onPress={handleContinue}
            disabled={!isValid || busy}
          />
        </View>
      </KeyboardStickyView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  flex: { flex: 1 },
  scroll: { flexGrow: 1 },
  body: {
    flex: 1,
    paddingHorizontal: Spacing.xl,
    gap: Spacing.xl,
    alignItems: 'center',
  },
  otpRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
    justifyContent: 'center',
  },
  otpCell: {
    width: 48,
    height: 56,
    borderRadius: Radii.md,
    borderWidth: 1,
    textAlign: 'center',
    ...Typography.h2,
    fontVariant: ['tabular-nums'],
  },
  timer: { ...Typography.caption },
  resend: { ...Typography.bodyStrong },
  pinBody: { flex: 1, paddingHorizontal: Spacing.xl, justifyContent: 'center' },
  footer: { paddingHorizontal: Spacing.xl, paddingBottom: Spacing.xl },
});
