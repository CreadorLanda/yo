import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { Pressable, StyleSheet, View } from 'react-native';

import { ChannelCover, ChannelLogo } from '@/components/ui/channel-art';
import { Text } from '@/components/ui/text';
import { CameraColors, Radii } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { t } from '@/i18n';

export type ChannelArtKind = 'logo' | 'cover';

/**
 * Pick a picture for a channel's logo (square) or cover (16:9). Returns the
 * local URI, or null when cancelled or not allowed. Nothing is uploaded here:
 * uploading on pick would leave orphaned files on the server each time
 * someone changes their mind and backs out.
 */
export async function pickChannelArt(which: ChannelArtKind): Promise<string | null> {
  const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!perm.granted) return null;
  const res = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    allowsEditing: true,
    // Square for the logo, wide for the cover — cropping here beats
    // discovering the framing was wrong after publishing.
    aspect: which === 'logo' ? [1, 1] : [16, 9],
    quality: 0.9,
  });
  if (res.canceled || !res.assets?.[0]) return null;
  return res.assets[0].uri;
}

/**
 * The cover with the logo sitting on it, the way the channel will read, each
 * tappable to change (create and settings, #551). A picked local picture wins
 * over the channel's current one; with neither, the generated art shows, so
 * the preview is never an empty grey box pretending to be a choice.
 */
export function ChannelArtPicker({
  name,
  handle,
  logoUrl,
  coverUrl,
  logoLocal,
  coverLocal,
  onPick,
}: {
  name: string;
  handle: string;
  /** The channel's current pictures (server paths), if any. */
  logoUrl?: string;
  coverUrl?: string;
  /** Pictures picked but not saved yet. */
  logoLocal?: string | null;
  coverLocal?: string | null;
  onPick: (which: ChannelArtKind) => void;
}) {
  const { colors } = useTheme();
  const hasCover = !!(coverLocal || coverUrl);
  return (
    <Pressable
      onPress={() => onPick('cover')}
      style={styles.coverPick}
      accessibilityRole="button"
      accessibilityLabel={hasCover ? t('channel_create.change_cover') : t('channel_create.add_cover')}
    >
      {coverLocal ? (
        <Image source={{ uri: coverLocal }} style={[StyleSheet.absoluteFill, styles.coverImg]} contentFit="cover" />
      ) : (
        <ChannelCover url={coverUrl} handle={handle || name} style={[StyleSheet.absoluteFill, styles.coverImg]} />
      )}
      <View style={styles.coverScrim} />
      <View style={styles.coverHint}>
        <Ionicons name="image-outline" size={16} color={CameraColors.onStage} />
        <Text style={styles.coverHintText}>
          {hasCover ? t('channel_create.change_cover') : t('channel_create.add_cover')}
        </Text>
      </View>

      <Pressable
        onPress={() => onPick('logo')}
        style={[styles.logoPick, { borderColor: colors.background }]}
        accessibilityRole="button"
        accessibilityLabel={t('channel_create.change_logo')}
      >
        {logoLocal ? (
          <Image source={{ uri: logoLocal }} style={styles.logoImg} contentFit="cover" />
        ) : (
          <ChannelLogo url={logoUrl} name={name} handle={handle || name} size={62} />
        )}
        <View style={[styles.logoBadge, { backgroundColor: colors.primary }]}>
          <Ionicons name="camera" size={12} color={colors.onPrimary} />
        </View>
      </Pressable>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  coverPick: {
    height: 132,
    borderRadius: Radii.lg,
    overflow: 'visible',
    marginBottom: 34,
    justifyContent: 'flex-end',
  },
  coverImg: { borderRadius: Radii.lg },
  coverScrim: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(0,0,0,0.18)', borderRadius: Radii.lg },
  coverHint: {
    position: 'absolute',
    top: 10,
    right: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: CameraColors.control,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: Radii.pill,
  },
  coverHintText: { color: CameraColors.onStage, fontSize: 12, fontWeight: '600' },
  logoPick: {
    position: 'absolute',
    left: 16,
    bottom: -26,
    width: 68,
    height: 68,
    borderRadius: Radii.pill,
    borderWidth: 3,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoImg: { width: 62, height: 62, borderRadius: Radii.pill },
  logoBadge: {
    position: 'absolute',
    right: -2,
    bottom: -2,
    width: 22,
    height: 22,
    borderRadius: Radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
