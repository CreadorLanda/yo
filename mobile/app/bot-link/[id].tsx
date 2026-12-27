import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { UnverifiedNote } from '@/components/bots/unverified-note';
import { Avatar } from '@/components/ui/avatar';
import { Text } from '@/components/ui/text';
import { VerificationBadge, badgeKind } from '@/components/ui/verification-badge';
import { Radii, Spacing, Typography } from '@/constants/theme';
import { getBot, getBotProfile, openBotDirect, type BotDTO, type BotProfileDTO } from '@/data/api/bots';
import { getCurrentUser } from '@/data/auth-store';
import { needsWarning } from '@/data/bot-directory';
import { canModerate, hasFullRead } from '@/data/bot-policy';
import { openInApp } from '@/data/browser';
import { botLinkAction } from '@/data/shared-link-actions';
import { isOfflineError } from '@/data/connection';
import { useTheme } from '@/hooks/use-theme';
import { getLocale, t } from '@/i18n';

/**
 * A bot's page: the target of a shared bot link (#349) and of the directory
 * (#327). `/bots/:id` is the owner's management
 * screen, so everyone else lands here: what the bot is and who runs it,
 * and a conversation opened only on the button.
 */
export default function BotLinkScreen() {
  const { colors } = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [state, setState] = useState<'loading' | 'missing' | 'offline' | 'found'>('loading');
  const [bot, setBot] = useState<(BotDTO & Partial<BotProfileDTO>) | null>(null);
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
        const key = String(id ?? '');
        // A server from before bot pages still has the bot.
        const found = await getBotProfile(key).catch((e) => {
          if (isOfflineError(e)) throw e;
          return getBot(key);
        });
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
      <ScrollView contentContainerStyle={styles.center}>
        {state === 'found' && bot && action === 'chat' ? (
          <>
            <Avatar uri={bot.avatar_url} id={bot.id} username={bot.username} size={96} />
            <View style={styles.nameRow}>
              <Text style={[styles.title, { color: colors.text }]}>{bot.display_name}</Text>
              <VerificationBadge kind={badgeKind(bot)} name={bot.display_name} size={20} animated />
            </View>
            <Text style={{ color: colors.primary }}>@{bot.username} · {t('bot_link.label')}</Text>
            {bot.description ? (
              <Text style={{ color: colors.textSecondary, textAlign: 'center' }}>{bot.description}</Text>
            ) : null}
            {needsWarning(bot, getCurrentUser()?.id) ? <UnverifiedNote /> : null}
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
            <About bot={bot} />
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
      </ScrollView>
    </SafeAreaView>
  );
}

/** Who runs it, what it asks for and what it answers to. */
function About({ bot }: { bot: BotDTO & Partial<BotProfileDTO> }) {
  const { colors, card } = useTheme();
  const pt = getLocale().startsWith('pt');
  const { groups = 0, commands = [], requested_scopes: asks = [], website, privacy_url: privacy } = bot;
  const facts: { label: string; value: string; url?: string }[] = [
    { label: t('bots.about_developer'), value: bot.developer_name || t('bots.about_developer_unknown') },
    ...(bot.category ? [{ label: t('bots.verify_category'), value: t(`bots.category_${bot.category}`) }] : []),
    ...(groups > 0 ? [{ label: t('bots.about_groups'), value: String(groups) }] : []),
    {
      label: t('bots.about_reads'),
      value: hasFullRead(asks) ? t('bots.about_asks_all') : bot.privacy_mode ? t('bots.reads_addressed') : t('bots.about_may_ask_all'),
    },
    ...(canModerate(asks) ? [{ label: t('bots.about_asks'), value: t('bots.moderates') }] : []),
    ...(website ? [{ label: t('bots.about_website'), value: hostOf(website), url: website }] : []),
    ...(privacy ? [{ label: t('bots.verify_privacy'), value: hostOf(privacy), url: privacy }] : []),
  ];
  return (
    <>
      <View style={[styles.card, { backgroundColor: card, borderColor: colors.border }]}>
        {facts.map((f) => (
          <Pressable
            key={f.label}
            disabled={!f.url}
            onPress={() => f.url && void openInApp(f.url)}
            accessibilityRole={f.url ? 'link' : undefined}
            style={styles.fact}
          >
            <Text style={[styles.factLabel, { color: colors.textSecondary }]}>{f.label}</Text>
            <Text style={[styles.factValue, { color: f.url ? colors.primary : colors.text }]}>{f.value}</Text>
          </Pressable>
        ))}
      </View>
      {commands.length > 0 ? (
        <View style={[styles.card, { backgroundColor: card, borderColor: colors.border }]}>
          <Text style={[styles.factLabel, { color: colors.textSecondary }]}>{t('bots.about_commands')}</Text>
          {commands.map((c) => (
            <View key={c.name}>
              <Text style={[styles.command, { color: colors.text }]}>/{c.name}</Text>
              <Text style={[styles.note, styles.left, { color: colors.textSecondary }]}>
                {(pt && c.description_pt) || c.description}
              </Text>
            </View>
          ))}
        </View>
      ) : null}
    </>
  );
}

function hostOf(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  center: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', gap: Spacing.md, padding: Spacing.xl },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.xs },
  title: { ...Typography.h3, textAlign: 'center' },
  note: { ...Typography.caption, textAlign: 'center' },
  left: { textAlign: 'left' },
  card: { alignSelf: 'stretch', borderWidth: StyleSheet.hairlineWidth, borderRadius: Radii.lg, padding: Spacing.lg, gap: Spacing.md },
  fact: { flexDirection: 'row', justifyContent: 'space-between', gap: Spacing.lg },
  factLabel: { ...Typography.caption, flexShrink: 0 },
  factValue: { ...Typography.callout, flexShrink: 1, textAlign: 'right' },
  command: { ...Typography.bodyStrong },
  button: { minHeight: 48, borderRadius: Radii.lg, paddingHorizontal: Spacing.xl, alignItems: 'center', justifyContent: 'center' },
  buttonLabel: { ...Typography.bodyStrong },
});
