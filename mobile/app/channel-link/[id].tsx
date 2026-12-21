import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Avatar } from '@/components/ui/avatar';
import { Text } from '@/components/ui/text';
import { VerificationBadge, badgeKind } from '@/components/ui/verification-badge';
import { Radii, Spacing, Typography } from '@/constants/theme';
import { followChannel, previewChannel, type ChannelDTO } from '@/data/api/channels';
import { getCurrentUser } from '@/data/auth-store';
import { channelLinkAction } from '@/data/channel-link';
import { isOfflineError } from '@/data/connection';
import { useTheme } from '@/hooks/use-theme';
import { t } from '@/i18n';

/**
 * Target of a shared channel link (#349): shows the channel and follows only
 * on the button, never just by opening the link. The server answers with the
 * same visibility rule as the channel itself, so a private channel looks the
 * same as one that does not exist.
 */
export default function ChannelLinkScreen() {
  const { colors } = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [state, setState] = useState<'loading' | 'missing' | 'offline' | 'found'>('loading');
  const [channel, setChannel] = useState<ChannelDTO | null>(null);
  const [busy, setBusy] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let alive = true;
    // Signed out, a link opens nothing; the person is sent to sign up.
    if (getCurrentUser() === null) {
      router.replace('/onboarding');
      return;
    }
    (async () => {
      try {
        const found = await previewChannel(String(id ?? ''));
        if (alive) {
          setChannel(found);
          setState('found');
        }
      } catch (e) {
        if (alive) setState(isOfflineError(e) ? 'offline' : 'missing');
      }
    })();
    return () => {
      alive = false;
    };
  }, [id, attempt]);

  const back = () => (router.canGoBack() ? router.back() : router.replace('/(tabs)'));
  const action = channel ? channelLinkAction(channel) : null;

  const press = async () => {
    if (!channel || busy) return;
    if (action === 'open') {
      router.replace(`/channel/${channel.id}`);
      return;
    }
    if (action !== 'follow') return;
    setBusy(true);
    setFailed(false);
    try {
      await followChannel(channel.id);
      router.replace(`/channel/${channel.id}`);
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]}>
      <View style={styles.center}>
        {state === 'found' && channel ? (
          <>
            <Avatar uri={channel.avatar_url} id={channel.id} username={channel.name} size={96} />
            <View style={styles.nameRow}>
              <Text style={[styles.title, { color: colors.text }]}>{channel.name}</Text>
              <VerificationBadge kind={badgeKind(channel)} name={channel.name} size={20} animated />
            </View>
            <Text style={{ color: colors.primary }}>@{channel.handle}</Text>
            <Text style={{ color: colors.textSecondary }}>{t('channel_link.followers', { count: channel.members })}</Text>
            {channel.description ? (
              <Text style={{ color: colors.textSecondary, textAlign: 'center' }} numberOfLines={6}>
                {channel.description}
              </Text>
            ) : null}
            {action === 'request' || action === 'invite' ? (
              <Text style={[styles.note, { color: colors.textMuted }]}>{t(`channel_link.${action}`)}</Text>
            ) : (
              <Pressable
                onPress={press}
                disabled={busy}
                accessibilityRole="button"
                style={[styles.button, { backgroundColor: colors.primary }, busy && { opacity: 0.7 }]}
              >
                <Text style={[styles.buttonLabel, { color: colors.onPrimary }]}>
                  {action === 'open' ? t('channel_link.open') : t('channel_link.follow')}
                </Text>
              </Pressable>
            )}
            {failed ? <Text style={[styles.note, { color: colors.danger }]}>{t('channel_link.failed')}</Text> : null}
            <Pressable onPress={back} accessibilityRole="button" style={styles.button}>
              <Text style={[styles.buttonLabel, { color: colors.textSecondary }]}>{t('channel_link.back')}</Text>
            </Pressable>
          </>
        ) : state === 'loading' ? (
          <ActivityIndicator color={colors.primary} accessibilityLabel={t('channel_link.loading')} />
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
            <Text style={[styles.title, { color: colors.text }]}>{t('channel_link.invalid')}</Text>
            <Text style={{ color: colors.textSecondary, textAlign: 'center' }}>{t('channel_link.hint')}</Text>
            <Pressable onPress={back} accessibilityRole="button" style={[styles.button, { backgroundColor: colors.primary }]}>
              <Text style={[styles.buttonLabel, { color: colors.onPrimary }]}>{t('channel_link.back')}</Text>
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
