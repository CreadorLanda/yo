import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Text } from '@/components/ui/text';
import { Radii, Spacing, Typography } from '@/constants/theme';
import { createChat } from '@/data/api/messages';
import { userByUsername } from '@/data/api/users';
import { getCurrentUser } from '@/data/auth-store';
import { profileLinkAction } from '@/data/profile-link';
import { useTheme } from '@/hooks/use-theme';
import { t } from '@/i18n';

/** Target of a shared profile link (`zwosocial://u/<username>`): opens the chat with that person. */
export default function ProfileLinkScreen() {
  const { colors } = useTheme();
  const { username } = useLocalSearchParams<{ username: string }>();
  const [state, setState] = useState<'loading' | 'missing'>('loading');

  useEffect(() => {
    let alive = true;
    if (profileLinkAction(getCurrentUser() !== null) === 'onboarding') {
      router.replace('/onboarding');
      return;
    }
    (async () => {
      try {
        const user = await userByUsername(String(username ?? ''));
        const me = getCurrentUser();
        if (me && user.id === me.id) {
          if (alive) router.replace('/profile');
          return;
        }
        const { chat_id } = await createChat(user.id);
        if (alive) router.replace(`/chat/${chat_id}`);
      } catch {
        if (alive) setState('missing');
      }
    })();
    return () => {
      alive = false;
    };
  }, [username]);

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]}>
      <View style={styles.center}>
        {state === 'loading' ? (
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
  button: { minHeight: 48, borderRadius: Radii.lg, paddingHorizontal: Spacing.xl, alignItems: 'center', justifyContent: 'center' },
  buttonLabel: { ...Typography.bodyStrong },
});
