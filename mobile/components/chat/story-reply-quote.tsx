import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { CachedImage } from '@/components/ui/cached-image';
import { Text } from '@/components/ui/text';
import { Radii, Typography } from '@/constants/theme';
import { mediaFileURL } from '@/data/api/media';
import { bubbleInk } from '@/data/bubble-ink';
import type { StoryReplyRef } from '@/data/link-preview';
import { useZoomFrom, type ZoomOpen } from '@/hooks/use-zoom-from';
import { useTheme } from '@/hooks/use-theme';
import { t } from '@/i18n';

/**
 * The story a private reply answers, above the reply's text (#522).
 *
 * Drawn like a reply quote, with the story's picture on the side. Tapping it
 * opens the story; once the story has gone the picture goes too and the
 * quote says so, rather than opening someone else's story in its place.
 */
export function StoryReplyQuote({
  story,
  mine,
  onPress,
}: {
  story: StoryReplyRef;
  mine: boolean;
  /** `open` goes there out of the thumbnail. */
  onPress?: (story: StoryReplyRef, open: ZoomOpen) => void;
}) {
  const { colors, chat, layout } = useTheme();
  const ink = bubbleInk(colors, chat, mine);
  const [gone, setGone] = useState(false);
  const { ref, open } = useZoomFrom(story.id, 6);
  const showPicture = !gone && !!story.media && story.kind !== 'video';

  return (
    <Pressable
      onPress={onPress ? () => onPress(story, open) : undefined}
      disabled={!onPress}
      accessibilityRole="button"
      accessibilityLabel={t('chat.story_reply_label')}
      accessibilityHint={t('chat.story_reply_hint')}
      style={({ pressed }) => [
        styles.quote,
        { backgroundColor: ink.fill, borderRadius: Math.max(6, layout.bubbleRadius - 9), opacity: pressed ? 0.7 : 1 },
      ]}
    >
      <View ref={ref} style={[styles.thumb, { backgroundColor: ink.fill }]}>
        {showPicture ? (
          <CachedImage
            url={mediaFileURL(story.media!)}
            style={StyleSheet.absoluteFill}
            contentFit="cover"
            onExpired={() => setGone(true)}
          />
        ) : (
          <Ionicons
            name={gone ? 'time-outline' : story.kind === 'video' ? 'play' : 'aperture-outline'}
            size={16}
            color={ink.soft}
          />
        )}
      </View>
      <View style={styles.words}>
        <Text style={[styles.title, { color: ink.accent }]} numberOfLines={1}>
          {t('chat.story_reply_label')}
        </Text>
        <Text style={[styles.detail, { color: ink.soft }]} numberOfLines={1}>
          {gone ? t('chat.story_reply_gone') : mine ? t('chat.story_reply_mine') : t('chat.story_reply_theirs')}
        </Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  quote: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 6,
    paddingRight: 12,
    marginHorizontal: -5,
    marginTop: -1,
    marginBottom: 6,
  },
  thumb: {
    width: 30,
    height: 44,
    borderRadius: Radii.sm,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  words: { flexShrink: 1, gap: 2 },
  title: { ...Typography.caption, fontWeight: '700' },
  detail: { ...Typography.caption },
});
