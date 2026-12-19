import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Avatar } from '@/components/ui/avatar';
import { CachedImage } from '@/components/ui/cached-image';
import { Text } from '@/components/ui/text';
import { Radii, Spacing, Typography } from '@/constants/theme';
import { previewLive, type LivePreviewDTO } from '@/data/api/lives';
import { getCurrentUser } from '@/data/auth-store';
import { liveElapsed, liveLinkAction } from '@/data/shared-link-actions';
import { isOfflineError } from '@/data/connection';
import { useTheme } from '@/hooks/use-theme';
import { t } from '@/i18n';

/**
 * Target of a shared live link (#349). `/live/:id` joins the broadcast as soon
 * as it opens, so a link lands here first: who, what, how long and how many,
 * and the join only on the button. The server answers a live the person may
 * not watch exactly like one that does not exist.
 */
export default function LiveLinkScreen() {
  const { colors } = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [state, setState] = useState<'loading' | 'missing' | 'offline' | 'found'>('loading');
  const [live, setLive] = useState<LivePreviewDTO | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let alive = true;
    if (getCurrentUser() === null) {
      router.replace('/onboarding');
      return;
    }
    (async () => {
      try {
        const found = await previewLive(String(id ?? ''));
        if (alive) {
          setLive(found);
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
  const action = live ? liveLinkAction(live) : null;

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]}>
      <View style={styles.center}>
        {state === 'found' && live ? (
          <>
            {live.cover_url ? (
              <CachedImage url={live.cover_url} style={styles.cover} />
            ) : (
              <Avatar uri={undefined} id={live.host_id} username={live.host_name} size={96} />
            )}
            <Text style={[styles.title, { color: colors.text }]}>{live.title || t('live_link.untitled')}</Text>
            <Text style={{ color: colors.primary }}>{t('live_link.host', { name: live.host_name })}</Text>
            {action === 'watch' ? (
              <>
                <Text style={{ color: colors.textSecondary }}>
                  {t('live_link.since', { time: liveElapsed(live.started_at) })} · {t('live_link.watching', { count: live.viewers })}
                </Text>
                <Pressable
                  onPress={() =>
                    router.replace(
                      live.cover_url ? `/live/${live.id}?cover=${encodeURIComponent(live.cover_url)}` : `/live/${live.id}`,
                    )
                  }
                  accessibilityRole="button"
                  style={[styles.button, { backgroundColor: colors.primary }]}
                >
                  <Text style={[styles.buttonLabel, { color: colors.onPrimary }]}>{t('live_link.watch')}</Text>
                </Pressable>
              </>
            ) : (
              <>
                <Text style={[styles.title, { color: colors.textSecondary }]}>{t('live_link.ended')}</Text>
                <Text style={{ color: colors.textSecondary, textAlign: 'center' }}>{t('live_link.ended_hint')}</Text>
              </>
            )}
            <Pressable onPress={back} accessibilityRole="button" style={styles.button}>
              <Text style={[styles.buttonLabel, { color: colors.textSecondary }]}>{t('live_link.back')}</Text>
            </Pressable>
          </>
        ) : state === 'loading' ? (
          <ActivityIndicator color={colors.primary} accessibilityLabel={t('live_link.loading')} />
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
            <Text style={[styles.title, { color: colors.text }]}>{t('live_link.invalid')}</Text>
            <Text style={{ color: colors.textSecondary, textAlign: 'center' }}>{t('live_link.hint')}</Text>
            <Pressable onPress={back} accessibilityRole="button" style={[styles.button, { backgroundColor: colors.primary }]}>
              <Text style={[styles.buttonLabel, { color: colors.onPrimary }]}>{t('live_link.back')}</Text>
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
  title: { ...Typography.h3, textAlign: 'center' },
  cover: { width: 120, height: 213, borderRadius: Radii.lg },
  button: { minHeight: 48, borderRadius: Radii.lg, paddingHorizontal: Spacing.xl, alignItems: 'center', justifyContent: 'center' },
  buttonLabel: { ...Typography.bodyStrong },
});
