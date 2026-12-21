import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Avatar } from '@/components/ui/avatar';
import { Text } from '@/components/ui/text';
import { VerificationBadge, badgeKind } from '@/components/ui/verification-badge';
import { Radii, Spacing, Typography } from '@/constants/theme';
import { createChat } from '@/data/api/messages';
import { userByUsername, type PublicUser } from '@/data/api/users';
import { confirmAnonDM } from '@/data/anon-start';
import { getCurrentUser } from '@/data/auth-store';
import { profileLinkAction } from '@/data/profile-link';
import { useTheme } from '@/hooks/use-theme';
import { t } from '@/i18n';

/** Target of a shared profile link (`zwosocial://u/<username>`): shows that person, and a Message button opens the chat. */
export default function ProfileLinkScreen() {
  const { colors } = useTheme();
  const { username } = useLocalSearchParams<{ username: string }>();
  const [state, setState] = useState<'loading' | 'missing' | 'found'>('loading');
  const [user, setUser] = useState<PublicUser | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let alive = true;
    if (profileLinkAction(getCurrentUser() !== null) === 'onboarding') {
      router.replace('/onboarding');
      return;
    }
    (async () => {
      try {
        const found = await userByUsername(String(username ?? ''));
        const me = getCurrentUser();
        if (me && found.id === me.id) {
          if (alive) router.replace('/profile');
          return;
        }
        if (alive) {
          setUser(found);
          setState('found');
        }
      } catch {
        if (alive) setState('missing');
      }
    })();
    return () => {
      alive = false;
    };
  }, [username]);

  // A chat is created only on this tap, never just by opening a link.
  const message = async () => {
    if (!user || busy) return;
    setBusy(true);
    try {
      const { chat_id } = await createChat(user.id);
      router.replace(`/chat/${chat_id}`);
    } catch {
      setState('missing');
    } finally {
      setBusy(false);
    }
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]}>
      <View style={styles.center}>
        {state === 'found' && user ? (
          <>
            <Avatar uri={user.avatar_uri} id={user.id} username={user.username} size={96} />
            <View style={styles.nameRow}>
              <Text style={[styles.title, { color: colors.text }]}>{user.display_name}</Text>
              <VerificationBadge kind={badgeKind(user)} name={user.display_name} size={20} animated />
            </View>
            <Text style={{ color: colors.primary }}>@{user.username}</Text>
            {user.bio ? <Text style={{ color: colors.textSecondary, textAlign: 'center' }}>{user.bio}</Text> : null}
            <Pressable
              onPress={message}
              disabled={busy}
              accessibilityRole="button"
              style={[styles.button, { backgroundColor: colors.primary }, busy && { opacity: 0.7 }]}
            >
              <Text style={[styles.buttonLabel, { color: colors.onPrimary }]}>{t('profile.link_message')}</Text>
            </Pressable>
            {user.id !== getCurrentUser()?.id ? (
              <Pressable
                onPress={() => confirmAnonDM(user.id, user.display_name || `@${user.username}`)}
                accessibilityRole="button"
                style={[styles.button, { borderWidth: 1, borderColor: colors.border }]}
              >
                <Text style={[styles.buttonLabel, { color: colors.text }]}>{t('anon_conv.start_dm')}</Text>
              </Pressable>
            ) : null}
          </>
        ) : state === 'loading' ? (
          <ActivityIndicator color={colors.primary} accessibilityLabel={t('profile.link_loading')} />
        ) : (
          <>
            <Text style={[styles.title, { color: colors.text }]}>{t('profile.link_not_found')}</Text>
            <Pressable
              onPress={() => (router.canGoBack() ? router.back() : router.replace('/(tabs)'))}
              accessibilityRole="button"
              style={[styles.button, { backgroundColor: colors.primary }]}
            >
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
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  button: { minHeight: 48, borderRadius: Radii.lg, paddingHorizontal: Spacing.xl, alignItems: 'center', justifyContent: 'center' },
  buttonLabel: { ...Typography.bodyStrong },
});
