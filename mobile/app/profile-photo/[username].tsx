import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Text } from '@/components/ui/text';
import { CameraColors, Spacing, Typography } from '@/constants/theme';
import { userByUsername } from '@/data/api/users';
import { ensureLocal, mediaIdFromURL, useCacheState } from '@/data/media-cache';
import { t } from '@/i18n';

type PhotoState = 'loading' | 'ready' | 'unavailable';

export default function ProfilePhotoScreen() {
  const { username } = useLocalSearchParams<{ username: string }>();
  const [photoUri, setPhotoUri] = useState<string | null>(null);
  const [lookup, setLookup] = useState<PhotoState>('loading');
  const [broken, setBroken] = useState(false);

  // The avatar is one of our media objects, and those are authenticated:
  // handed to <Image> as a bare path it never loaded, and the screen said the
  // photo was hidden. It goes through the media cache, as Avatar does.
  const isLocal = !!photoUri && /^(file|data|content):/.test(photoUri);
  const mediaId = photoUri && !isLocal ? mediaIdFromURL(photoUri) : null;
  const cached = useCacheState(mediaId ?? undefined);
  useEffect(() => {
    if (mediaId) void ensureLocal(mediaId);
  }, [mediaId]);
  const shown = mediaId ? (cached.status === 'ready' ? cached.uri : null) : photoUri;
  let state: PhotoState = lookup;
  if (lookup === 'ready') {
    if (broken || (mediaId && cached.status === 'failed')) state = 'unavailable';
    else if (!shown) state = 'loading';
  }

  useEffect(() => {
    let cancelled = false;
    setLookup('loading');
    setBroken(false);
    setPhotoUri(null);

    if (!username) {
      setLookup('unavailable');
      return () => {
        cancelled = true;
      };
    }

    userByUsername(username)
      .then((user) => {
        if (cancelled) return;
        if (!user.avatar_uri) {
          setLookup('unavailable');
          return;
        }
        setPhotoUri(user.avatar_uri);
        setLookup('ready');
      })
      .catch(() => {
        if (!cancelled) setLookup('unavailable');
      });

    return () => {
      cancelled = true;
    };
  }, [username]);

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <StatusBar style="light" />
      <View style={styles.header}>
        <Pressable
          onPress={() => router.back()}
          hitSlop={12}
          accessibilityRole="button"
          accessibilityLabel={t('profile_photo.close')}
          style={styles.closeButton}
        >
          <Ionicons name="close" size={26} color={CameraColors.onStage} />
        </Pressable>
      </View>

      <View style={styles.content}>
        {state === 'loading' ? (
          <ActivityIndicator size="large" color={CameraColors.onStage} accessibilityLabel={t('profile_photo.loading')} />
        ) : null}
        {state === 'unavailable' ? (
          <View style={styles.error} accessibilityRole="alert">
            <Ionicons name="image-outline" size={36} color={CameraColors.onStageMuted} />
            <Text style={styles.errorText}>
              {t('profile_photo.unavailable')}
            </Text>
          </View>
        ) : null}
        {state === 'ready' && shown ? (
          <Image
            source={{ uri: shown }}
            style={styles.image}
            contentFit="contain"
            transition={160}
            onError={() => setBroken(true)}
            accessibilityLabel={t('profile_photo.image')}
          />
        ) : null}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: CameraColors.stage },
  header: { minHeight: 52, justifyContent: 'center', paddingHorizontal: Spacing.md },
  closeButton: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  content: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: Spacing.md },
  image: { width: '100%', height: '100%' },
  error: { alignItems: 'center', gap: Spacing.md },
  errorText: { ...Typography.body, textAlign: 'center', color: CameraColors.onStageMuted },
});
