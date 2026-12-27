import Ionicons from '@expo/vector-icons/Ionicons';
import * as Haptics from 'expo-haptics';
import type { ReactNode, Ref } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';

import { StoryVignette } from '@/components/story/story-vignette';
import { Avatar } from '@/components/ui/avatar';
import { CachedImage } from '@/components/ui/cached-image';
import { Text } from '@/components/ui/text';
import { CameraColors, Radii, Spacing, Typography } from '@/constants/theme';
import type { Story } from '@/data/mock';
import type { StoryTeller } from '@/data/story-pages';
import { removeStoryLocal } from '@/data/story-store';
import { useZoomFrom } from '@/hooks/use-zoom-from';
import { t } from '@/i18n';

const KIND = { video: 'play', audio: 'mic', poll: 'stats-chart', question: 'help' } as const;

type Box = { width: number; height: number; /** It has the row to itself. */ lead?: boolean };

/** What the page of the stories is made of: a picture from edge to edge, with who and when written on it. */
export function PictureTile({
  tileRef,
  width,
  height,
  lead,
  ground,
  picture,
  who,
  when,
  mark,
  caption,
  over,
  label,
  onPress,
}: Box & {
  tileRef?: Ref<View>;
  ground?: string;
  /** What fills it. */
  picture: ReactNode;
  who: { name: string; username: string; id?: string; avatar?: string };
  when: string;
  mark?: { icon: keyof typeof Ionicons.glyphMap; text?: string };
  caption?: string;
  /** Over everything, without taking the tap. */
  over?: ReactNode;
  label: string;
  onPress: () => void;
}) {
  const scale = useSharedValue(1);
  const anim = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  return (
    <Pressable
      onPressIn={() => (scale.value = withSpring(0.98, { damping: 16, stiffness: 280 }))}
      onPressOut={() => (scale.value = withSpring(1, { damping: 14, stiffness: 220 }))}
      onPress={() => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        onPress();
      }}
      accessibilityRole="button"
      accessibilityLabel={label}
    >
      <Animated.View ref={tileRef} style={[styles.tile, { width, height }, ground ? { backgroundColor: ground } : null, anim]}>
        {picture}
        <StoryVignette />
        <View style={styles.who}>
          <Avatar uri={who.avatar} id={who.id} username={who.username} size={lead ? 40 : 32} style={styles.face} />
          <View style={styles.names}>
            <Text style={[styles.name, lead && styles.nameLead]} numberOfLines={1}>
              {who.name}
            </Text>
            <Text style={styles.when} numberOfLines={1}>
              {when}
            </Text>
          </View>
          {mark ? (
            <View style={styles.kind}>
              <Ionicons name={mark.icon} size={13} color={CameraColors.onStage} />
              {mark.text ? <Text style={styles.kindText}>{mark.text}</Text> : null}
            </View>
          ) : null}
        </View>
        {caption ? (
          <Text style={[styles.caption, lead && styles.captionLead]} numberOfLines={2}>
            {caption}
          </Text>
        ) : null}
        {over}
      </Animated.View>
    </Pressable>
  );
}

/** More than these would be dots. */
const BARS = 12;

/** Somebody with stories: the first one not seen, and a bar for each there is, dim once it was. */
export function StoryTile({ teller, ...box }: Box & { teller: StoryTeller<Story> }) {
  const { next: story, stories, seen } = teller;
  const { ref, open } = useZoomFrom(story.id, 0);
  const picture = !!story.coverUri && story.kind !== 'poll' && story.kind !== 'question' && story.kind !== 'audio';
  const icon = KIND[story.kind as keyof typeof KIND];
  const seconds = story.kind === 'audio' ? (story.audioSec ?? story.durationSec) : story.kind === 'video' ? story.durationSec : 0;

  return (
    <PictureTile
      {...box}
      tileRef={ref}
      ground={picture ? undefined : story.kind === 'audio' ? CameraColors.surface : story.accent}
      picture={
        picture ? (
          <CachedImage url={story.coverUri} style={StyleSheet.absoluteFill} contentFit="cover" onExpired={() => removeStoryLocal(story.id)} />
        ) : (
          <View style={styles.said}>
            {story.kind === 'audio' ? <Ionicons name="mic" size={box.lead ? 52 : 38} color={CameraColors.onStage} /> : null}
            <Text style={[styles.words, box.lead && styles.wordsLead]} numberOfLines={5}>
              {story.caption || story.user}
            </Text>
          </View>
        )
      }
      who={{ name: story.user, username: story.username, id: story.authorId, avatar: story.avatarUri }}
      when={story.postedAt}
      mark={icon ? { icon, text: seconds ? `${seconds}s` : undefined } : undefined}
      caption={picture ? story.caption : undefined}
      over={
        stories.length > 1 ? (
          <View style={styles.bars} pointerEvents="none">
            {stories.slice(0, BARS).map((s) => (
              <View key={s.id} testID="story-bar" style={[styles.bar, s.isViewed && styles.barSeen]} />
            ))}
          </View>
        ) : undefined
      }
      label={`${t('stories.open_story', { name: story.user })}, ${stories.length > 1 ? `${t('stories.how_many', { count: stories.length })}, ` : ''}${story.postedAt}${seen ? `, ${t('stories.viewed')}` : ''}`}
      onPress={() => void open('/story/[id]', { id: story.id })}
    />
  );
}

const styles = StyleSheet.create({
  bars: { position: 'absolute', top: Spacing.xs + 1, left: Spacing.sm, right: Spacing.sm, flexDirection: 'row', gap: 3 },
  bar: { flex: 1, height: 2.5, borderRadius: Radii.pill, backgroundColor: CameraColors.onStage },
  barSeen: { opacity: 0.4 },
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
