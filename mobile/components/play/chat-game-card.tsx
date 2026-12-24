import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';

import { playError } from '@/components/play/consent';
import { GameArt } from '@/components/play/game-art';
import { GameGlass, useTable } from '@/components/play/table-theme';
import { Text } from '@/components/ui/text';
import { Radii, Spacing, Typography } from '@/constants/theme';
import { meetInChat, type GameId } from '@/data/api/play';
import { useCurrentUser } from '@/data/auth-store';
import { firstName, gameNameKey } from '@/data/play-model';
import { useChatTables } from '@/data/play-chat';
import { showTable } from '@/data/play-store';
import { showToast } from '@/data/toast-store';
import { t } from '@/i18n';

/**
 * A game sent in a chat. It is an open invitation rather than one table: a tap
 * leads to the table that is open now, or opens it and tells the chat, today
 * or next week.
 */
export function ChatGameCard({ chatId, game, onLongPress }: { chatId?: string; game: GameId; onLongPress?: () => void }) {
  const me = useCurrentUser()?.id;
  const table = useChatTables(chatId).find((c) => c.game === game);
  const [busy, setBusy] = useState(false);
  const c = useTable();
  const cloth = c.cloth[game];
  const name = t(gameNameKey(game));
  const others = table?.people.filter((p) => p.user_id !== me) ?? [];
  const status = !table
    ? t(`play.about_${game}`)
    : table.status === 'playing'
      ? `${t('play.at_table', { count: table.people.length, max: table.max_people })}, ${t('play.playing_now')}`
      : others.length === 1
        ? t('play.waiting_you', { name: firstName(others[0]) })
        : t('play.at_table', { count: table.people.length, max: table.max_people });
  const label = t(table ? (table.can === 'in' ? 'play.resume' : 'play.join') : 'play.play_now');

  const open = async () => {
    if (!chatId) return;
    setBusy(true);
    try {
      const at = await meetInChat(chatId, game);
      showTable(at);
      router.push(`/play/${at.id}`);
    } catch (e) {
      showToast(playError(e), 'error');
    } finally {
      setBusy(false);
    }
  };
  return (
    <Pressable
      onPress={() => void open()}
      onLongPress={onLongPress}
      disabled={busy || !chatId}
      style={({ pressed }) => [styles.card, pressed && { opacity: 0.92 }]}
      accessibilityRole="button"
      accessibilityLabel={`${name}. ${status.replace(/\.$/, '')}. ${label}`}
    >
      <GameGlass game={game} over="story" />
      <View style={styles.top}>
        <View style={styles.words}>
          <Text style={[Typography.h2, { color: cloth.ink }]} numberOfLines={1}>{name}</Text>
          <Text style={[Typography.caption, { color: cloth.soft }]} numberOfLines={3}>{status}</Text>
        </View>
        <GameArt game={game} size={76} />
      </View>
      <View style={[styles.go, { backgroundColor: c.main }]}>
        {busy ? <ActivityIndicator size="small" color={c.mainInk} /> : <Text style={[Typography.bodyStrong, { color: c.mainInk }]}>{label}</Text>}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { width: 252, maxWidth: '100%', borderRadius: Radii.lg, padding: Spacing.md, gap: Spacing.md, overflow: 'hidden' },
  top: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, minHeight: 76 },
  words: { flex: 1, gap: 2 },
  go: { minHeight: 42, borderRadius: Radii.md, alignItems: 'center', justifyContent: 'center' },
});
