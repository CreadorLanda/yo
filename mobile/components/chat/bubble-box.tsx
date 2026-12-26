import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, StyleSheet, useWindowDimensions, View, type ViewStyle } from 'react-native';

import { photoKey } from '@/components/chat/media-viewer';
import { REACTION_OVERLAP } from '@/components/chat/reaction-pills';
import { CachedImage } from '@/components/ui/cached-image';
import { Text } from '@/components/ui/text';
import { BubbleColors, Radii, Spacing, Typography } from '@/constants/theme';
import { mediaBox, type ThreadMessage } from '@/data/bubble-layout';
import type { MediaAttachment } from '@/data/mock';
import { bubbleRadii } from '@/data/theme-store';
import { useReduceMotion } from '@/hooks/use-reduce-motion';
import { useTheme } from '@/hooks/use-theme';
import { useSpot } from '@/hooks/use-zoom-from';
import { t } from '@/i18n';

/** The line of bubble around a photo. */
export const PICTURE_FRAME = 3;
/** The thread's margins and, in a group, the column of avatars. */
const BESIDE_BUBBLE = Spacing.md * 2 + 40;
/** The margins of a thread whose bubbles go from side to side, and as wide as they get. */
export const WIDE_MARGIN = Spacing.sm;
export const WIDE_MAX = 620;

/** What decides how a bubble is drawn around what it holds. */
export type BubbleKind = {
  gone: boolean;
  /** A photo or a clip, edge to edge. */
  picture: boolean;
  game: boolean;
  /** Nothing drawn behind it: a sticker, or only emoji. */
  bare: boolean;
  /** Its ground is the one of a message that came, whoever wrote it. */
  theirs?: boolean;
  /** From side to side of the screen: a channel's post. */
  wide?: boolean;
};

/** The bubble's corners seen from inside its frame, and nearly square where words follow. */
export function pictureCorners(bubble: ReturnType<typeof bubbleRadii>, above: boolean, below: boolean): ViewStyle {
  const inner = (r: number, words: boolean) => (words ? 8 : Math.max(3, r - PICTURE_FRAME));
  return {
    borderTopLeftRadius: inner(bubble.borderTopLeftRadius, above),
    borderTopRightRadius: inner(bubble.borderTopRightRadius, above),
    borderBottomLeftRadius: inner(bubble.borderBottomLeftRadius, below),
    borderBottomRightRadius: inner(bubble.borderBottomRightRadius, below),
  };
}

/** A photo's box on this screen: a bubble cannot be wider than its share of it. */
function usePictureBox(media?: MediaAttachment, wide = false) {
  const { metrics } = useTheme();
  const { width } = useWindowDimensions();
  if (wide) return mediaBox(media?.width, media?.height, Math.min(width - WIDE_MARGIN * 2, WIDE_MAX) - PICTURE_FRAME * 2, true);
  const room = Math.floor(((width - BESIDE_BUBBLE) * metrics.maxWidthPct) / 100) - PICTURE_FRAME * 2;
  return mediaBox(media?.width, media?.height, room);
}

/**
 * The bubble's own box: ground, corners and room inside. The long-press menu
 * draws the pressed message again above the blur, and takes the same one, or
 * it changes colour and shape in the hand.
 */
export function useBubbleStyle(kind: BubbleKind, msg: ThreadMessage, reacted: boolean): ViewStyle {
  const { colors, chat, layout, metrics } = useTheme();
  const mine = msg.fromMe;
  const tight = kind.picture || kind.game;
  const picture = usePictureBox(msg.media, kind.wide);
  return {
    // No wider than its photo: a long caption wraps under it.
    ...(kind.wide ? { width: '100%' } : kind.picture ? { width: picture.width + PICTURE_FRAME * 2 } : {}),
    backgroundColor: kind.bare
      ? 'transparent'
      : mine && !kind.gone && !kind.theirs
        ? chat.bubbleMine || colors.primary
        : chat.bubbleTheirs || colors.surface,
    ...bubbleRadii(layout, mine, kind.wide || msg.isLastInGroup, layout.myBubbleSide, kind.wide || msg.isFirstInGroup),
    paddingHorizontal: kind.bare ? 0 : tight ? PICTURE_FRAME : metrics.bubblePaddingH,
    paddingTop: kind.bare ? 0 : tight ? PICTURE_FRAME : metrics.bubblePaddingV,
    paddingBottom:
      (kind.bare ? 0 : tight ? PICTURE_FRAME : metrics.bubblePaddingV) + (reacted && !kind.bare ? REACTION_OVERLAP / 2 : 0),
    opacity: !mine && layout.dimIncoming ? 0.88 : 1,
    ...(layout.bubbleShadow && !kind.bare
      ? {
          shadowColor: '#000',
          shadowOpacity: metrics.shadowOpacity,
          shadowRadius: 5,
          shadowOffset: { width: 0, height: 1 },
          elevation: layout.bubbleShadowStrength > 0.3 ? 2 : 0,
        }
      : { shadowOpacity: 0, elevation: 0 }),
  };
}

