import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { KeyboardStickyView } from 'react-native-keyboard-controller';
import { SafeAreaView } from 'react-native-safe-area-context';

import { DRAG_AWAY } from '@/components/ui/keyboard-away';
import { PhoneField } from '@/components/ui/phone-field';
import { PrimaryButton } from '@/components/ui/primary-button';
import { ScreenBackdrop } from '@/components/ui/screen-backdrop';
import { Text } from '@/components/ui/text';
import { Spacing, Typography } from '@/constants/theme';
import { authPhoneChangeConfirm, authPhoneChangeStart } from '@/data/api/auth';
import { clearSession, getSessionPhone } from '@/data/auth-store';
import { askCode, reauthenticate } from '@/data/credential-code';
import { homeCountry } from '@/data/home-country';
import { leaveToOnboarding } from '@/data/navigation';
import { readPhone, toE164, type PhoneEntry } from '@/data/phone-number';
import { resetAllStores } from '@/data/reset';
import { useTheme } from '@/hooks/use-theme';
import { t } from '@/i18n';

/** A new number for the account (Settings › Phone number): a code to the old one, then one to the new. */
export default function ChangePhoneScreen() {
  const { colors, isDark } = useTheme();
  const [current, setCurrent] = useState('');
  const [entry, setEntry] = useState<PhoneEntry>(() => ({ country: homeCountry(), number: '' }));
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    void getSessionPhone().then((phone) => {
      setCurrent(phone);
      // Most people who change number stay in their country.
      if (phone) setEntry((e) => (e.number ? e : { country: readPhone(phone, e.country).country, number: '' }));
    });
  }, []);

  const next = toE164(entry);
  const same = next !== null && next === current;

  const change = async () => {
    if (!next || same || busy) return;
    setBusy(true);
    await reauthenticate(current, async (reauthCode) => {
      const res = await authPhoneChangeStart(next, reauthCode);
      const confirm = async (code: string) => {
        await authPhoneChangeConfirm(code);
        await resetAllStores();
        await clearSession();
        leaveToOnboarding();
      };
      if (res.dev_code) await confirm(res.dev_code);
      else askCode(t('settings.phone_code_title'), t('settings.phone_code_hint'), confirm);
    });
    setBusy(false);
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]}>
      <ScreenBackdrop />
      <StatusBar style={isDark ? 'light' : 'dark'} />
      <View style={[styles.header, { borderBottomColor: colors.border }]}>
        <Pressable onPress={() => router.back()} hitSlop={12} accessibilityRole="button" accessibilityLabel={t('auth.back')}>
          <Ionicons name="chevron-back" size={26} color={colors.text} />
        </Pressable>
        <Text style={[styles.title, { color: colors.text }]} numberOfLines={1} accessibilityRole="header">
          {t('settings.phone_change_title')}
        </Text>
      </View>
      <ScrollView
        style={styles.fill}
        contentContainerStyle={styles.body}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode={DRAG_AWAY}
      >
        <Text style={[styles.words, { color: colors.textSecondary }]}>{t('settings.phone_change_body')}</Text>
        <PhoneField value={entry} onChange={setEntry} />
        {same ? <Text style={[styles.same, { color: colors.danger }]}>{t('settings.phone_same')}</Text> : null}
      </ScrollView>
      <KeyboardStickyView>
        <View style={styles.footer}>
          <PrimaryButton
            label={busy ? t('auth.sending') : t('common.continue')}
            onPress={() => void change()}
            disabled={!next || same || busy}
          />
        </View>
      </KeyboardStickyView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  fill: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  title: { ...Typography.h3, flex: 1 },
  body: { padding: Spacing.xl, gap: Spacing.lg },
  words: { ...Typography.body },
  same: { ...Typography.caption },
  footer: { paddingHorizontal: Spacing.xl, paddingVertical: Spacing.md },
});
