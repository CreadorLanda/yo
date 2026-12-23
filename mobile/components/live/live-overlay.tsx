import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  FadeInDown,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

import { useLiveLook } from '@/components/live/live-parts';
import { Avatar } from '@/components/ui/avatar';
import { Text } from '@/components/ui/text';
import { CameraColors, Spacing, Typography } from '@/constants/theme';
import type { LiveComment, LiveWatcher } from '@/data/api/lives';
import { t } from '@/i18n';

/** The live colour: badges, the go-live button, the heart. */
export const LIVE_RED = CameraColors.live;

/** How many comments sit over the live at once. More than this is noise. */
const VISIBLE = 7;

/**
 * What is being said, at the bottom left, newest last, the older ones fading as
 * they climb. No bubbles: the face tells one from the next, and a pile of boxes
 * would hide the live. A long press is how moderators act on one; the author can
 * take back their own.
 */
export function CommentStream({
  comments,
  note,
  most = VISIBLE,
  onLongPress,
}: {
  comments: LiveComment[];
  /** A line from the app itself, shown first: the encryption notice. */
  note?: string;
  /** How many fit: fewer when a game shares the screen. */
  most?: number;
  onLongPress: (c: LiveComment) => void;
}) {
  const look = useLiveLook();
  const shown = comments.slice(-most);
  const lifted = look.picture ? styles.lifted : null;
  return (
    <View style={styles.stream} pointerEvents="box-none">
      {note && comments.length < most ? (
        <View style={styles.note}>
          <Ionicons name="lock-open-outline" size={13} color={look.soft} style={styles.noteIcon} />
          <Text style={[styles.noteText, lifted, { color: look.soft }]}>{note}</Text>
        </View>
      ) : null}
      {shown.map((c, i) => {
        const opacity = 0.5 + (0.5 * (i + 1)) / shown.length;
        if (c.joined) {
          return (
            <Animated.View key={c.id} entering={FadeInDown.duration(160)} style={[styles.line, { opacity }]}>
              <Avatar uri={c.avatar_url} id={c.user_id} username={c.name} size={20} />
              <Text style={[styles.arrival, lifted, { color: look.soft }]} numberOfLines={1}>
                {t('live.came_in', { name: c.name || t('call.someone') })}
              </Text>
            </Animated.View>
          );
        }
        return (
          <Animated.View key={c.id} entering={FadeInDown.duration(160)} style={{ opacity }}>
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
      })}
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
  stream: { gap: Spacing.sm, alignItems: 'flex-start' },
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
