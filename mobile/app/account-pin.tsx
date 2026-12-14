import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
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
  authPinResetSms,
  authPinSet,
  authPinStatus,
  authReauthStart,
} from '@/data/api/auth';
import { ApiError } from '@/data/api/client';
import { appAlert, appPrompt } from '@/data/dialog-store';
import { getSessionPhone } from '@/data/auth-store';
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
  | 'forgot-sms';

export default function AccountPinScreen() {
  const { colors } = useTheme();
  const [pinSet, setPinSet] = useState<boolean | null>(null);
  const [pinSetAt, setPinSetAt] = useState<string | undefined>(undefined);
  const [stage, setStage] = useState<Stage>('menu');
  const [currentPin, setCurrentPin] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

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
      await withReauth(async (code) => {
        await authPinSet(pin, code);
        appAlert(t('account_pin.created_title'), t('account_pin.created_body'));
        await load();
        setStage('menu');
      });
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

  // Forgotten PIN while signed in: fresh SMS re-auth installs a new PIN
  // without the current one and keeps this session (#585 §3). The email
  // reset (signed-out) revokes every session server-side instead.
  const forgotPin = async (newPin: string) => {
    setBusy(true);
    try {
      await withReauth(async (code) => {
        await authPinResetSms(newPin, code);
        appAlert(t('account_pin.changed_title'), t('account_pin.changed_body'));
        await load();
        setStage('menu');
      });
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

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]}>
      <ScreenBackdrop />
      <StatusBar style="dark" />
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <Text style={[styles.title, { color: colors.text }]}>{t('account_pin.create_title')}</Text>
        <Text style={[styles.status, { color: colors.textSecondary }]}>{statusLine}</Text>
        {!pinSet ? (
          <Text style={[styles.hint, { color: colors.textMuted }]}>{t('account_pin.none_hint')}</Text>
        ) : null}

        {stage === 'menu' ? (
          <View style={styles.actions}>
            {pinSet === false ? (
              <PrimaryButton label={t('account_pin.create_action')} onPress={() => setStage('create')} />
            ) : null}
            {pinSet ? (
              <>
                <PrimaryButton label={t('account_pin.change_action')} onPress={() => setStage('change-current')} />
                <PrimaryButton label={t('account_pin.remove_action')} onPress={() => setStage('remove-current')} />
              </>
            ) : null}
            <PrimaryButton label={t('account_pin.forgot_action')} onPress={() => setStage('forgot-sms')} />
          </View>
        ) : null}

        {stage === 'create' ? (
          <PinCreateFlow onSubmit={createPin} onCancel={() => setStage('menu')} busy={busy} />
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

        {stage === 'forgot-sms' ? (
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
  scroll: { paddingHorizontal: Spacing.xl, paddingVertical: Spacing.xl, gap: Spacing.lg },
  title: { ...Typography.h1 },
  status: { ...Typography.bodyStrong },
  hint: { ...Typography.caption },
  actions: { gap: Spacing.md },
});
