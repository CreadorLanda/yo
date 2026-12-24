import Ionicons from '@expo/vector-icons/Ionicons';
import { memo, useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { OneByOne } from '@/components/chat/menu-motion';
import { GameMark } from '@/components/play/game-art';
import { Text } from '@/components/ui/text';
import { Radii, Spacing, Typography } from '@/constants/theme';
import type { GameId } from '@/data/api/play';
import { gameNameKey } from '@/data/play-model';
import { useOffered } from '@/data/play-offered';
import { useTheme } from '@/hooks/use-theme';
import { t } from '@/i18n';

export const ATTACH_ITEMS: { key: string; icon: keyof typeof Ionicons.glyphMap; color: string }[] = [
  { key: 'gallery', icon: 'images', color: '#EC4899' },
  { key: 'camera', icon: 'camera', color: '#F43F5E' },
  { key: 'document', icon: 'document-text', color: '#8B5CF6' },
  { key: 'location', icon: 'location', color: '#22C55E' },
  { key: 'make_sticker', icon: 'happy', color: '#F59E0B' },
  { key: 'poll', icon: 'stats-chart', color: '#F59E0B' },
];

/** What "+" opens in the keyboard's place: what can be sent, and the games under it. */
export const AttachPanel = memo(function AttachPanel({
  shown,
  below = 0,
  onPick,
  onGame,
}: {
  shown: boolean;
  /** How much of it, at the end, is under the edge of the screen. */
  below?: number;
  onPick: (key: string) => void;
  /** Absent where games are not possible: notes to self, a blocked chat. */
  onGame?: (game: GameId) => void;
}) {
  const { colors } = useTheme();
  const offered = useOffered();
  const drawn = useOneMore(shown && !!onGame, offered.length);
  return (
    <ScrollView
      style={styles.fill}
      contentContainerStyle={{ paddingBottom: below + Spacing.sm }}
      showsVerticalScrollIndicator={false}
      alwaysBounceVertical={false}
    >
      <View style={styles.tiles}>
        {ATTACH_ITEMS.map((item, i) => (
          <OneByOne key={item.key} at={i} when={shown} style={styles.tile}>
            <Pressable
              onPress={() => onPick(item.key)}
              style={({ pressed }) => [styles.press, pressed && styles.pressed]}
              accessibilityRole="button"
              accessibilityLabel={t(`chat.attach_${item.key}`)}
            >
              <View style={[styles.pill, { backgroundColor: colors.surfaceMuted }]}>
                <Ionicons name={item.icon} size={24} color={item.color} />
              </View>
              <Text style={[styles.name, { color: colors.textSecondary }]} numberOfLines={1}>
                {t(`chat.attach_${item.key}`)}
              </Text>
            </Pressable>
          </OneByOne>
        ))}
      </View>
      {onGame ? (
        <>
          <Text style={[styles.title, { color: colors.textSecondary }]}>{t('play.in_chat')}</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.games}>
            {offered.map((game, i) => (
              <OneByOne key={game} at={ATTACH_ITEMS.length + i} when={shown}>
                <Pressable
                  onPress={() => onGame(game)}
                  style={({ pressed }) => [styles.game, pressed && styles.pressed]}
                  accessibilityRole="button"
                  accessibilityLabel={`${t('play.in_chat')}: ${t(gameNameKey(game))}`}
                >
                  <View style={[styles.disc, { backgroundColor: colors.surfaceMuted }]}>
                    {i < drawn ? <GameMark game={game} size={34} /> : null}
                  </View>
                  <Text style={[styles.name, { color: colors.textSecondary }]} numberOfLines={1}>
                    {t(gameNameKey(game))}
                  </Text>
                </Pressable>
              </OneByOne>
            ))}
          </ScrollView>
        </>
      ) : null}
    </ScrollView>
  );
});

/** The panel is on its way up until then, and nothing is to hold it. */
const ARRIVED_MS = 260;
const EACH_MS = 30;

/**
 * How many of `all` to draw: one more each time, from when the panel is up.
 * Read all at once, the drawings of the games stopped everything for half a second.
 */
function useOneMore(on: boolean, all: number): number {
  const [n, setN] = useState(0);
  useEffect(() => {
    if (!on || n >= all) return;
    const timer = setTimeout(() => setN(n + 1), n ? EACH_MS : ARRIVED_MS);
    return () => clearTimeout(timer);
  }, [on, n, all]);
  return n;
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: Spacing.md },
  // Three to a row: the six tiles fill two rows, no empty cell at the end.
  tile: { width: '33.333%', padding: Spacing.xs },
  press: { gap: Spacing.xs },
  pressed: { opacity: 0.7, transform: [{ scale: 0.94 }] },
  pill: { height: 52, borderRadius: Radii.lg, alignItems: 'center', justifyContent: 'center' },
  name: { ...Typography.caption, textAlign: 'center' },
  title: { ...Typography.label, paddingHorizontal: Spacing.lg, marginTop: Spacing.sm, marginBottom: Spacing.sm },
  games: { paddingHorizontal: Spacing.md },
  game: { width: 76, alignItems: 'center', gap: Spacing.xs },
  disc: { width: 56, height: 56, borderRadius: 28, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
});
