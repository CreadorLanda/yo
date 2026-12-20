import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Avatar } from '@/components/ui/avatar';
import { Text } from '@/components/ui/text';
import { Radii, Spacing, Typography } from '@/constants/theme';
import { ApiError } from '@/data/api/client';
import { joinGroupInvite, previewGroupInvite, type GroupInvitePreviewDTO } from '@/data/api/groups';
import { getCurrentUser } from '@/data/auth-store';
import { refreshChats } from '@/data/chat-store';
import { refreshInvitePreview } from '@/data/invite-preview-store';
import { useTheme } from '@/hooks/use-theme';
import { t } from '@/i18n';

/**
 * Target of a group invite link (`zwosocial://i/<code>`, #565): shows the
 * group and joins only on the button, never just by opening the link.
 */
export default function GroupInviteScreen() {
  const { colors } = useTheme();
  const { code } = useLocalSearchParams<{ code: string }>();
  const [state, setState] = useState<'loading' | 'missing' | 'banned' | 'found'>('loading');
  const [group, setGroup] = useState<GroupInvitePreviewDTO | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let alive = true;
    // Signed out, a link opens nothing; the person is sent to sign up.
    if (!getCurrentUser()) {
      router.replace('/onboarding');
      return;
    }
    previewGroupInvite(String(code ?? ''))
      .then((p) => {
        if (!alive) return;
        // Already in: straight to the chat.
        if (p.is_member) router.replace(`/chat/${p.group_id}`);
        else {
          setGroup(p);
          setState('found');
        }
      })
      .catch(() => {
        if (alive) setState('missing');
      });
    return () => {
      alive = false;
    };
  }, [code]);

  const join = async () => {
    if (!group || busy) return;
    setBusy(true);
    try {
      const res = await joinGroupInvite(String(code ?? ''));
      refreshInvitePreview(String(code ?? ''));
      await refreshChats().catch(() => {});
      router.replace(`/chat/${res.group_id}`);
    } catch (err) {
      setState(err instanceof ApiError && err.status === 409 ? 'banned' : 'missing');
    } finally {
      setBusy(false);
    }
  };

  const back = () => (router.canGoBack() ? router.back() : router.replace('/(tabs)'));

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]}>
      <View style={styles.center}>
        {state === 'found' && group ? (
          <>
            <Avatar uri={group.avatar_url} id={group.group_id} username={group.title} size={96} />
            <Text style={[styles.title, { color: colors.text }]}>{group.title}</Text>
            <Text style={{ color: colors.textSecondary }}>
              {t(group.member_count === 1 ? 'group_invite.members_one' : 'group_invite.members', { count: group.member_count })}
            </Text>
            {group.description ? (
              <Text style={{ color: colors.textSecondary, textAlign: 'center' }} numberOfLines={4}>
                {group.description}
              </Text>
            ) : null}
            <Text style={[styles.note, { color: colors.textMuted }]}>{t('group_invite.history_note')}</Text>
            <Pressable
              onPress={join}
              disabled={busy}
              accessibilityRole="button"
              style={[styles.button, { backgroundColor: colors.primary }, busy && { opacity: 0.7 }]}
            >
              <Text style={[styles.buttonLabel, { color: colors.onPrimary }]}>{t('group_invite.join')}</Text>
            </Pressable>
            <Pressable onPress={back} accessibilityRole="button" style={styles.button}>
              <Text style={[styles.buttonLabel, { color: colors.textSecondary }]}>{t('group_invite.not_now')}</Text>
            </Pressable>
          </>
        ) : state === 'loading' ? (
          <ActivityIndicator color={colors.primary} accessibilityLabel={t('group_invite.loading')} />
        ) : (
          <>
            <Text style={[styles.title, { color: colors.text }]}>
              {state === 'banned' ? t('group_invite.banned') : t('group_invite.invalid')}
            </Text>
            {state === 'missing' ? (
              <Text style={{ color: colors.textSecondary, textAlign: 'center' }}>{t('group_invite.invalid_hint')}</Text>
            ) : null}
            <Pressable onPress={back} accessibilityRole="button" style={[styles.button, { backgroundColor: colors.primary }]}>
              <Text style={[styles.buttonLabel, { color: colors.onPrimary }]}>{t('profile.link_back')}</Text>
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
  note: { ...Typography.caption, textAlign: 'center' },
  button: { minHeight: 48, borderRadius: Radii.lg, paddingHorizontal: Spacing.xl, alignItems: 'center', justifyContent: 'center' },
  buttonLabel: { ...Typography.bodyStrong },
});
