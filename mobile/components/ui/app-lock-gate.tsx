import Ionicons from '@expo/vector-icons/Ionicons';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { Modal, Platform, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { FullWindowOverlay } from 'react-native-screens';

import { PinPad } from '@/components/ui/pin-pad';
import { PrimaryButton } from '@/components/ui/primary-button';
import { Text } from '@/components/ui/text';
import { Radii, Spacing, Typography } from '@/constants/theme';
import {
  deviceLock,
  unlockWithAppCode,
  unlockWithDeviceAuthentication,
  useAppLockPrefs,
  useAppLocked,
} from '@/data/app-lock';
import { canUseDeviceAuthentication, type DeviceLock } from '@/data/app-lock-policy';
import { useIncomingCall } from '@/data/incoming-call';
import { hasLockCode, LOCK_CODE_MIN_LENGTH } from '@/data/chat-lock';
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
 * declined or fails, a button asks again, and the code is there for whoever
 * made one; it is never a dead end.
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
  /** Null until it is known: a pad for a code that was never made would let nobody in. */
  const [ways, setWays] = useState<{ code: boolean; phone: DeviceLock } | null>(null);
  // Offer the prompt once per lock, not on every re-render: `authenticateAsync`
  // queues, so a second call stacks a second system sheet behind the first.
  const askedRef = useRef(false);

  const tryDeviceAuthentication = useCallback(async () => {
    if (!canUseDeviceAuthentication(prefs)) return;
    await unlockWithDeviceAuthentication(t('app_lock.biometric_prompt'));
  }, [prefs]);

  useEffect(() => {
    if (!locked) return;
    let here = true;
    void Promise.all([hasLockCode(), deviceLock()]).then(([code, phone]) => here && setWays({ code, phone }));
    return () => {
      here = false;
    };
  }, [locked]);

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

  const byPhone = canUseDeviceAuthentication(prefs);
  const what = t(`app_lock.with_${!ways || ways.phone === 'none' ? 'passcode' : ways.phone}`);
  return (
    <Over>
      <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]}>
        <View style={styles.body}>
          <View style={[styles.badge, { backgroundColor: colors.surfaceMuted }]}>
            <Ionicons name="lock-closed" size={34} color={colors.primary} />
          </View>

          <Text style={[styles.title, { color: colors.text }]}>{t('app_lock.title')}</Text>
          <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
            {t(ways?.code ? 'app_lock.subtitle' : 'app_lock.subtitle_device')}
          </Text>

          {byPhone && ways ? (
            <View style={styles.wide}>
              <PrimaryButton label={t('app_lock.unlock_with', { what })} onPress={() => void tryDeviceAuthentication()} />
            </View>
          ) : null}
          {ways?.code ? <PinPad
            title={t('app_lock.title')}
            onSubmit={submit}
            minLength={LOCK_CODE_MIN_LENGTH}
            error={wrong ? t('app_lock.wrong') : null}
          /> : null}
        </View>
      </SafeAreaView>
    </Over>
  );
}

/**
 * Over everything, and not only over the pages: a sheet, a photo or a banner is in a window of its own, and one that was
 * open when the app locked would stay in front of the lock. A call that rings is still answered from there.
 */
function Over({ children }: { children: ReactNode }) {
  const ringing = useIncomingCall() !== null;
  if (Platform.OS === 'ios' && !ringing) return <FullWindowOverlay><View style={styles.fill}>{children}</View></FullWindowOverlay>;
  if (Platform.OS === 'android' && !ringing) {
    return (
      // The way back of the phone does nothing here: without this it would move the pages underneath.
      <Modal visible animationType="none" statusBarTranslucent navigationBarTranslucent onRequestClose={() => {}}>
        <View style={styles.fill}>{children}</View>
      </Modal>
    );
  }
  return <View style={StyleSheet.absoluteFill}>{children}</View>;
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  wide: { alignSelf: 'stretch', marginVertical: Spacing.sm },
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
