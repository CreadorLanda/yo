import Ionicons from '@expo/vector-icons/Ionicons';
import * as Linking from 'expo-linking';
import { StatusBar } from 'expo-status-bar';
import * as Notifications from 'expo-notifications';
import { useEffect, useState } from 'react';
import { AppState, Pressable, StyleSheet, Switch, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { PrimaryButton } from '@/components/ui/primary-button';
import { StepHeader } from '@/components/ui/step-header';
import { Text } from '@/components/ui/text';
import { Radii, Spacing, Typography } from '@/constants/theme';
import { appAlert } from '@/data/dialog-store';
import { enterApp } from '@/data/navigation';
import { apiSaveOnboardingChoices, patchNotifPrefs } from '@/data/api/notifications';
import { choicesWereMade } from '@/data/old-choices';
import { registerPushWithServer } from '@/data/push';
import { endSignup, useSignupStep } from '@/data/signup';
import { useTheme } from '@/hooks/use-theme';
import { t } from '@/i18n';
import { useRegistration } from '@/store/registration';
import { ScreenBackdrop } from '@/components/ui/screen-backdrop';

type Toggle = {
  key: 'contacts' | 'notifications';
  icon: keyof typeof Ionicons.glyphMap;
  titleKey: string;
  subtitleKey: string;
};

const TOGGLES: Toggle[] = [
  {
    key: 'contacts',
    icon: 'people',
    titleKey: 'auth.permissions.contacts_title',
    subtitleKey: 'auth.permissions.contacts_subtitle',
  },
  {
    key: 'notifications',
    icon: 'notifications',
    titleKey: 'auth.permissions.notifications_title',
    subtitleKey: 'auth.permissions.notifications_subtitle',
  },
];

export default function PermissionsScreen() {
  const { reset } = useRegistration();
  // Both on until somebody says no (#813). They came off, and whoever just went on
  // was not found by anybody and heard of no message, having asked for both before.
  const [contacts, setContacts] = useState(true);
  /** What they said here about the notifications, once they did. */
  const [said, setSaid] = useState<boolean | null>(null);
  /** What the phone answered when it was asked, right after the code. */
  const [phoneAllows, setPhoneAllows] = useState(true);
  const notifications = said ?? phoneAllows;
  useSignupStep('permissions');
  useEffect(() => {
    const look = () =>
      void Notifications.getPermissionsAsync()
        .then((p) => setPhoneAllows(p.status !== 'denied'))
        .catch(() => {});
    look();
    // They may come back from the settings of the phone, where they allowed it.
    const back = AppState.addEventListener('change', (s) => s === 'active' && look());
    return () => back.remove();
  }, []);
  const [busy, setBusy] = useState(false);
  const { colors, card } = useTheme();

  const handleFinish = async () => {
    if (busy) return;
    setBusy(true);
    try {
      if (said !== false) {
        // The switches below keep what was chosen, not whether a token came. One
        // that fails to come now comes the next time the app opens, and with the
        // switches off by then calls would never ring again (#810).
        await registerPushWithServer().catch(() => null);
      }
      // Left off, the phone still keeps the place it was given after the code:
      // it is also what rings it for a call (#810), and the switches below
      // already hold the messages back.
      await apiSaveOnboardingChoices({
        contacts_visible: contacts,
      });
      // Not the calls: this switch speaks of messages. It used to take the calls
      // with it, and whoever just went on never heard a call outside the app (#810).
      // Off because the phone says no is not an answer to us: nothing arrives all
      // the same, and it does as soon as they allow it in the phone.
      const wants = said !== false;
      await patchNotifPrefs({
        messages: wants,
        groups: wants,
        stories: wants,
      });
      await choicesWereMade();
      await endSignup();
      // Last step of onboarding — clear the wizard state before entering the app.
      reset();
      enterApp();
    } catch {
      appAlert(t('auth.permissions.save_failed_title'), t('auth.permissions.save_failed_body'));
    } finally {
      setBusy(false);
    }
  };

  const turnNotifications = async (on: boolean) => {
    setSaid(on);
    if (!on || phoneAllows) return;
    // Refused before: this phone does not ask twice, and only its settings undo it.
    const now = await Notifications.requestPermissionsAsync().catch(() => null);
    if (now?.status === 'granted') setPhoneAllows(true);
    else {
      setSaid(null);
      appAlert(t('auth.permissions.phone_refuses_title'), t('auth.permissions.phone_refuses_body'), [
        { text: t('common.cancel'), style: 'cancel' },
        { text: t('auth.permissions.phone_settings'), onPress: () => void Linking.openSettings() },
      ]);
    }
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]} edges={['top', 'bottom']}>
      <ScreenBackdrop />
      <StatusBar style="dark" />

      <StepHeader
        step={6}
        total={6}
        title={t('auth.permissions.title')}
        subtitle={t('auth.permissions.subtitle')}
      />

      <View style={styles.body}>
        {TOGGLES.map((item) => {
          const value = item.key === 'contacts' ? contacts : notifications;
          const onChange = item.key === 'contacts' ? setContacts : (on: boolean) => void turnNotifications(on);
          return (
            <Pressable
              key={item.key}
              onPress={() => onChange(!value)}
              style={[styles.row, { backgroundColor: card, borderColor: colors.border }]}
              accessibilityRole="switch"
              accessibilityState={{ checked: value }}
            >
              <View style={[styles.icon, { backgroundColor: colors.surfaceMuted }]}>
                <Ionicons name={item.icon} size={20} color={colors.primary} />
              </View>
              <View style={styles.text}>
                <Text style={[styles.title, { color: colors.text }]}>{t(item.titleKey)}</Text>
                <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
                  {t(item.subtitleKey)}
                </Text>
              </View>
              <Switch
                value={value}
                onValueChange={onChange}
                trackColor={{ false: colors.divider, true: colors.primary }}
                thumbColor={value ? colors.primary : colors.surface}
                ios_backgroundColor={colors.divider}
              />
            </Pressable>
          );
        })}

        <View style={styles.notice}>
          <Ionicons name="lock-closed" size={16} color={colors.success} />
          <Text style={[styles.noticeText, { color: colors.textSecondary }]}>
            {t('auth.permissions.e2e_notice')}
          </Text>
        </View>
      </View>

      <View style={styles.footer}>
        <PrimaryButton label={busy ? t('auth.saving') : t('auth.permissions.cta')} onPress={handleFinish} disabled={busy} />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  body: { flex: 1, paddingHorizontal: Spacing.xl, gap: Spacing.md },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    borderRadius: Radii.lg,
    padding: Spacing.lg,
    borderWidth: 1,
  },
  icon: {
    width: 36,
    height: 36,
    borderRadius: Radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: { flex: 1 },
  title: { ...Typography.bodyStrong },
  subtitle: { ...Typography.caption, marginTop: 2 },
  notice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    padding: Spacing.md,
  },
  noticeText: { ...Typography.caption, flex: 1 },
  footer: { paddingHorizontal: Spacing.xl, paddingBottom: Spacing.xl },
});