/** The photo or the clip of a message, in its own shape. */
export function MediaContent({
  id,
  media,
  corners,
  wide,
  onOpen,
  onLongPress,
}: {
  id: string;
  media: MediaAttachment;
  corners: ViewStyle;
  wide?: boolean;
  onOpen?: () => void;
  /**
   * The bubble's long-press. A child Pressable swallows the gesture, so
   * without forwarding it the context menu never opened on media.
   */
  onLongPress?: () => void;
}) {
  const { colors } = useTheme();
  const calm = useReduceMotion();
  const box = { ...usePictureBox(media, wide), ...corners };
  // Where the viewer lets it out of, and where it comes back to.
  const spot = useSpot(photoKey(id), Number(corners.borderTopLeftRadius ?? 0));
  if (media.type === 'video') {
    return (
      <Pressable
        ref={spot}
        onPress={onOpen}
        onLongPress={onLongPress}
        delayLongPress={260}
        style={[styles.media, box, { backgroundColor: colors.surfaceMuted }]}
      >
        {/* Video posters would mean downloading the clip, which defeats
            tap-to-download; show a dark plate with the size instead. */}
        {media.poster ? (
          <CachedImage url={media.poster} style={styles.mediaImage} contentFit="cover" />
        ) : (
          <View style={[styles.mediaImage, { backgroundColor: colors.surfaceMuted }]} />
        )}
        <View style={styles.videoScrim}>
          <View style={styles.playButton}>
            <Ionicons name="play" size={26} color={BubbleColors.onMedia} style={styles.playNudge} />
          </View>
        </View>
        <View style={styles.videoBadge}>
          <Ionicons name="videocam" size={12} color={BubbleColors.onMedia} />
          <Text style={styles.videoBadgeText}>
            {media.durationSec != null
              ? `${Math.floor(media.durationSec / 60)}:${String(media.durationSec % 60).padStart(2, '0')}`
              : t('chat.video')}
          </Text>
        </View>
      </Pressable>
    );
  }
  return (
    <Pressable
      ref={spot}
      onPress={onOpen}
      onLongPress={onLongPress}
      delayLongPress={260}
      style={[styles.media, box, { backgroundColor: colors.surfaceMuted }]}
    >
      <CachedImage
        url={media.uri}
        mediaKey={media.key}
        mime={media.mime}
        sizeBytes={media.sizeBytes}
        style={styles.mediaImage}
        contentFit="cover"
        paused={calm}
        onLongPress={onLongPress}
      />
      {/* It stands still here, and moves once it is opened. */}
      {calm && media.gif ? (
        <View style={styles.videoBadge}>
          <Text style={styles.videoBadgeText}>GIF</Text>
        </View>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  playNudge: { marginLeft: 3 },
  media: {
    overflow: 'hidden',
    alignSelf: 'center',
  },
  mediaImage: { width: '100%', height: '100%' },
  videoScrim: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(0,0,0,0.18)',
  },
  playButton: {
    width: 54,
    height: 54,
    borderRadius: Radii.pill,
    backgroundColor: BubbleColors.mediaScrim,
    alignItems: 'center',
    justifyContent: 'center',
  },
  videoBadge: {
    position: 'absolute',
    left: 8,
    top: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(0,0,0,0.5)',
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: Radii.pill,
  },
  videoBadgeText: {
    ...Typography.micro,
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '600',
  },
});
