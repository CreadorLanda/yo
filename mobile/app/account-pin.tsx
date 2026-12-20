import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';

import { PinCreateFlow } from '@/components/ui/pin-create-flow';
import { PinPad } from '@/components/ui/pin-pad';
import { PrimaryButton } from '@/components/ui/primary-button';
import { ScreenBackdrop } from '@/components/ui/screen-backdrop';
import { Text } from '@/components/ui/text';
import { Radii, Spacing, Typography } from '@/constants/theme';
import {
  authPinChange,
  authPinRemove,
  authPinSet,
  authPinStatus,
  authPinReset,
  authReauthStart,
  authRecoverRequestEmail,
} from '@/data/api/auth';
import { ApiError } from '@/data/api/client';
import { appAlert, appPrompt } from '@/data/dialog-store';
import { clearSession, getSessionPhone } from '@/data/auth-store';
import { leaveToOnboarding } from '@/data/navigation';
import { resetAllStores } from '@/data/reset';
import { formatPinSetAt } from '@/data/pin-pad-policy';
import { getLocale, t } from '@/i18n';
import { useTheme } from '@/hooks/use-theme';

/**
 * Account PIN management (Definições › Privacidade › PIN da conta, #585 §1).
 * The account PIN lives only on the server (peppered Argon2id); this phone
 * never stores it or a hash of it. Distinct from the app-lock code.
 */
type Stage =
  | 'menu'
  | 'create'
  | 'change-current'
  | 'change-new'
  | 'remove-current'
  | 'forgot-email';

