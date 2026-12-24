import Ionicons from '@expo/vector-icons/Ionicons';
import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { IdentityChoice } from '@/components/anon/identity-choice';
import { ScreenBackdrop } from '@/components/ui/screen-backdrop';
import { Text } from '@/components/ui/text';
import { Radii, Spacing, Typography } from '@/constants/theme';
import { ApiError } from '@/data/api/client';
import { acceptAnon, declineAnon, joinAnon } from '@/data/api/anon';
import { refreshAnon, useAnonConversations } from '@/data/anon-store';
import { appAlert } from '@/data/dialog-store';
import { useTheme } from '@/hooks/use-theme';
import { t } from '@/i18n';

/**
 * Join an anonymous group, by link (`token`) or by invitation (`id`). The
 * person chooses here, before anyone inside sees them, how they appear.
 */
export default function JoinAnonScreen() {
  const { colors, isDark } = useTheme();
  const { token, id, title } = useLocalSearchParams<{ token?: string; id?: string; title?: string }>();
  const [anonymous, setAnonymous] = useState(true);
  const [busy, setBusy] = useState(false);
  // An invitation taken before stays in the activity tab: it opens the group.
  const joined = useAnonConversations().conversations.some((c) => c.id === id && c.me.status !== 'invited');

  const join = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const c = id ? await acceptAnon(id, anonymous) : await joinAnon(token ?? '', anonymous);
      void refreshAnon();
      router.replace(`/anon/${c.id}`);
    } catch (e) {
      const banned = e instanceof ApiError && e.status === 403;
      appAlert(t('anon_conv.join_title'), banned ? t('anon_conv.banned') : t('anon_conv.join_failed'));
    } finally {
      setBusy(false);
    }
  };

  const decline = async () => {
    if (!id) return;
    await declineAnon(id).catch(() => {});
    void refreshAnon();
    router.back();
  };

  if (id && joined && !busy) return <Redirect href={`/anon/${id}`} />;

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]} edges={['top', 'bottom']}>
      <ScreenBackdrop />
      <StatusBar style={isDark ? 'light' : 'dark'} />
      <View style={[styles.header, { borderBottomColor: colors.border }]}>
        <Pressable
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/(tabs)'))}
          hitSlop={12}
          accessibilityRole="button"
          accessibilityLabel={t('common.back')}
        >
          <Ionicons name="chevron-back" size={26} color={colors.text} />
        </Pressable>
        <Text style={[styles.title, { color: colors.text }]} numberOfLines={1}>
          {id && title ? t('anon_conv.accept_title', { title }) : t('anon_conv.join_title')}
        </Text>
        <View style={{ width: 26 }} />
      </View>
      <ScrollView contentContainerStyle={styles.body}>
        <Text style={[styles.section, { color: colors.textSecondary }]}>{t('anon_conv.appear_as')}</Text>
        <IdentityChoice anonymous={anonymous} onChange={setAnonymous} />
        <Text style={[styles.notice, { color: colors.textMuted }]}>{t('anon_conv.not_e2ee')}</Text>
      </ScrollView>
      <View style={styles.footer}>
        {id ? (
          <Pressable
            onPress={() => void decline()}
            style={[styles.cta, styles.secondary, { borderColor: colors.border }]}
            accessibilityRole="button"
          >
            <Text style={[styles.ctaText, { color: colors.text }]}>{t('anon_conv.decline')}</Text>
          </Pressable>
        ) : null}
        <Pressable
          onPress={() => void join()}
          disabled={busy || (!id && !token)}
          style={[styles.cta, { backgroundColor: colors.primary }, busy && { opacity: 0.6 }]}
          accessibilityRole="button"
        >
          <Text style={[styles.ctaText, { color: colors.onPrimary }]}>{t('anon_conv.join')}</Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.md,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  title: { ...Typography.h3, flex: 1, textAlign: 'center' },
  body: { padding: Spacing.lg, gap: Spacing.sm },
  section: { ...Typography.label, marginTop: Spacing.md },
  notice: { ...Typography.caption, marginTop: Spacing.lg },
  footer: { flexDirection: 'row', gap: Spacing.sm, padding: Spacing.lg },
  cta: { flex: 1, minHeight: 48, borderRadius: Radii.lg, alignItems: 'center', justifyContent: 'center' },
  secondary: { borderWidth: 1 },
  ctaText: { ...Typography.bodyStrong },
});
