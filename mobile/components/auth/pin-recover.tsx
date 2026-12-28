import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { PinCreateFlow } from '@/components/ui/pin-create-flow';
import { PrimaryButton } from '@/components/ui/primary-button';
import { Text } from '@/components/ui/text';
import { TextField } from '@/components/ui/text-field';
import { Sizes, Spacing, Typography } from '@/constants/theme';
import { authPinReset, authRecoverRequestEmail } from '@/data/api/auth';
import { looksLikeEmail, signupError } from '@/data/signup-errors';
import { useTheme } from '@/hooks/use-theme';
import { t } from '@/i18n';

/**
 * A forgotten account PIN, from the address to the new one, with or without a
 * session: the code used to have a place to be typed only in the settings, where
 * whoever has a new phone cannot get to (#813).
 *
 * The server does not say whether an address has an account, and neither does this.
 */
export function PinRecover({ onDone, onCancel }: { onDone: (pin: string) => void | Promise<void>; onCancel: () => void }) {
  const { colors } = useTheme();
  const [at, setAt] = useState<'email' | 'code' | 'pin'>('email');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | undefined>();
  const address = email.trim().toLowerCase();

  const say = (err: unknown) => {
    const { key, minutes } = signupError(err, 'auth.verify.failed');
    setError(t(key, { minutes: minutes ?? 0 }));
  };

  const send = async () => {
    setBusy(true);
    setError(undefined);
    try {
      const res = await authRecoverRequestEmail(address);
      setCode(res.dev_code ?? '');
      setAt('code');
    } catch (err) {
      say(err);
    } finally {
      setBusy(false);
    }
  };

  const save = async (pin: string) => {
    setBusy(true);
    try {
      await authPinReset(address, code, pin);
    } catch (err) {
      say(err);
      setAt('code');
      return;
    } finally {
      setBusy(false);
    }
    await onDone(pin);
  };

  if (at === 'pin') {
    return <PinCreateFlow title={t('account_pin.change_new_title')} onSubmit={save} onCancel={onCancel} busy={busy} />;
  }
  return (
    <View style={styles.body}>
      <Text style={[styles.title, { color: colors.text }]} accessibilityRole="header">
        {t('account_pin.reset_title')}
      </Text>
      <Text style={[styles.paragraph, { color: colors.textSecondary }]}>
        {at === 'email' ? t('account_pin.recover_body') : t('account_pin.recover_sent', { email: address })}
      </Text>
      {at === 'email' ? (
        <TextField
          key="email"
          label={t('restore.email_label')}
          value={email}
          onChangeText={setEmail}
          placeholder={t('restore.email_placeholder')}
          keyboardType="email-address"
          autoComplete="email"
          autoCapitalize="none"
          autoCorrect={false}
          error={error}
        />
      ) : (
        <TextField
          key="code"
          label={t('account_pin.recover_code')}
          value={code}
          onChangeText={(v) => setCode(v.replace(/\D/g, '').slice(0, 6))}
          placeholder="000000"
          keyboardType="number-pad"
          autoComplete="one-time-code"
          textContentType="oneTimeCode"
          error={error}
        />
      )}
      <PrimaryButton
        label={busy ? t('auth.sending') : t('common.continue')}
        disabled={busy || (at === 'email' ? !looksLikeEmail(address) : code.length !== 6)}
        onPress={() => {
          if (at === 'email') void send();
          else {
            setError(undefined);
            setAt('pin');
          }
        }}
      />
      {at === 'code' ? (
        <Second label={t('account_pin.recover_again')} onPress={() => { setError(undefined); setAt('email'); }} />
      ) : (
        <Text style={[styles.note, { color: colors.textSecondary }]}>{t('account_pin.recover_no_email')}</Text>
      )}
      <Second label={t('common.cancel')} onPress={onCancel} />
    </View>
  );
}

function Second({ label, onPress }: { label: string; onPress: () => void }) {
  const { colors } = useTheme();
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.second, pressed && styles.pressed]} accessibilityRole="button">
      <Text style={[styles.secondText, { color: colors.primary }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  body: { gap: Spacing.lg },
  title: { ...Typography.h2 },
  paragraph: { ...Typography.body },
  note: { ...Typography.caption },
  second: { minHeight: Sizes.control, alignItems: 'center', justifyContent: 'center' },
  pressed: { opacity: 0.6 },
  secondText: { ...Typography.bodyStrong },
});
