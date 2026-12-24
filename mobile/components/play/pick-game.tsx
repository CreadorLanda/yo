import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, StyleSheet, View } from 'react-native';

import { PlaySheet } from '@/components/play/bits';
import { GameArt } from '@/components/play/game-art';
import { GameGlass, useTable } from '@/components/play/table-theme';
import { Text } from '@/components/ui/text';
import { Radii, Spacing, Typography } from '@/constants/theme';
import type { GameId, PlaceKind } from '@/data/api/play';
import { gameNameKey } from '@/data/play-model';
import { t } from '@/i18n';

type Props = {
  visible: boolean;
  kind: PlaceKind;
  onClose: () => void;
  onPick: (game: GameId) => void;
  /** Two truths and a lie, played over the chat of a call for two. */
  onTruths?: () => void;
  /** Dark whatever the theme is, for a call. A live on the phone follows it. */
  dark?: boolean;
};

/** Choose a game without leaving the call or the live it will happen in. */
export function PickGameSheet({ visible, kind, onClose, onPick, onTruths, dark = true }: Props) {
  return (
    <PlaySheet visible={visible} onClose={onClose} title={t(`play.pick_in_${kind}`)} dark={dark}>
      <Choices kind={kind} onPick={onPick} onTruths={onTruths} />
    </PlaySheet>
  );
}

function Choices({ kind, onPick, onTruths }: Pick<Props, 'kind' | 'onPick' | 'onTruths'>) {
  const c = useTable();
  const poster = (game: GameId, art: number, wide = false) => (
    <Pressable
      key={game}
      onPress={() => onPick(game)}
      style={({ pressed }) => [styles.poster, wide ? styles.wide : styles.tall, pressed && styles.pressed]}
      accessibilityRole="button"
      accessibilityLabel={`${t(gameNameKey(game))}. ${t(`play.about_${game}`)}`}
    >
      <GameGlass game={game} over="sheet" />
      <View style={wide ? styles.artWide : styles.artTall} pointerEvents="none">
        <GameArt game={game} size={art} />
      </View>
      <Text style={[wide ? Typography.h1 : Typography.bodyStrong, { color: c.cloth[game].ink }]} numberOfLines={1}>
        {t(gameNameKey(game))}
      </Text>
    </Pressable>
  );
  return (
    <>
      <Text style={[styles.hint, { color: c.soft }]}>{t(`play.pick_in_${kind}_hint`)}</Text>
      <View style={styles.posters}>
        {poster('maka', 118, true)}
        <View style={styles.row}>
          {poster('chess', 84)}
          {poster('checkers', 74)}
          {poster('connect4', 70)}
        </View>
      </View>
      {onTruths ? (
        <Pressable
          onPress={onTruths}
          style={({ pressed }) => [styles.truths, { backgroundColor: c.quiet }, pressed && styles.pressed]}
          accessibilityRole="button"
        >
          <Ionicons name="chatbubbles-outline" size={22} color={c.text} />
          <Text style={[styles.truthsText, { color: c.text }]}>{t('game.title')}</Text>
          <Ionicons name="chevron-forward" size={18} color={c.soft} />
        </Pressable>
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  hint: { ...Typography.callout, marginBottom: Spacing.lg },
  posters: { gap: Spacing.sm },
  row: { flexDirection: 'row', gap: Spacing.sm },
  poster: { borderRadius: Radii.xl, overflow: 'hidden', padding: Spacing.md },
  wide: { height: 108, padding: Spacing.lg },
  tall: { flex: 1, height: 132 },
  artWide: { position: 'absolute', right: 2, top: 20 },
  artTall: { position: 'absolute', right: -4, bottom: -8 },
  pressed: { opacity: 0.85 },
  truths: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    minHeight: 56,
    marginTop: Spacing.sm,
    paddingHorizontal: Spacing.lg,
    borderRadius: Radii.lg,
  },
  truthsText: { ...Typography.bodyStrong, flex: 1 },
});
