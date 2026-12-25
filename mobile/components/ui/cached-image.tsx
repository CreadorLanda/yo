import Ionicons from '@expo/vector-icons/Ionicons';
import { Image, type ImageContentFit, type ImageProps, type ImageStyle } from 'expo-image';
import { createContext, useContext, useEffect, useRef } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { Text } from '@/components/ui/text';
import { Radii, Spacing, Typography } from '@/constants/theme';
import type { MediaKey } from '@/data/crypto/media-crypto';
import { askForGifs } from '@/data/gif/ask';
import { useGifConsent } from '@/data/gif/consent';
import { isGifLink } from '@/data/gif/link';
import { ensureLocal, mediaIdFromURL, useCacheState } from '@/data/media-cache';
import { useTheme } from '@/hooks/use-theme';
import { t } from '@/i18n';

/** Around images that nobody can see now: the animated ones stop until they are seen again. */
const StillContext = createContext(false);
export const Still = StillContext.Provider;

/** A picture that stops while nobody can see it, and shows only its first frame when `paused`. */
export function MovingImage({ uri, paused = false, ...rest }: Omit<ImageProps, 'source' | 'autoplay' | 'ref'> & { uri: string; paused?: boolean }) {
  const unseen = useContext(StillContext);
  const still = unseen || paused;
  const image = useRef<Image>(null);
  const was = useRef(still);
  useEffect(() => {
    if (was.current === still) return;
    was.current = still;
    // A page has no way to stop them.
    (still ? image.current?.stopAnimating() : image.current?.startAnimating())?.catch(() => {});
  }, [still]);
  return <Image ref={image} autoplay={!still} source={{ uri }} {...rest} />;
}

/**
 * A GIF from the search (#751), by its link. The provider is only asked for it
 * once the person allows that. Its rules leave out keeping copies, so it is
 * held in memory and not written to the phone.
 */
export function FoundGif({ url, onLongPress, style, ...rest }: Omit<ImageProps, 'source' | 'autoplay' | 'ref' | 'style'> & { url: string; paused?: boolean; onLongPress?: () => void; style?: StyleProp<ImageStyle & ViewStyle> }) {
  const { colors } = useTheme();
  if (useGifConsent()) return <MovingImage uri={url} cachePolicy="memory" style={style} {...rest} />;
  return (
    <Pressable
      onPress={askForGifs}
      onLongPress={onLongPress}
      delayLongPress={260}
      accessibilityRole="button"
      accessibilityLabel={`GIF. ${t('gifs.tap_to_see')}`}
      style={[styles.placeholder, { backgroundColor: colors.surfaceMuted }, style]}
    >
      <View style={styles.center}>
        <Text style={[styles.gif, { color: colors.primary }]}>GIF</Text>
        <Text style={[styles.label, { color: colors.textSecondary }]}>{t('gifs.tap_to_see')}</Text>
      </View>
    </Pressable>
  );
}

/**
 * Image backed by the media cache.
 *
 * Server media is no longer readable by URL — the endpoint needs an auth
 * header and the bytes may be encrypted — so nothing can point <Image> at
 * it directly. This fetches through the cache and renders the decrypted
 * local file.
 *
 * With `manual`, nothing downloads until the user taps: the placeholder
 * shows the size instead. That is the default for anything large.
 */
export function CachedImage({
  url,
  mediaKey,
  mime,
  style,
  contentFit = 'cover',
  manual = false,
  sizeBytes,
  transition = 140,
  paused = false,
  onLongPress,
  onExpired,
}: {
  /** Server path or absolute URL; local file:// URIs render directly. */
  url: string;
  mediaKey?: MediaKey | null;
  mime?: string;
  /** Shared by the image and its placeholder, so both size identically. */
  style?: StyleProp<ImageStyle & ViewStyle>;
  contentFit?: ImageContentFit;
  manual?: boolean;
  sizeBytes?: number;
  transition?: number;
  /** An animated one shows its first frame only. */
  paused?: boolean;
  /**
   * Forwarded to the placeholder. It is a Pressable, so without this the
   * bubble's long-press menu was unreachable until the image finished
   * downloading — exactly when you most want "retry" or "delete".
   */
  onLongPress?: () => void;
  /** The server no longer has the file (404/410): whatever shows it is gone too. */
  onExpired?: () => void;
}) {
  const { colors } = useTheme();
  const isLocal = url.startsWith('file:') || url.startsWith('data:');
  const id = isLocal ? null : mediaIdFromURL(url);
  // Anything that is not one of our media objects — an avatar service, a
  // remote thumbnail — has no cache entry and never will. Without this it
  // would sit on the placeholder forever, since the placeholder is what
  // renders whenever there is no id to wait on.
  const isForeign = !isLocal && id === null;
  const state = useCacheState(id ?? undefined);
  const expired = state.status === 'failed' && state.reason === 'expired';
  useEffect(() => {
    if (expired) onExpired?.();
    // Once per expiry, not on every new callback identity.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [expired]);

  useEffect(() => {
    if (!id || manual) return;
    void ensureLocal(id, { key: mediaKey, mime });
    // mediaKey is a fresh object each render; its identity would loop here.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, manual, mime]);

  const shown = { style, contentFit, transition, paused };
  if (isGifLink(url)) return <FoundGif url={url} onLongPress={onLongPress} {...shown} />;
  if (isLocal || isForeign) return <MovingImage uri={url} {...shown} />;
  if (state.status === 'ready') return <MovingImage uri={state.uri} {...shown} />;

  const download = () => {
    if (id) void ensureLocal(id, { key: mediaKey, mime });
  };

  return (
    <Pressable
      onPress={state.status === 'downloading' ? undefined : download}
      onLongPress={onLongPress}
      delayLongPress={260}
      style={[styles.placeholder, { backgroundColor: colors.surfaceMuted }, style]}
    >
      {state.status === 'downloading' ? (
        <ActivityIndicator color={colors.primary} />
      ) : state.status === 'failed' ? (
        <View style={styles.center}>
          <Ionicons
            name={state.reason === 'expired' ? 'time-outline' : 'refresh'}
            size={22}
            color={colors.textMuted}
          />
          <Text style={[styles.label, { color: colors.textMuted }]}>
            {state.reason === 'expired' ? t('media.expired') : t('media.retry')}
          </Text>
        </View>
      ) : (
        <View style={styles.center}>
          <Ionicons name="arrow-down-circle-outline" size={26} color={colors.primary} />
          {sizeBytes ? (
            <Text style={[styles.label, { color: colors.textSecondary }]}>
              {formatBytes(sizeBytes)}
            </Text>
          ) : null}
        </View>
      )}
    </Pressable>
  );
}

/** Human-readable file size, used by every media placeholder. */
export function formatBytes(bytes: number): string {
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  if (bytes >= 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${bytes} B`;
}

const styles = StyleSheet.create({
  placeholder: {
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: Radii.md,
  },
  center: { alignItems: 'center', gap: Spacing.xs },
  label: { ...Typography.micro },
  gif: { ...Typography.h3 },
});
