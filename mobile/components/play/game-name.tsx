import { Platform, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { LETTER_V } from '@/components/play/drawings/cards';
import { useGameFont } from '@/data/play-font';
import { GAME_FONT } from '@/data/play-font-name';
import { gameNameKey } from '@/data/play-model';
import type { ClothId } from '@/data/play-theme';
import { t } from '@/i18n';

/** A game's name on its cloth, in the games' own face; in the theme's bold until that arrives. */
export function GameName({ id, size, color }: { id: ClothId; size: number; color: string }) {
  const { fontScale } = useWindowDimensions();
  const ready = useGameFont() === 'ready';
  const name = t(id === 'truths' ? 'game.title' : gameNameKey(id));
  const letters = [styles.name, ready ? styles.face : styles.bold, { color, fontSize: size, lineHeight: size * 1.06 }];
  if (!ready || !name.startsWith('V')) return <Text style={letters}>{name}</Text>;

  // The face's V reads as a U, so this one is drawn. Word by word, so that a
  // name too long for its place still breaks where it should.
  const [first, ...rest] = name.split(' ');
  const cap = size * fontScale * 0.7;
  return (
    <View accessible accessibilityRole="text" accessibilityLabel={name} style={[styles.words, { columnGap: size * fontScale * 0.25 }]}>
      <View style={styles.word}>
        <Svg width={cap} height={cap} viewBox="0 0 60 60" style={{ marginRight: size * fontScale * 0.04 }}>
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
  word: { flexDirection: 'row', alignItems: 'baseline' },
});
