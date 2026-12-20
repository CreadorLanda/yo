import Ionicons from '@expo/vector-icons/Ionicons';
import { useCallback, useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { PinPad } from '@/components/ui/pin-pad';
import { Text } from '@/components/ui/text';
import { Radii, Spacing, Typography } from '@/constants/theme';
import {
  unlockWithAppCode,
  unlockWithDeviceAuthentication,
  useAppLockPrefs,
  useAppLocked,
} from '@/data/app-lock';
import { canUseDeviceAuthentication } from '@/data/app-lock-policy';
import { LOCK_CODE_MIN_LENGTH } from '@/data/chat-lock';
import { useCurrentUser } from '@/data/auth-store';
import { useTheme } from '@/hooks/use-theme';
import { t } from '@/i18n';

/**
 * The screen between a locked app and everything in it (#585 §5: shared
 * PinPad with the account PIN, but the two PINs stay separate).
 *
 * Rendered above the navigator rather than as a route, so there is no
 * transition to watch and no back gesture to slip past. While it is up the
 * tree underneath is still mounted — it is covered, not unmounted — which is
 * what makes unlocking instant instead of a cold start.
 *
 * Biometrics are offered the moment it appears, because on a phone with Face
 * ID the expected experience is that looking at it is enough. If that is
 * declined or fails, the code is right there; it is never a dead end.
 */
export function AppLockGate() {
  const { colors } = useTheme();
  const locked = useAppLocked();
  const prefs = useAppLockPrefs();
  /**
   * A signed-out app has nothing behind the lock, and standing between
   * somebody and the onboarding screen is a way to be locked out of an app
   * for good — the only place that can clear the code is settings, which is
   * on the far side of this gate.
   */
  const user = useCurrentUser();

  const [wrong, setWrong] = useState(false);
  // Offer the prompt once per lock, not on every re-render: `authenticateAsync`
  // queues, so a second call stacks a second system sheet behind the first.
  const askedRef = useRef(false);

  const tryDeviceAuthentication = useCallback(async () => {
    if (!canUseDeviceAuthentication(prefs)) return;
    await unlockWithDeviceAuthentication(t('app_lock.biometric_prompt'));
  }, [prefs.biometrics, prefs.devicePasscode]);

  useEffect(() => {
    if (!locked || !user) {
      askedRef.current = false;
      setWrong(false);
      return;
    }
    if (askedRef.current) return;
    askedRef.current = true;
    void tryDeviceAuthentication();
  }, [locked, user, tryDeviceAuthentication]);

  const submit = useCallback(async (value: string) => {
    const ok = await unlockWithAppCode(value);
    if (ok) {
      setWrong(false);
      return;
    }
    setWrong(true);
    throw new Error('wrong_code');
  }, []);

  if (!locked || !user) return null;

  return (
    <View style={StyleSheet.absoluteFill}>
      <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]}>
        <View style={styles.body}>
          <View style={[styles.badge, { backgroundColor: colors.surfaceMuted }]}>
            <Ionicons name="lock-closed" size={34} color={colors.primary} />
          </View>

          <Text style={[styles.title, { color: colors.text }]}>{t('app_lock.title')}</Text>
          <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
            {t('app_lock.subtitle')}
          </Text>

          <PinPad
            title={t('app_lock.title')}
            onSubmit={submit}
            minLength={LOCK_CODE_MIN_LENGTH}
            error={wrong ? t('app_lock.wrong') : null}
            onBiometric={
              canUseDeviceAuthentication(prefs) ? () => void tryDeviceAuthentication() : undefined
            }
          />
        </View>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  body: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: Spacing.xl,
    gap: Spacing.md,
  },
  badge: {
    width: 76,
    height: 76,
    borderRadius: Radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.sm,
  },
  title: { ...Typography.h2 },
  subtitle: { ...Typography.caption, textAlign: 'center' },
});
