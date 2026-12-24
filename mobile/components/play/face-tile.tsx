import Ionicons from '@expo/vector-icons/Ionicons';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { FadeOut, ZoomIn } from 'react-native-reanimated';

import { FaceVideo } from '@/components/play/face-video';
import { useTable } from '@/components/play/table-theme';
import { TurnRing } from '@/components/play/turn-ring';
import { Avatar } from '@/components/ui/avatar';
import { Text } from '@/components/ui/text';
import { CallColors, PlayColors, Radii, Spacing, Typography } from '@/constants/theme';
import type { PlayMatch, PlayPerson } from '@/data/api/play';
import type { FaceMedia } from '@/data/play-media';
import { firstName } from '@/data/play-model';
import { t } from '@/i18n';

/** What a reaction reads as: an emoji is itself, a phrase is translated. */
export const reactionText = (reaction: string) => (/^[a-z]+$/.test(reaction) ? t(`play.say_${reaction}`) : reaction);

/** In a tile narrower than this the name needs the room of a microphone that is off. */
const NARROW = 100;

/**
 * One person at the table. Large in the room, small in the row above a game,
 * always the same thing: their camera or their picture, their name, and the
 * edge that says it is their turn.
 */
export function FaceTile({
  person,
  me,
  face,
  w,
  h,
  match,
  skew,
  note,
  corner,
  cornerLabel,
  reaction,
  onPress,
}: {
  person: PlayPerson;
  me: boolean;
  face?: FaceMedia;
  w: number;
  h: number;
  /** Given only to the person whose turn it is. */
  match?: PlayMatch;
  skew: number;
  /** A second line under the name: watching, host. */
  note?: string;
  /** What they hold: cards left, their colour and clock. */
  corner?: ReactNode;
  /** The same in words: the tile is read as one thing. */
  cornerLabel?: string;
  reaction?: { id: string; reaction: string };
  onPress?: () => void;
}) {
  const c = useTable();
  const small = Math.min(w, h) < 130;
  const radius = small ? Radii.lg : Radii.xl;
  const live = !!face?.video;
  const full = me ? t('play.you') : person.name || person.username;
  const name = me || !small ? full : firstName(person);
  const phrase = reaction ? /^[a-z]+$/.test(reaction.reaction) : false;
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      style={[styles.tile, { width: w, height: h, borderRadius: radius, backgroundColor: c.pane }]}
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityLabel={[full, match ? t('play.turn_of', { name: full }) : note, cornerLabel].filter(Boolean).join('. ')}
    >
      {live && face ? (
        <FaceVideo face={face} mirror={me} />
      ) : (
        <View style={[styles.center, small ? { paddingTop: corner ? 18 : 0, paddingBottom: 20 } : { paddingBottom: 20 }]}>
          <Avatar uri={person.avatar} id={person.user_id} username={person.username} size={Math.min(120, Math.min(w, h) * (small ? 0.5 : 0.44), small && corner ? Math.max(24, h - 38) : 120)} />
        </View>
      )}
      <View style={[styles.label, small && styles.labelSmall]} pointerEvents="none">
        {face?.micOn ? (
          <Ionicons name="mic" size={small ? 12 : 14} color={face.speaking ? CallColors.speaking : PlayColors.onScrim} />
        ) : w >= NARROW ? (
          <Ionicons name="mic-off" size={small ? 12 : 14} color={PlayColors.onScrimMuted} />
        ) : null}
        <Text style={[small ? styles.nameSmall : styles.name]} numberOfLines={1}>
          {name}
        </Text>
        {note ? (
          <Text style={styles.note} numberOfLines={1}>
            {note}
          </Text>
        ) : null}
      </View>
      {corner ? (
        <View style={styles.corner} pointerEvents="none">
          {corner}
        </View>
      ) : null}
      {match ? <TurnRing match={match} skew={skew} w={w} h={h} radius={radius} /> : null}
      {reaction ? (
        <Animated.View
          key={reaction.id}
          entering={ZoomIn.duration(180)}
          exiting={FadeOut.duration(200)}
          style={styles.reaction}
          pointerEvents="none"
        >
          <View style={phrase ? styles.phrase : null}>
            <Text style={phrase ? styles.phraseText : { fontSize: small ? 40 : 64, lineHeight: small ? 50 : 78 }}>
              {reactionText(reaction.reaction)}
            </Text>
          </View>
        </Animated.View>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  tile: { overflow: 'hidden' },
  center: { ...StyleSheet.absoluteFillObject, alignItems: 'center', justifyContent: 'center' },
  label: {
    position: 'absolute',
    left: Spacing.sm,
    bottom: Spacing.sm,
    maxWidth: '88%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: Radii.pill,
    backgroundColor: PlayColors.scrim,
  },
  labelSmall: { left: 6, bottom: 6, paddingHorizontal: 7, paddingVertical: 2, gap: 3 },
  name: { ...Typography.label, color: PlayColors.onScrim, flexShrink: 1 },
  nameSmall: { ...Typography.micro, fontWeight: '600', color: PlayColors.onScrim, flexShrink: 1 },
  note: { ...Typography.micro, color: PlayColors.onScrimMuted },
  corner: { position: 'absolute', top: 9, right: 9 },
  reaction: { ...StyleSheet.absoluteFillObject, alignItems: 'center', justifyContent: 'center' },
  phrase: { backgroundColor: PlayColors.paper, borderRadius: Radii.lg, paddingHorizontal: Spacing.md, paddingVertical: Spacing.sm },
  phraseText: { ...Typography.bodyStrong, color: PlayColors.ink },
});
