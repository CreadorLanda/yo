import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { FadeOut, LinearTransition, ZoomIn } from 'react-native-reanimated';

import { Avatar } from '@/components/ui/avatar';
import { Text } from '@/components/ui/text';
import { PlayColors, Radii, Spacing, Typography } from '@/constants/theme';
import { facesOf, type Someone } from '@/data/web-games/table-look';
import { t } from '@/i18n';

const FACE = 26;
const RING = 2;

const nameOf = (p: Someone) => p.person.name || p.person.username;

/** Who is there, for somebody who does not see the faces. */
function said(people: readonly Someone[]): string {
  const say = (key: string, who: readonly Someone[]) => (who.length ? t(key, { names: who.map(nameOf).join(', ') }) : '');
  return [
    say('webgames.says_play', people.filter((p) => p.seat !== null && p.here)),
    say('webgames.says_gone', people.filter((p) => !p.here)),
    say('webgames.says_watch', people.filter((p) => p.seat === null)),
  ].filter(Boolean).join('. ');
}

/** The colour that this person has in the game. */
export const seatColor = (seat: number): string => PlayColors.seats[seat % PlayColors.seats.length];

/**
 * Who is at the table, on the strip of a game. Whoever plays has the colour of
 * their seat round them, the same as in the game, and whoever lost the network
 * is there still, faded: their seat is kept.
 */
export function TablePill({ people, speaking, still, onPress }: { people: readonly Someone[]; speaking: (user: string) => boolean; still: boolean; onPress: () => void }) {
  const { faces, more } = facesOf(people);
  return (
    <Pressable onPress={onPress} hitSlop={6} style={({ pressed }) => [styles.pill, pressed && styles.pressed]} accessibilityRole="button" accessibilityLabel={`${t('play.at_the_table')}. ${said(people)}`}>
      {faces.map((p, i) => (
        <Animated.View
          key={p.person.user_id}
          entering={still ? undefined : ZoomIn.duration(220)}
          exiting={still ? undefined : FadeOut.duration(140)}
          layout={still ? undefined : LinearTransition.duration(200)}
          style={[
            styles.face,
            i > 0 && styles.over,
            { zIndex: faces.length - i, borderColor: p.seat === null ? PlayColors.onScrimMuted : seatColor(p.seat) },
            speaking(p.person.user_id) && styles.speaks,
            !p.here && styles.gone,
          ]}
        >
          <View style={!p.here && styles.faded}>
            <Avatar uri={p.person.avatar} id={p.person.user_id} username={p.person.username} size={FACE - RING * 2} />
          </View>
          {p.here ? null : (
            <View style={styles.badge}>
              <Ionicons name="cloud-offline" size={9} color={PlayColors.onScrim} />
            </View>
          )}
        </Animated.View>
      ))}
      {more ? <Text style={[Typography.label, styles.more]} maxFontSizeMultiplier={1.2}>+{more}</Text> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  pill: { height: 38, borderRadius: Radii.pill, backgroundColor: PlayColors.scrim, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 6 },
  pressed: { opacity: 0.7 },
  face: { width: FACE, height: FACE, borderRadius: FACE / 2, borderWidth: RING, alignItems: 'center', justifyContent: 'center', backgroundColor: PlayColors.goldInk },
  over: { marginLeft: -7 },
  speaks: { borderColor: PlayColors.onScrim },
  gone: { borderStyle: 'dashed' },
  faded: { opacity: 0.35 },
  badge: { position: 'absolute', alignItems: 'center', justifyContent: 'center', left: 0, right: 0, top: 0, bottom: 0 },
  more: { color: PlayColors.onScrim, paddingHorizontal: Spacing.xs },
});
