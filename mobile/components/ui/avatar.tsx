import { Image } from 'expo-image';
import { useEffect } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import type { ImageStyle } from 'expo-image';
import { SvgXml } from 'react-native-svg';

import { Painted } from '@/components/ui/painted';
import { avatarSeed, defaultAvatarSvg } from '@/data/default-avatar';
import { ensureLocal, mediaIdFromURL, useCacheState } from '@/data/media-cache';
import { nameOf } from '@/data/painted';
import { useTheme } from '@/hooks/use-theme';

/**
 * Somebody's picture, or the one they were given.
 *
 * The app used to render `<Image source={{ uri: avatarUri }} />` directly, so
 * an account with no photo — and one whose photo is hidden by
 * `photo_visibility` — showed an empty grey circle. A list of grey circles is
 * a list you cannot read at a glance, which is most of what a chat list is
 * for.
 *
 * The generated face is deterministic from the id, so it is not a placeholder
 * that changes: it is that person's face until they choose another, on every
 * device, with nothing stored and no request made.
 */
export function Avatar({
  uri,
  id,
  username,
  size = 48,
  changing,
  style,
}: {
  /** Their photo. Absent, empty, or hidden by their settings — all the same here. */
  uri?: string | null;
  id?: string;
  username?: string;
  size?: number;
  /** Someone else with each letter being written: drawn, since a picture of each would be made for nothing. */
  changing?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const { colors } = useTheme();
  const seed = avatarSeed({ id, username });

  // A photo uploaded here is our media, which needs the session to read: a
  // bare <Image> got a 401 and drew nothing. It comes through the media
  // cache instead, and the generated face shows until it is on the device.
  const isLocal = !!uri && /^(file|data|content):/.test(uri);
  const mediaId = uri && !isLocal ? mediaIdFromURL(uri) : null;
  const cached = useCacheState(mediaId ?? undefined);
  // Asked again whenever the state goes back to idle, which is what a failed
  // download does once the network is back (see retryNetworkFailures).
  const idle = cached.status === 'idle';
  useEffect(() => {
    if (mediaId) void ensureLocal(mediaId, { mime: 'image/jpeg' });
  }, [mediaId, idle]);
  const shown = mediaId ? (cached.status === 'ready' ? cached.uri : null) : uri || null;

  // Rounded to a few sizes rather than the exact pixel value: a list, a header
  // and a picker ask for 40, 44 and 48, and caching three near-identical SVGs
  // per person is three times the work for a difference nobody can see.
  const bucket = size <= 32 ? 32 : size <= 48 ? 48 : size <= 72 ? 72 : size <= 144 ? 144 : 256;

  const drawn = () => <SvgXml xml={defaultAvatarSvg(seed, bucket)} width={size} height={size} />;

  // The two branches want different style types — expo-image takes an
  // ImageStyle, a View takes a ViewStyle — and the shared shape is the
  // intersection of both, so it is built once and cast at each use.
  const frame = {
    width: size,
    height: size,
    borderRadius: size / 2,
    backgroundColor: colors.surfaceMuted,
    overflow: 'hidden' as const,
  };

  if (shown) {
    return (
      <Image
        source={{ uri: shown }}
        style={[frame, style as StyleProp<ImageStyle>]}
        contentFit="cover"
      />
    );
  }

  return (
    <View style={[frame, style]}>
      {changing ? (
        drawn()
      ) : (
        <Painted name={`face-${nameOf(seed)}`} make={() => defaultAvatarSvg(seed, bucket)} w={size} h={size} at={[bucket, bucket]} otherwise={drawn} />
      )}
    </View>
  );
}
