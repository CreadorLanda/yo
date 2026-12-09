import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Text } from '@/components/ui/text';
import { Spacing, Typography } from '@/constants/theme';
import { userByUsername } from '@/data/api/users';
import { useTheme } from '@/hooks/use-theme';
import { t } from '@/i18n';

type PhotoState = 'loading' | 'ready' | 'unavailable';

export default function ProfilePhotoScreen() {
  const { username } = useLocalSearchParams<{ username: string }>();
  const { colors } = useTheme();
  const [photoUri, setPhotoUri] = useState<string | null>(null);
  const [state, setState] = useState<PhotoState>('loading');

  useEffect(() => {
    let cancelled = false;
    setState('loading');
    setPhotoUri(null);

    if (!username) {
      setState('unavailable');
      return () => {
        cancelled = true;
      };
    }

    userByUsername(username)
      .then((user) => {
        if (cancelled) return;
        if (!user.avatar_uri) {
          setState('unavailable');
          return;
        }
        setPhotoUri(user.avatar_uri);
        setState('ready');
      })
      .catch(() => {
        if (!cancelled) setState('unavailable');
      });

    return () => {
      cancelled = true;
    };
  }, [username]);

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]} edges={['top', 'bottom']}>
      <StatusBar style="light" />
      <View style={styles.header}>
        <Pressable
          onPress={() => router.back()}
          hitSlop={12}
          accessibilityRole="button"
          accessibilityLabel={t('profile_photo.close')}
          style={styles.closeButton}
        >
          <Ionicons name="close" size={24} color={colors.text} />
        </Pressable>
      </View>

      <View style={styles.content}>
        {state === 'loading' ? (
          <ActivityIndicator size="large" color={colors.primary} accessibilityLabel={t('profile_photo.loading')} />
        ) : null}
        {state === 'unavailable' ? (
          <View style={styles.error} accessibilityRole="alert">
            <Ionicons name="image-outline" size={36} color={colors.textSecondary} />
            <Text style={[styles.errorText, { color: colors.textSecondary }]}>
              {t('profile_photo.unavailable')}
            </Text>
          </View>
        ) : null}
        {state === 'ready' && photoUri ? (
          <Image
            source={{ uri: photoUri }}
            style={styles.image}
            contentFit="contain"
            onError={() => setState('unavailable')}
            accessibilityLabel={t('profile_photo.image')}
          />
        ) : null}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  header: { minHeight: 52, justifyContent: 'center', paddingHorizontal: Spacing.md },
  closeButton: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  content: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: Spacing.md },
  image: { width: '100%', height: '100%' },
  error: { alignItems: 'center', gap: Spacing.md },
  errorText: { ...Typography.body, textAlign: 'center' },
});