export default function AccountPinScreen() {
  const { colors, card, isDark } = useTheme();
  const [pinSet, setPinSet] = useState<boolean | null>(null);
  const [pinSetAt, setPinSetAt] = useState<string | undefined>(undefined);
  const [stage, setStage] = useState<Stage>('menu');
  const [currentPin, setCurrentPin] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const resetStash = useRef<{ email: string; code: string } | null>(null);

  const load = async () => {
    try {
      const s = await authPinStatus();
      setPinSet(s.pinSet);
      setPinSetAt(s.pinSetAt);
    } catch {
      setPinSet(null);
    }
  };

  useEffect(() => { void load(); }, []);

  const withReauth = async (onCode: (code: string) => Promise<void>) => {
    const phone = await getSessionPhone();
    if (!phone) {
      appAlert(t('settings.credential_failed_title'), t('settings.phone_unavailable'));
      return;
    }
    const res = await authReauthStart(phone);
    if (res.dev_code) {
      await onCode(res.dev_code);
      return;
    }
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
          await onCode(code);
          return true;
        } catch {
          return false;
        }
      },
    });
  };

  const createPin = async (pin: string) => {
    setBusy(true);
    try {
      // Fresh OTP sessions (<10 min) need no second SMS; older ones get
      // reauthentication_required and fall through to the SMS prompt.
      try {
        await authPinSet(pin);
      } catch (e) {
        if (e instanceof ApiError && e.code === 'reauthentication_required') {
          await withReauth(async (code) => {
            await authPinSet(pin, code);
          });
        } else {
          throw e;
        }
      }
      appAlert(t('account_pin.created_title'), t('account_pin.created_body'));
      await load();
      setStage('menu');
    } catch {
      throw new Error('create_failed');
    } finally {
      setBusy(false);
    }
  };

  const changePin = async (newPin: string) => {
    setBusy(true);
    try {
      await authPinChange(currentPin, newPin);
      appAlert(t('account_pin.changed_title'), t('account_pin.changed_body'));
      await load();
      setStage('menu');
    } catch (e) {
      setError(e instanceof ApiError && e.code === 'invalid_pin' ? t('account_pin.login_wrong') : t('account_pin.login_failed'));
      throw e;
    } finally {
      setBusy(false);
    }
  };

  const removePin = async (pin: string) => {
    appAlert(t('account_pin.remove_confirm_title'), t('account_pin.remove_confirm_body'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('account_pin.remove_confirm_action'),
        style: 'destructive',
        onPress: () => {
          void (async () => {
            setBusy(true);
            try {
              await withReauth(async (code) => {
                await authPinRemove(pin, code);
                appAlert(t('account_pin.removed_title'), t('account_pin.removed_body'));
                await load();
                setStage('menu');
              });
            } finally {
              setBusy(false);
            }
          })();
        },
      },
    ]);
  };

  // Forgotten PIN: reset via the verified email. The server revokes every
  // session on email reset (reviewer confirmed), so this device signs out
  // and the person signs back in with the new PIN. Without a verified
  // email the 7-day wait (separate PR) is the only honest path; say so.
  const startEmailReset = () => {
    appPrompt(t('account_pin.forgot_email_title'), {
      message: t('account_pin.forgot_email_body'),
      placeholder: 'you@example.com',
      cancelLabel: t('common.cancel'),
      submitLabel: t('common.continue'),
      onSubmit: async (value) => {
        const email = value.trim().toLowerCase();
        if (!email.includes('@')) return false;
        try {
          const res = await authRecoverRequestEmail(email);
          const proceed = (code: string) => {
            resetStash.current = { email, code };
            setStage('forgot-email');
          };
          if (res.dev_code) {
            proceed(res.dev_code);
          } else {
            appPrompt(t('settings.email_code_title'), {
              message: t('settings.email_code_hint'),
              placeholder: '000000',
              secure: true,
              keyboard: 'number-pad',
              cancelLabel: t('common.cancel'),
              submitLabel: t('common.confirm'),
              onSubmit: async (v) => {
                const c = v.trim();
                if (!/^\d{6}$/.test(c)) return false;
                proceed(c);
                return true;
              },
            });
          }
          return true;
        } catch {
          appAlert(t('account_pin.forgot_unavailable_title'), t('account_pin.forgot_unavailable_body'));
          return false;
        }
      },
    });
  };

  const forgotPin = async (newPin: string) => {
    const stash = resetStash.current;
    if (!stash) throw new Error('forgot_failed');
    setBusy(true);
    try {
      await authPinReset(stash.email, stash.code, newPin);
      // Server revoked every session (email reset); sign this device out.
      await resetAllStores();
      await clearSession();
      leaveToOnboarding();
    } catch {
      throw new Error('forgot_failed');
    } finally {
      setBusy(false);
    }
  };

  const statusLine =
    pinSet == null
      ? t('account_pin.status_unavailable')
      : pinSet
        ? pinSetAt
          ? t('account_pin.active_since', { date: formatPinSetAt(pinSetAt, getLocale()) })
          : t('account_pin.active_since_plain')
        : t('account_pin.none');

  // The header says where the person is, and only the pad below says what to
  // type: the create title used to stand both here and in the pad, and stayed
  // "Create" for someone changing or removing a PIN (#653).
  const headerTitle =
    stage === 'create'
      ? t('account_pin.create_action')
      : stage === 'change-current' || stage === 'change-new'
        ? t('account_pin.change_action')
        : stage === 'remove-current'
          ? t('account_pin.remove_action')
          : stage === 'forgot-email'
            ? t('account_pin.reset_title')
            : t('account_pin.title');

  // Back inside a step returns to the menu; on the menu it leaves the screen.
  const back = () => {
    if (stage !== 'menu') {
      setError(null);
      setStage('menu');
      return;
    }
    router.back();
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]}>
      <ScreenBackdrop />
      <StatusBar style={isDark ? 'light' : 'dark'} />
      <View style={[styles.header, { borderBottomColor: colors.border }]}>
        <Pressable onPress={back} hitSlop={12} accessibilityRole="button" accessibilityLabel={t('auth.back')}>
          <Ionicons name="chevron-back" size={26} color={colors.text} />
        </Pressable>
        <Text style={[styles.headerTitle, { color: colors.text }]} numberOfLines={1} accessibilityRole="header">
          {headerTitle}
        </Text>
      </View>
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        {stage === 'menu' ? (
          <>
            <View style={[styles.card, { backgroundColor: card, borderColor: colors.border }]}>
              <View style={styles.statusRow}>
                <Ionicons
                  name={pinSet ? 'shield-checkmark-outline' : 'shield-outline'}
                  size={22}
                  color={pinSet ? colors.success : colors.textSecondary}
                />
                <Text style={[styles.status, { color: colors.text }]}>{statusLine}</Text>
              </View>
              <Text style={[styles.hint, { color: colors.textSecondary }]}>
                {pinSet === false ? t('account_pin.none_hint') : t('account_pin.section_hint')}
              </Text>
            </View>

            <View style={styles.actions}>
              {pinSet === false ? (
                <PrimaryButton label={t('account_pin.create_action')} onPress={() => setStage('create')} />
              ) : null}
              {pinSet ? (
                <>
                  <PrimaryButton label={t('account_pin.change_action')} onPress={() => setStage('change-current')} />
                  <PrimaryButton
                    variant="danger"
                    label={t('account_pin.remove_action')}
                    onPress={() => setStage('remove-current')}
                  />
                  {/* Only someone with a PIN can forget it: a quiet link, not a third button. */}
                  <Pressable
                    onPress={() => startEmailReset()}
                    hitSlop={8}
                    style={styles.link}
                    accessibilityRole="button"
                  >
                    <Text style={[styles.linkText, { color: colors.primary }]}>{t('account_pin.forgot_action')}</Text>
                  </Pressable>
                </>
              ) : null}
            </View>
          </>
        ) : null}

        {stage === 'create' ? (
          <PinCreateFlow
            onSubmit={createPin}
            onCancel={() => setStage('menu')}
            busy={busy}
          />
        ) : null}

        {stage === 'change-current' ? (
          <PinPad
            title={t('account_pin.change_current_title')}
            error={error}
            onCancel={() => setStage('menu')}
            onSubmit={async (pin) => {
              setCurrentPin(pin);
              setStage('change-new');
            }}
          />
        ) : null}

        {stage === 'change-new' ? (
          <PinCreateFlow
            title={t('account_pin.change_new_title')}
            onSubmit={changePin}
            onCancel={() => setStage('menu')}
            busy={busy}
          />
        ) : null}

        {stage === 'remove-current' ? (
          <PinPad
            title={t('account_pin.remove_current_title')}
            error={error}
            onCancel={() => setStage('menu')}
            onSubmit={async (pin) => {
              await removePin(pin);
            }}
          />
        ) : null}

        {stage === 'forgot-email' ? (
          <PinCreateFlow
            title={t('account_pin.change_new_title')}
            onSubmit={forgotPin}
            onCancel={() => setStage('menu')}
            busy={busy}
          />
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  headerTitle: { ...Typography.h3, flex: 1 },
  // Room at the bottom so the pad's Continue button is never cut off.
  scroll: { paddingHorizontal: Spacing.xl, paddingTop: Spacing.lg, paddingBottom: Spacing.xxxl, gap: Spacing.lg },
  card: { borderWidth: StyleSheet.hairlineWidth, borderRadius: Radii.lg, padding: Spacing.lg, gap: Spacing.sm },
  statusRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  status: { ...Typography.bodyStrong, flex: 1 },
  hint: { ...Typography.caption },
  actions: { gap: Spacing.md },
  link: { alignSelf: 'center', paddingVertical: Spacing.sm },
  linkText: { ...Typography.bodyStrong },
});
