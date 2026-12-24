import { Platform, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { LETTER_V } from '@/components/play/drawings/cards';
import { useGameFont } from '@/data/play-font';
import { GAME_FONT } from '@/data/play-font-name';
import { gameNameKey } from '@/data/play-model';
import type { ClothId } from '@/data/play-theme';
import { t } from '@/i18n';

/** The i18n key of a game's name, the two played in a chat's messages included. */
export const foldNameKey = (id: ClothId) => (id === 'truths' ? 'game.title' : id === 'bowling' ? 'bowling.title' : gameNameKey(id));

/** How wide a letter of the face gets, on average over a word, in its own size. */
const WIDE = 0.64;
/** How much of a line is under the foot of its letters: Android has no baseline for a drawing, so it is stood there. */
const DROP = 0.103;

/**
 * A game's name on its cloth, in the games' own face; in the theme's bold until
 * that arrives. Given the `room` it has, it gives way to it: no word is cut in
 * two, and with `whole` the name stays on one line.
 */
export function GameName({ id, size: wanted, color, room, whole }: { id: ClothId; size: number; color: string; room?: number; whole?: boolean }) {
  const { fontScale } = useWindowDimensions();
  const ready = useGameFont() === 'ready';
  const name = t(foldNameKey(id));
  const longest = whole ? name.length : Math.max(...name.split(' ').map((word) => word.length));
  const size = room ? Math.min(wanted, room / (longest * WIDE * fontScale)) : wanted;
  const letters = [styles.name, ready ? styles.face : styles.bold, { color, fontSize: size, lineHeight: size * 1.06 }];
  if (!ready || !name.startsWith('V')) return <Text style={letters}>{name}</Text>;

  // The face's V reads as a U, so this one is drawn. Word by word, so that a
  // name too long for its place still breaks where it should.
  const [first, ...rest] = name.split(' ');
  const cap = size * fontScale * 0.7;
  return (
    <View accessible accessibilityRole="text" accessibilityLabel={name} style={[styles.words, { columnGap: size * fontScale * 0.25 }]}>
      <View style={styles.word}>
        <Svg width={cap} height={cap} viewBox="0 0 60 60" style={Platform.OS === 'android' ? { marginBottom: size * fontScale * DROP } : null}>
          <Path d={LETTER_V} fill={color} />
        </Svg>
        <Text style={letters}>{first.slice(1)}</Text>
      </View>
      {rest.map((word, i) => (
        <Text key={i} style={letters}>{word}</Text>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  // The face is one weight, already extra bold: Android would thicken it again.
  face: { fontFamily: GAME_FONT, fontWeight: 'normal' },
  bold: { fontWeight: '800' },
  name: { letterSpacing: Platform.OS === 'android' ? 0 : -0.3, includeFontPadding: false },
  words: { flexDirection: 'row', flexWrap: 'wrap' },
  word: { flexDirection: 'row', alignItems: Platform.OS === 'android' ? 'flex-end' : 'baseline' },
});
