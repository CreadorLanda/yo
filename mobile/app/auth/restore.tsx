import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import Ionicons from '@expo/vector-icons/Ionicons';

import { PinRecover } from '@/components/auth/pin-recover';
import { DRAG_AWAY } from '@/components/ui/keyboard-away';
import { PrimaryButton } from '@/components/ui/primary-button';
import { ScreenBackdrop } from '@/components/ui/screen-backdrop';
import { Text } from '@/components/ui/text';
import { Sizes, Spacing, Typography } from '@/constants/theme';
import { appAlert } from '@/data/dialog-store';
import { useTheme } from '@/hooks/use-theme';
import { t } from '@/i18n';

/**
 * The onboarding "Restore" screen (#585 §3–4): its own page, not a shortcut
 * into phone login.
 *
 * Three doors: sign in with the number, a forgotten account PIN, and a lost
 * number. The last is only words, and only true ones: without the number there
 * is no code, and no other way in has been built.
 */
type Stage = 'choice' | 'pin' | 'lost';

export default function RestoreScreen() {
  const { colors } = useTheme();
  const [stage, setStage] = useState<Stage>('choice');

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]} edges={['top', 'bottom']}>
      <ScreenBackdrop />
      <StatusBar style="dark" />

      <ScrollView keyboardDismissMode={DRAG_AWAY} style={styles.flex} contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <View style={styles.header}>
          <Pressable
            onPress={() => {
              if (stage !== 'choice') setStage('choice');
              else router.back();
            }}
            hitSlop={12}
            style={styles.backButton}
            accessibilityRole="button"
            accessibilityLabel={t('auth.back')}
          >
            <Ionicons name="chevron-back" size={24} color={colors.text} />
          </Pressable>
          <Text style={[styles.screenTitle, { color: colors.text }]}>{t('restore.title')}</Text>
          <Text style={[styles.screenSubtitle, { color: colors.textSecondary }]}>
            {t('restore.subtitle')}
          </Text>
        </View>

        {stage === 'choice' ? (
          <View style={styles.body}>
            <PrimaryButton
              label={t('restore.phone_action')}
              onPress={() => router.replace('/auth/phone')}
            />
            <Other label={t('restore.pin_action')} onPress={() => setStage('pin')} />
            <Other label={t('restore.lost_action')} onPress={() => setStage('lost')} />
          </View>
        ) : null}

        {stage === 'pin' ? (
          <View style={styles.body}>
            <PinRecover
              onCancel={() => setStage('choice')}
              onDone={() => {
                appAlert(t('account_pin.changed_title'), t('restore.pin_done'));
                router.replace('/auth/phone');
              }}
            />
          </View>
        ) : null}

        {stage === 'lost' ? (
          <View style={styles.body}>
            <Text style={[styles.heading, { color: colors.text }]}>{t('restore.lost_title')}</Text>
            {(['restore.lost_sim', 'restore.lost_session', 'restore.lost_none'] as const).map((key) => (
              <Text key={key} style={[styles.paragraph, { color: colors.textSecondary }]}>
                {t(key)}
              </Text>
            ))}
            <Other label={t('restore.create_new')} onPress={() => router.replace('/auth/phone')} />
          </View>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

function Other({ label, onPress }: { label: string; onPress: () => void }) {
  const { colors } = useTheme();
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.secondary, pressed && { opacity: 0.6 }]} accessibilityRole="button">
      <Text style={[styles.secondaryText, { color: colors.textSecondary }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  flex: { flex: 1 },
  scroll: { flexGrow: 1, paddingBottom: Spacing.xl },
  header: { paddingHorizontal: Spacing.xl, paddingTop: Spacing.sm, gap: Spacing.sm, paddingBottom: Spacing.xl },
  backButton: {
    width: 40,
    height: 40,
    marginLeft: -Spacing.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  screenTitle: { ...Typography.h1, marginTop: Spacing.md },
  screenSubtitle: { ...Typography.body },
  body: { paddingHorizontal: Spacing.xl, gap: Spacing.lg },
  heading: { ...Typography.h2 },
  paragraph: { ...Typography.body },
  secondary: {
    minHeight: Sizes.control,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryText: { ...Typography.bodyStrong },
});
