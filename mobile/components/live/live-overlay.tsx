import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  FlatList,
  Pressable,
  StyleSheet,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';
import Animated, {
  Easing,
  FadeInDown,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

import { useLiveLook } from '@/components/live/live-parts';
import { plural } from '@/components/play/bits';
import { Avatar } from '@/components/ui/avatar';
import { Text } from '@/components/ui/text';
import { CameraColors, Radii, Spacing, Typography } from '@/constants/theme';
import type { LiveComment, LiveWatcher } from '@/data/api/lives';
import { commentsSince, newestCommentId } from '@/data/live-room';
import { t } from '@/i18n';

/** The live colour: badges, the go-live button, the heart. */
export const LIVE_RED = CameraColors.live;

/** The room comments take over the live: about four. More than this is noise. */
const HEIGHT = 190;
/** Further from the newest than this, someone is reading the older ones. */
const READING_FROM = 24;

/**
 * What is being said, at the bottom left, newest last, the older ones fading as
 * they climb. No bubbles: the face tells one from the next, and a pile of boxes
 * would hide the live. Pulling it down brings the older ones, and it then stays
 * where it is, saying how many have come since. A long press is how moderators
 * act on one; the author can take back their own.
 */
export function CommentStream({
  comments,
  note,
  height = HEIGHT,
  onLongPress,
}: {
  comments: LiveComment[];
  /** A line from the app itself, before the first comment: the encryption notice. */
  note?: string;
  /** How tall it may grow: less when a game shares the screen. */
  height?: number;
  onLongPress: (c: LiveComment) => void;
}) {
  const look = useLiveLook();
  const lifted = look.picture ? styles.lifted : null;
  const list = useRef<FlatList<LiveComment>>(null);
  const newestFirst = useMemo(() => [...comments].reverse(), [comments]);
  // The newest comment there was when they went up to read, or null.
  const [readFrom, setReadFrom] = useState<number | null>(null);
  const reading = readFrom !== null;
  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const up = e.nativeEvent.contentOffset.y > READING_FROM;
    if (up !== reading) setReadFrom(up ? newestCommentId(comments) : null);
  };
  const unseen = reading ? commentsSince(comments, readFrom) : 0;
  return (
    <View>
      <FlatList
        ref={list}
        inverted
        data={newestFirst}
        keyExtractor={(c) => String(c.id)}
        style={[styles.stream, { maxHeight: height }]}
        contentContainerStyle={styles.streamInside}
        showsVerticalScrollIndicator={false}
        onScroll={onScroll}
        scrollEventThrottle={32}
        maintainVisibleContentPosition={reading ? { minIndexForVisible: 0 } : undefined}
        ListFooterComponent={
          note ? (
            <View style={styles.note}>
              <Ionicons name="lock-open-outline" size={13} color={look.soft} style={styles.noteIcon} />
              <Text style={[styles.noteText, lifted, { color: look.soft }]}>{note}</Text>
            </View>
          ) : null
        }
        renderItem={({ item: c, index }) => {
          const opacity = reading ? 1 : Math.max(0.5, 1 - index * 0.13);
          // Only what has just been said comes in moving, not what is scrolled to.
          const entering = index === 0 ? FadeInDown.duration(160) : undefined;
          if (c.joined) {
            return (
              <Animated.View entering={entering} style={[styles.line, { opacity }]}>
                <Avatar uri={c.avatar_url} id={c.user_id} username={c.name} size={20} />
                <Text style={[styles.arrival, lifted, { color: look.soft }]} numberOfLines={1}>
                  {t('live.came_in', { name: c.name || t('call.someone') })}
                </Text>
              </Animated.View>
            );
          }
          return (
            <Animated.View entering={entering} style={{ opacity }}>
              <Pressable onLongPress={() => onLongPress(c)} delayLongPress={350} style={styles.comment}>
                <Avatar uri={c.avatar_url} id={c.user_id} username={c.name} size={30} />
                <View style={styles.said}>
                  <Text style={[styles.author, lifted, { color: look.soft }]} numberOfLines={1}>
                    {c.name || '…'}
                  </Text>
                  <Text style={[styles.body, lifted, { color: look.text }]}>{c.body}</Text>
                </View>
              </Pressable>
            </Animated.View>
          );
        }}
      />
      {reading ? (
        <Pressable
          onPress={() => list.current?.scrollToOffset({ offset: 0, animated: true })}
          style={[styles.latest, { backgroundColor: look.main }]}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel={t('live.latest_comments')}
        >
          <Ionicons name="arrow-down" size={14} color={look.mainInk} />
          {unseen ? <Text style={[styles.latestText, { color: look.mainInk }]}>{plural('live.new_comments', unseen)}</Text> : null}
        </Pressable>
      ) : null}
    </View>
  );
}

