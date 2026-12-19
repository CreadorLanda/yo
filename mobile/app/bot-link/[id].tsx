import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Avatar } from '@/components/ui/avatar';
import { Text } from '@/components/ui/text';
import { Radii, Spacing, Typography } from '@/constants/theme';
import { getBot, openBotDirect, type BotDTO } from '@/data/api/bots';
import { getCurrentUser } from '@/data/auth-store';
import { botLinkAction } from '@/data/shared-link-actions';
import { isOfflineError } from '@/data/connection';
import { useTheme } from '@/hooks/use-theme';
import { t } from '@/i18n';

/**
 * Target of a shared bot link (#349). `/bots/:id` is the owner's management
 * screen, so everyone else lands here: the bot, and a conversation opened
 * only on the button.
 */
export default function BotLinkScreen() {
  const { colors } = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [state, setState] = useState<'loading' | 'missing' | 'offline' | 'found'>('loading');
  const [bot, setBot] = useState<BotDTO | null>(null);
  const [busy, setBusy] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let alive = true;
    const me = getCurrentUser();
    if (me === null) {
      router.replace('/onboarding');
      return;
    }
    (async () => {
      try {
        const found = await getBot(String(id ?? ''));
        if (!alive) return;
        if (botLinkAction(found, me.id) === 'manage') {
          router.replace(`/bots/${found.id}`);
          return;
        }
        setBot(found);
        setState('found');
      } catch (e) {
        if (alive) setState(isOfflineError(e) ? 'offline' : 'missing');
      }
    })();
    return () => {
      alive = false;
    };
  }, [id, attempt]);

  const back = () => (router.canGoBack() ? router.back() : router.replace('/(tabs)'));
  const action = bot ? botLinkAction(bot, getCurrentUser()?.id ?? null) : null;

  const chat = async () => {
    if (!bot || busy) return;
    setBusy(true);
    setFailed(false);
    try {
      const { chat_id } = await openBotDirect(bot.id);
      router.replace(`/chat/${chat_id}`);
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]}>
      <View style={styles.center}>
        {state === 'found' && bot && action === 'chat' ? (
          <>
            <Avatar uri={bot.avatar_url} id={bot.id} username={bot.username} size={96} />
            <View style={styles.nameRow}>
              <Text style={[styles.title, { color: colors.text }]}>{bot.display_name}</Text>
              {bot.verified ? (
                <Ionicons name="checkmark-circle" size={20} color={colors.primary} accessibilityLabel={t('bot_link.verified')} />
              ) : null}
            </View>
            <Text style={{ color: colors.primary }}>@{bot.username} · {t('bot_link.label')}</Text>
            {bot.description ? (
              <Text style={{ color: colors.textSecondary, textAlign: 'center' }} numberOfLines={6}>
                {bot.description}
              </Text>
            ) : null}
            <Pressable
              onPress={chat}
              disabled={busy}
              accessibilityRole="button"
              style={[styles.button, { backgroundColor: colors.primary }, busy && { opacity: 0.7 }]}
            >
              <Text style={[styles.buttonLabel, { color: colors.onPrimary }]}>{t('bot_link.chat')}</Text>
            </Pressable>
            <Pressable
              onPress={() => router.replace(`/bots/add?botId=${bot.id}`)}
              accessibilityRole="button"
              style={styles.button}
            >
              <Text style={[styles.buttonLabel, { color: colors.primary }]}>{t('bot_link.add')}</Text>
            </Pressable>
            {failed ? <Text style={[styles.note, { color: colors.danger }]}>{t('bot_link.failed')}</Text> : null}
            <Pressable onPress={back} accessibilityRole="button" style={styles.button}>
              <Text style={[styles.buttonLabel, { color: colors.textSecondary }]}>{t('bot_link.back')}</Text>
            </Pressable>
          </>
        ) : state === 'loading' ? (
          <ActivityIndicator color={colors.primary} accessibilityLabel={t('bot_link.loading')} />
        ) : state === 'offline' ? (
          <>
            <Text style={[styles.title, { color: colors.text }]}>{t('connection.offline')}</Text>
            <Text style={{ color: colors.textSecondary, textAlign: 'center' }}>{t('connection.offline_live')}</Text>
            <Pressable
              onPress={() => {
                setState('loading');
                setAttempt((n) => n + 1);
              }}
              accessibilityRole="button"
              style={[styles.button, { backgroundColor: colors.primary }]}
            >
              <Text style={[styles.buttonLabel, { color: colors.onPrimary }]}>{t('connection.retry')}</Text>
            </Pressable>
          </>
        ) : (
          <>
            <Text style={[styles.title, { color: colors.text }]}>{t('bot_link.unavailable')}</Text>
            <Text style={{ color: colors.textSecondary, textAlign: 'center' }}>{t('bot_link.unavail_hint')}</Text>
            <Pressable onPress={back} accessibilityRole="button" style={[styles.button, { backgroundColor: colors.primary }]}>
              <Text style={[styles.buttonLabel, { color: colors.onPrimary }]}>{t('bot_link.back')}</Text>
            </Pressable>
          </>
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: Spacing.md, padding: Spacing.xl },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.xs },
  title: { ...Typography.h3, textAlign: 'center' },
  note: { ...Typography.caption, textAlign: 'center' },
  button: { minHeight: 48, borderRadius: Radii.lg, paddingHorizontal: Spacing.xl, alignItems: 'center', justifyContent: 'center' },
  buttonLabel: { ...Typography.bodyStrong },
});
