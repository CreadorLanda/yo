import Ionicons from '@expo/vector-icons/Ionicons';
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { useId } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Stop } from 'react-native-svg';

import { Avatar } from '@/components/ui/avatar';
import { Text } from '@/components/ui/text';
import { Radii, Sizes, Spacing, Typography } from '@/constants/theme';
import type { Live } from '@/data/api/lives';
import type { Story } from '@/data/mock';
import { useProfile } from '@/data/profile-store';
import { byAuthor, type StoryTeller } from '@/data/story-pages';
import { askAboutFailed } from '@/data/failed-publish';
import { removeStoryLocal, retryStoryPublish } from '@/data/story-store';
import { useZoomFrom } from '@/hooks/use-zoom-from';
import { useTheme } from '@/hooks/use-theme';
import { t } from '@/i18n';

/** What the ring is wide, and the air between it and the face. */
const RING = 3.5;
const AIR = 3.5;
const ROUND = Sizes.storyFace + (RING + AIR) * 2;

/** Everybody with a story, one face each: yours, who is live, then who has something you have not seen. */
export function StoryFaces({ mine, others, lives }: { mine: Story[]; others: Story[]; lives: Live[] }) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
      <MyFace mine={mine} />
      {lives.map((live) => (
        <LiveFace key={`live:${live.id}`} live={live} />
      ))}
      {byAuthor(others).map((teller) => (
        <PersonFace key={teller.key} teller={teller} />
      ))}
    </ScrollView>
  );
}

function MyFace({ mine }: { mine: Story[] }) {
  const { colors } = useTheme();
  const profile = useProfile();
  const failed = mine.find((s) => s.uploadStatus === 'failed');
  const sending = mine.some((s) => s.uploadStatus === 'uploading');
  const shown = mine.find((s) => !s.uploadStatus);
  const { ref, open } = useZoomFrom(shown?.id ?? '', Radii.pill);
  const again = () => failed && askAboutFailed({ retry: () => retryStoryPublish(failed.id), discard: () => removeStoryLocal(failed.id) });
  const camera = () => {
    Haptics.selectionAsync();
    router.push('/camera');
  };
  return (
    <View>
      <Pressable
        onPress={() => {
          if (failed) again();
          else if (shown) void open('/story/[id]', { id: shown.id });
          else if (!sending) camera();
        }}
        onLongPress={camera}
        style={({ pressed }) => [styles.person, pressed && styles.pressed]}
        accessibilityRole="button"
        accessibilityLabel={failed ? `${t('stories.post_failed')}. ${t('stories.retry')}` : shown ? t('stories.your_frame') : t('stories.add_title')}
      >
        <Ring of={shown ? 'fresh' : 'none'} faceRef={ref}>
          <Avatar uri={profile.avatarUri} username={profile.username} size={Sizes.storyFace} style={styles.face} />
        </Ring>
        <Text style={[styles.name, { color: failed ? colors.danger : colors.text }]} numberOfLines={1}>
          {sending ? t('stories.uploading') : failed ? t('stories.retry') : t('stories.your_frame')}
        </Text>
      </Pressable>
      <Pressable
        onPress={failed ? again : camera}
        hitSlop={Spacing.sm}
        style={[styles.plus, { backgroundColor: failed ? colors.danger : colors.primary, borderColor: colors.background }]}
        accessibilityRole="button"
        accessibilityLabel={failed ? t('stories.retry') : t('stories.add_title')}
      >
        <Ionicons name={sending ? 'cloud-upload' : failed ? 'refresh' : 'add'} size={sending ? 14 : 19} color={colors.onPrimary} />
      </Pressable>
    </View>
  );
}

