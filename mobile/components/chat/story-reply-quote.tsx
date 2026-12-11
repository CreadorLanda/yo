import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { CachedImage } from '@/components/ui/cached-image';
import { Text } from '@/components/ui/text';
import { Radii, Typography } from '@/constants/theme';
import { mediaFileURL } from '@/data/api/media';
import type { StoryReplyRef } from '@/data/link-preview';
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
  onPress?: (story: StoryReplyRef) => void;
}) {
  const { colors } = useTheme();
  const [gone, setGone] = useState(false);
  const accent = mine ? 'rgba(255,255,255,0.9)' : colors.primary;
  const soft = mine ? 'rgba(255,255,255,0.7)' : colors.textSecondary;
  const showPicture = !gone && !!story.media && story.kind !== 'video';

  return (
    <Pressable
      onPress={onPress ? () => onPress(story) : undefined}
      disabled={!onPress}
      accessibilityRole="button"
      accessibilityLabel={t('chat.story_reply_label')}
      accessibilityHint={t('chat.story_reply_hint')}
      style={[
        styles.quote,
        {
          backgroundColor: mine ? 'rgba(0,0,0,0.12)' : colors.surfaceMuted,
          borderLeftColor: mine ? 'rgba(255,255,255,0.55)' : colors.primary,
        },
      ]}
    >
      <View style={[styles.thumb, { backgroundColor: mine ? 'rgba(0,0,0,0.2)' : colors.surface }]}>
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
            color={soft}
          />
        )}
      </View>
      <View style={styles.words}>
        <Text style={[styles.title, { color: accent }]} numberOfLines={1}>
          {t('chat.story_reply_label')}
        </Text>
        <Text style={[styles.detail, { color: soft }]} numberOfLines={1}>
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
    gap: 8,
    borderLeftWidth: 3,
    borderRadius: Radii.sm,
    padding: 5,
    paddingRight: 10,
    marginBottom: 5,
  },
  thumb: {
    width: 30,
    height: 44,
    borderRadius: 4,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  words: { flexShrink: 1, gap: 2 },
  title: { ...Typography.micro, fontWeight: '700' },
  detail: { ...Typography.micro, lineHeight: 16 },
});
