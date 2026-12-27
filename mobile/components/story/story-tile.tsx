import Ionicons from '@expo/vector-icons/Ionicons';
import * as Haptics from 'expo-haptics';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';

import { StoryVignette } from '@/components/story/story-vignette';
import { Avatar } from '@/components/ui/avatar';
import { CachedImage } from '@/components/ui/cached-image';
import { Text } from '@/components/ui/text';
import { CameraColors, Radii, Spacing, Typography } from '@/constants/theme';
import type { Story } from '@/data/mock';
import { removeStoryLocal } from '@/data/story-store';
import { useZoomFrom } from '@/hooks/use-zoom-from';
import { t } from '@/i18n';

const KIND = { video: 'play', audio: 'mic', poll: 'stats-chart', question: 'help' } as const;

/** A story as the picture it is, from edge to edge, with who and when written on it. `lead` has the row to itself. */
export function StoryTile({ story, width, height, lead }: { story: Story; width: number; height: number; lead?: boolean }) {
  const { ref, open } = useZoomFrom(story.id, 0);
  const scale = useSharedValue(1);
  const anim = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  const picture = !!story.coverUri && story.kind !== 'poll' && story.kind !== 'question' && story.kind !== 'audio';
  const icon = KIND[story.kind as keyof typeof KIND];
  const seconds = story.kind === 'audio' ? (story.audioSec ?? story.durationSec) : story.kind === 'video' ? story.durationSec : 0;

  return (
    <Pressable
      onPressIn={() => (scale.value = withSpring(0.98, { damping: 16, stiffness: 280 }))}
      onPressOut={() => (scale.value = withSpring(1, { damping: 14, stiffness: 220 }))}
      onPress={() => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        void open('/story/[id]', { id: story.id });
      }}
      accessibilityRole="button"
      accessibilityLabel={`${t('stories.open_story', { name: story.user })}, ${story.postedAt}${story.isViewed ? `, ${t('stories.viewed')}` : ''}`}
    >
      <Animated.View ref={ref} style={[styles.tile, { width, height }, !picture && { backgroundColor: story.kind === 'audio' ? CameraColors.surface : story.accent }, anim]}>
        {picture ? (
          <CachedImage url={story.coverUri} style={StyleSheet.absoluteFill} contentFit="cover" onExpired={() => removeStoryLocal(story.id)} />
        ) : (
          <View style={styles.said}>
            {story.kind === 'audio' ? <Ionicons name="mic" size={lead ? 52 : 38} color={CameraColors.onStage} /> : null}
            <Text style={[styles.words, lead && styles.wordsLead]} numberOfLines={5}>
              {story.caption || story.user}
            </Text>
          </View>
        )}
        <StoryVignette />
        <View style={styles.who}>
          <Avatar uri={story.avatarUri} id={story.authorId} username={story.username} size={lead ? 40 : 32} style={styles.face} />
          <View style={styles.names}>
            <Text style={[styles.name, lead && styles.nameLead]} numberOfLines={1}>
              {story.user}
            </Text>
            <Text style={styles.when} numberOfLines={1}>
              {story.postedAt}
            </Text>
          </View>
          {icon ? (
            <View style={styles.kind}>
              <Ionicons name={icon} size={13} color={CameraColors.onStage} />
              {seconds ? <Text style={styles.kindText}>{seconds}s</Text> : null}
            </View>
          ) : null}
        </View>
        {picture && story.caption ? (
          <Text style={[styles.caption, lead && styles.captionLead]} numberOfLines={2}>
            {story.caption}
          </Text>
        ) : null}
      </Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  tile: { overflow: 'hidden', backgroundColor: CameraColors.surface },
  said: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: Spacing.sm, padding: Spacing.lg },
  words: { ...Typography.h3, fontWeight: '700', color: CameraColors.onStage, textAlign: 'center' },
  wordsLead: { fontSize: 28, lineHeight: 35, fontWeight: '800' },
  who: { position: 'absolute', top: Spacing.md, left: Spacing.md, right: Spacing.md, flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  face: { borderRadius: Radii.pill },
  names: { flex: 1 },
  name: { ...Typography.label, fontWeight: '700', color: CameraColors.onStage },
  nameLead: { ...Typography.name },
  when: { ...Typography.micro, color: CameraColors.onStage },
  kind: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  kindText: { ...Typography.micro, fontWeight: '700', color: CameraColors.onStage },
  caption: { ...Typography.label, color: CameraColors.onStage, position: 'absolute', left: Spacing.md, right: Spacing.md, bottom: Spacing.md },
  captionLead: { ...Typography.bodyStrong, bottom: Spacing.lg },
});
