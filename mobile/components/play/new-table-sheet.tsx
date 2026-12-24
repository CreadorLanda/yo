import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { PlaySheet, plural } from '@/components/play/bits';
import { useStrangerRules } from '@/components/play/consent';
import { GameArt } from '@/components/play/game-art';
import { GameGlass, useTable } from '@/components/play/table-theme';
import { PrimaryButton } from '@/components/ui/primary-button';
import { Text } from '@/components/ui/text';
import { Radii, Sizes, Spacing, Typography } from '@/constants/theme';
import { openTable, playHome, type PlayGame, type TableAccess } from '@/data/api/play';
import { ApiError } from '@/data/api/client';
import { gameNameKey } from '@/data/play-model';
import { showTable } from '@/data/play-store';
import { useTheme } from '@/hooks/use-theme';
import { t } from '@/i18n';

const ACCESS: TableAccess[] = ['friends', 'ask', 'open'];

/** Who may come in, one choice of three, with what it means under it. */
export function AccessPicker({ value, onChange }: { value: TableAccess; onChange: (a: TableAccess) => void }) {
  const { colors } = useTheme();
  return (
    <View style={{ gap: Spacing.sm }}>
      <Text style={[Typography.label, { color: colors.textSecondary }]}>{t('play.who_joins')}</Text>
      <View style={[styles.segments, { backgroundColor: colors.surfaceMuted }]}>
        {ACCESS.map((a) => {
          const on = a === value;
          return (
            <Pressable
              key={a}
              onPress={() => onChange(a)}
              style={[styles.segment, on && { backgroundColor: colors.primary }]}
              accessibilityRole="radio"
              aria-checked={on}
              accessibilityLabel={`${t(`play.access_${a}`)}. ${t(`play.access_${a}_hint`)}`}
            >
              <Text style={[Typography.label, { color: on ? colors.onPrimary : colors.text }]} numberOfLines={1}>
                {t(`play.access_${a}`)}
              </Text>
            </Pressable>
          );
        })}
      </View>
      <Text style={[Typography.caption, styles.hint, { color: colors.textSecondary }]}>{t(`play.access_${value}_hint`)}</Text>
    </View>
  );
}

/** From a game to a game: open a table, or be matched with someone. */
export function NewTableSheet({ game, chatId, onClose }: { game: PlayGame | null; chatId?: string; onClose: () => void }) {
  const { colors } = useTheme();
  const c = useTable();
  const [access, setAccess] = useState<TableAccess>('friends');
  const [busy, setBusy] = useState(false);
  const { guard, sheet } = useStrangerRules();
  // Keeps drawing the game while the sheet slides away.
  const [shown, setShown] = useState(game);
  if (game && game !== shown) setShown(game);
  if (!shown) return sheet;

  const open = () =>
    guard(async () => {
      setBusy(true);
      try {
        const table = await openTable({ game: shown.id, access, chat_id: chatId });
        showTable(table);
        onClose();
        router.push(`/play/${table.id}`);
      } finally {
        setBusy(false);
      }
    });

  const match = () =>
    guard(async () => {
      // Asked before the search screen opens, so the rules are read here.
      const home = await playHome();
      if (!home.settings.strangers_ok) throw new ApiError(403, 'consent_required', '');
      onClose();
      router.push({ pathname: '/play/match', params: { game: shown.id } });
    });

  return (
    <>
      <PlaySheet visible={!!game} onClose={onClose}>
        <View style={styles.head}>
          <GameGlass game={shown.id} over="sheet" />
          <View style={styles.headText}>
            <Text style={[Typography.h1, { color: c.cloth[shown.id].ink }]} accessibilityRole="header">
              {t(gameNameKey(shown.id))}
            </Text>
            <Text style={[Typography.callout, { color: c.cloth[shown.id].soft }]}>{t(`play.about_${shown.id}`)}</Text>
          </View>
          <GameArt game={shown.id} size={92} />
        </View>
        <AccessPicker value={access} onChange={setAccess} />
        <View style={styles.actions}>
          <PrimaryButton label={t('play.open_table')} loading={busy} onPress={() => void open()} />
          {chatId ? null : (
            <Pressable
              onPress={() => void match()}
              style={({ pressed }) => [styles.match, { borderColor: colors.border }, pressed && { backgroundColor: colors.surfaceMuted }]}
              accessibilityRole="button"
            >
              <Ionicons name="shuffle" size={22} color={colors.primary} />
              <View style={{ flex: 1 }}>
                <Text style={[Typography.bodyStrong, { color: colors.text }]}>{t('play.quick')}</Text>
                <Text style={[Typography.caption, { color: colors.textSecondary }]}>
                  {shown.waiting > 0 ? plural('play.quick_waiting', shown.waiting) : t('play.quick_hint')}
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
            </Pressable>
          )}
        </View>
      </PlaySheet>
      {sheet}
    </>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', borderRadius: Radii.xl, padding: Spacing.lg, marginBottom: Spacing.xl, overflow: 'hidden' },
  headText: { flex: 1, gap: Spacing.xs, paddingRight: Spacing.sm },
  segments: { flexDirection: 'row', borderRadius: Radii.lg, padding: 3 },
  segment: { flex: 1, minHeight: Sizes.iconButton, alignItems: 'center', justifyContent: 'center', borderRadius: Radii.md, paddingHorizontal: Spacing.xs },
  hint: { minHeight: 36 },
  actions: { gap: Spacing.md, marginTop: Spacing.lg },
  match: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, borderWidth: 1, borderRadius: Radii.lg, paddingHorizontal: Spacing.lg, paddingVertical: Spacing.md, minHeight: 60 },
});