/** The last few people to come in, overlapping, and how many are watching. */
export function Watching({ faces, count }: { faces: LiveWatcher[]; count: number }) {
  const look = useLiveLook();
  // A count that went down without saying who left must not leave faces behind.
  const shown = faces.slice(0, count);
  return (
    <View style={[styles.watching, { backgroundColor: look.chip, borderColor: look.line }, shown.length > 0 && styles.withFaces]}>
      {shown.map((w, i) => (
        <View key={w.user_id} style={[styles.face, i > 0 && styles.overlap, { zIndex: shown.length - i }]}>
          <Avatar uri={w.avatar_url} id={w.user_id} username={w.name} size={26} />
        </View>
      ))}
      {shown.length ? null : <Ionicons name="eye" size={14} color={look.text} />}
      <Text style={[styles.count, { color: look.text }]}>{shortCount(count)}</Text>
    </View>
  );
}

/** 999, 1.2K, 13K: a number that keeps its width as a live grows. */
export function shortCount(n: number): string {
  if (n < 1000) return String(n);
  if (n < 10_000) return `${(Math.floor(n / 100) / 10).toFixed(1).replace(/\.0$/, '')}K`;
  if (n < 1_000_000) return `${Math.floor(n / 1000)}K`;
  return `${(Math.floor(n / 100_000) / 10).toFixed(1).replace(/\.0$/, '')}M`;
}

export type FloatingHeart = { id: number; drift: number };

/** One heart rising from the button and fading out. */
function Heart({ drift, onDone }: { drift: number; onDone: () => void }) {
  const at = useSharedValue(0);
  useEffect(() => {
    at.value = withTiming(1, { duration: 1800, easing: Easing.out(Easing.quad) }, (finished) => {
      if (finished) runOnJS(onDone)();
    });
  }, [at, onDone]);
  const style = useAnimatedStyle(() => ({
    opacity: at.value < 0.15 ? at.value / 0.15 : 1 - (at.value - 0.15) / 0.85,
    transform: [
      { translateY: -260 * at.value },
      { translateX: drift * Math.sin(at.value * Math.PI) },
      { scale: 0.6 + 0.6 * Math.min(1, at.value * 3) },
    ],
  }));
  return (
    <Animated.View style={[styles.heart, style]} pointerEvents="none">
      <Ionicons name="heart" size={30} color={LIVE_RED} />
    </Animated.View>
  );
}

export function HeartLayer({ hearts, onDone }: { hearts: FloatingHeart[]; onDone: (id: number) => void }) {
  return (
    <View style={styles.heartLayer} pointerEvents="none">
      {hearts.map((h) => (
        <Heart key={h.id} drift={h.drift} onDone={() => onDone(h.id)} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  stream: { flexGrow: 0 },
  // Full width: Android turns an inverted list both ways, and what does not
  // fill it ends up on the right.
  streamInside: { gap: Spacing.sm },
  latest: {
    position: 'absolute',
    bottom: 0,
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: Spacing.md,
    height: 30,
    borderRadius: Radii.pill,
  },
  latestText: { ...Typography.label },
  lifted: { textShadowColor: 'rgba(0,0,0,0.55)', textShadowRadius: 4, textShadowOffset: { width: 0, height: 1 } },
  note: { flexDirection: 'row', gap: 6, maxWidth: '96%' },
  noteIcon: { marginTop: 1 },
  noteText: { ...Typography.micro, flexShrink: 1 },
  line: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, paddingLeft: 5 },
  arrival: { ...Typography.caption, flexShrink: 1 },
  comment: { flexDirection: 'row', gap: Spacing.sm, maxWidth: '100%' },
  said: { flexShrink: 1 },
  author: { ...Typography.caption },
  body: { ...Typography.callout },
  watching: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    height: 34,
    paddingHorizontal: Spacing.md,
    borderRadius: 17,
    borderWidth: StyleSheet.hairlineWidth,
  },
  withFaces: { paddingLeft: 4 },
  face: { width: 26, height: 26 },
  overlap: { marginLeft: -15 },
  count: { ...Typography.label, fontVariant: ['tabular-nums'] },
  heartLayer: { position: 'absolute', right: 20, bottom: 0, width: 40, height: 1 },
  heart: { position: 'absolute', bottom: 0, left: 5 },
});