function PersonFace({ teller }: { teller: StoryTeller<Story> }) {
  const { colors } = useTheme();
  const { next, seen } = teller;
  const { ref, open } = useZoomFrom(next.id, Radii.pill);
  return (
    <Pressable
      onPress={() => {
        Haptics.selectionAsync();
        void open('/story/[id]', { id: next.id });
      }}
      style={({ pressed }) => [styles.person, pressed && styles.pressed]}
      accessibilityRole="button"
      accessibilityLabel={`${t('stories.open_story', { name: next.user })}${seen ? `, ${t('stories.viewed')}` : ''}`}
    >
      {/* A close-friends story keeps the colour of its list, seen or not. */}
      <Ring of={seen ? 'seen' : 'fresh'} color={next.closeColor} faceRef={ref}>
        <Avatar uri={next.avatarUri} id={next.authorId} username={next.username} size={Sizes.storyFace} style={styles.face} />
      </Ring>
      <Text style={[styles.name, { color: seen ? colors.textSecondary : colors.text }]} numberOfLines={1}>
        {next.user}
      </Text>
    </Pressable>
  );
}

function LiveFace({ live }: { live: Live }) {
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={() => {
        Haptics.selectionAsync();
        router.push(`/live/${live.id}`);
      }}
      style={({ pressed }) => [styles.person, pressed && styles.pressed]}
      accessibilityRole="button"
      accessibilityLabel={`${t('stories.live_badge')}: ${live.title || live.host_name}, ${t('stories.live_viewers', { count: live.viewers })}`}
    >
      <Ring of="fresh" color={colors.danger}>
        <Avatar uri={live.host_avatar} id={live.host_id} username={live.host_name} size={Sizes.storyFace} style={styles.face} />
      </Ring>
      <View style={[styles.live, { backgroundColor: colors.danger, borderColor: colors.background }]}>
        <Text style={[styles.liveText, { color: colors.onPrimary }]}>{t('stories.live_badge')}</Text>
      </View>
      <Text style={[styles.name, { color: colors.text }]} numberOfLines={1}>
        {live.host_name}
      </Text>
    </Pressable>
  );
}

/** The ring says whether there is something new: wide and in the colours of the theme, or a thin line. */
function Ring({ of, color, faceRef, children }: { of: 'fresh' | 'seen' | 'none'; color?: string; faceRef?: React.Ref<View>; children: React.ReactNode }) {
  const { colors } = useTheme();
  const id = useId().replace(/:/g, '');
  const wide = of === 'fresh' ? RING : 1.5;
  return (
    <View style={styles.ring}>
      {of === 'none' ? null : (
        <Svg width={ROUND} height={ROUND} style={StyleSheet.absoluteFill}>
          <Defs>
            <LinearGradient id={id} x1="0" y1="1" x2="1" y2="0">
              <Stop offset="0" stopColor={colors.info} />
              <Stop offset="0.55" stopColor={colors.primary} />
              <Stop offset="1" stopColor={colors.primary} />
            </LinearGradient>
          </Defs>
          <Circle
            cx={ROUND / 2}
            cy={ROUND / 2}
            r={(ROUND - wide) / 2}
            fill="none"
            strokeWidth={wide}
            stroke={color ?? (of === 'fresh' ? `url(#${id})` : colors.textMuted)}
            strokeOpacity={of === 'fresh' ? 1 : 0.6}
          />
        </Svg>
      )}
      <View ref={faceRef} collapsable={false} style={styles.face}>
        {children}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { paddingHorizontal: Spacing.md, gap: Spacing.xs, paddingBottom: Spacing.sm },
  person: { width: ROUND + Spacing.sm, alignItems: 'center', gap: Spacing.xs },
  pressed: { transform: [{ scale: 0.95 }] },
  ring: { width: ROUND, height: ROUND, alignItems: 'center', justifyContent: 'center' },
  face: { width: Sizes.storyFace, height: Sizes.storyFace, borderRadius: Radii.pill, overflow: 'hidden' },
  name: { ...Typography.caption, fontWeight: '500', maxWidth: ROUND + Spacing.xs },
  plus: {
    position: 'absolute',
    top: ROUND - 32,
    right: Spacing.xs,
    width: 30,
    height: 30,
    borderRadius: Radii.pill,
    borderWidth: 3,
    alignItems: 'center',
    justifyContent: 'center',
  },
  live: { position: 'absolute', top: ROUND - 17, borderRadius: Radii.sm, borderWidth: 2, paddingHorizontal: Spacing.xs + 2, paddingVertical: 1 },
  liveText: { ...Typography.micro, fontSize: 10, lineHeight: 13, fontWeight: '800', letterSpacing: 0.4 },
});
