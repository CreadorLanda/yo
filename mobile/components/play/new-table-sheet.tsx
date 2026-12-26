import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { PlaySheet, plural, TableButton } from '@/components/play/bits';
import { useStrangerRules } from '@/components/play/consent';
import { HelioFace } from '@/components/play/helio';
import { GameTile } from '@/components/play/game-tile';
import { useTable } from '@/components/play/table-theme';
import { Text } from '@/components/ui/text';
import { Radii, Sizes, Spacing, Typography } from '@/constants/theme';
import { openTable, playHome, type PlayGame, type TableAccess } from '@/data/api/play';
import { ApiError } from '@/data/api/client';
import { HELIO } from '@/data/helio';
import { accessKey, gameWord, forTwo } from '@/data/play-model';
import { showTable, usePlay } from '@/data/play-store';
import { t } from '@/i18n';

const ACCESS: TableAccess[] = ['friends', 'ask', 'open'];

/** Who may come in, one choice of three, with what it means under it. A chat's table has that chat where others have friends. */
export function AccessPicker({ value, fromChat = false, onChange }: { value: TableAccess; fromChat?: boolean; onChange: (a: TableAccess) => void }) {
  const c = useTable();
  const words = (access: TableAccess) => accessKey({ access, from_chat: fromChat });
  return (
    <View style={{ gap: Spacing.sm }}>
      <Text style={[Typography.label, { color: c.soft }]}>{t('play.who_joins')}</Text>
      <View style={[styles.segments, { backgroundColor: c.quiet }]} accessibilityRole="radiogroup" accessibilityLabel={t('play.who_joins')}>
        {ACCESS.map((a) => {
          const on = a === value;
          return (
            <Pressable
              key={a}
              onPress={() => onChange(a)}
              style={[styles.segment, on && { backgroundColor: c.on }]}
              accessibilityRole="radio"
              aria-checked={on}
              accessibilityLabel={`${t(words(a))}. ${t(`${words(a)}_hint`)}`}
            >
              <Text style={[Typography.label, styles.segmentText, { color: on ? c.onInk : c.text }]}>
                {t(words(a))}
              </Text>
            </Pressable>
          );
        })}
      </View>
      <Text style={[Typography.caption, styles.hint, { color: c.soft }]}>{t(`${words(value)}_hint`)}</Text>
    </View>
  );
}

/** From a game to a game: open a table, or be matched with someone. */
export function NewTableSheet({ game, onClose }: { game: PlayGame | null; onClose: () => void }) {
  const c = useTable();
  const [access, setAccess] = useState<TableAccess>('friends');
  const [busy, setBusy] = useState(false);
  const { guard, sheet } = useStrangerRules();
  const founder = !!usePlay().home?.founders?.includes(HELIO);
  // Keeps drawing the game while the sheet slides away.
  const [shown, setShown] = useState(game);
  if (game && game !== shown) setShown(game);
  if (!shown) return sheet;

  const open = () =>
    guard(async () => {
      setBusy(true);
      try {
        const table = await openTable({ game: shown.id, access });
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
        <GameTile bare game={shown.id} line={t(`play.about_${gameWord(shown.id)}`)} height={148} style={styles.head} />
        <AccessPicker value={access} onChange={setAccess} />
        <View style={styles.actions}>
          <TableButton tone="main" label={t('play.open_table')} busy={busy} onPress={() => void open()} />
          {shown.id === 'chess' && founder ? <FounderRow onPress={() => { onClose(); router.push('/play/helio'); }} /> : null}
          {forTwo(shown.id) ? (
            <Pressable
              onPress={() => void match()}
              style={({ pressed }) => [styles.match, { borderColor: c.line }, pressed && { backgroundColor: c.quiet }]}
              accessibilityRole="button"
            >
              <Ionicons name="shuffle" size={22} color={c.text} />
              <View style={{ flex: 1 }}>
                <Text style={[Typography.bodyStrong, { color: c.text }]}>{t('play.quick')}</Text>
                <Text style={[Typography.caption, { color: c.soft }]}>
                  {shown.waiting > 0 ? plural('play.quick_waiting', shown.waiting) : t('play.quick_hint')}
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={c.soft} />
            </Pressable>
          ) : null}
        </View>
      </PlaySheet>
      {sheet}
    </>
  );
}

/** The door to a game against Hélio. */
export function FounderRow({ onPress }: { onPress: () => void }) {
  const c = useTable();
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.match, styles.founder, { borderColor: c.line }, pressed && { backgroundColor: c.quiet }]} accessibilityRole="button">
      <HelioFace size={64} />
      <View style={{ flex: 1 }}>
        <Text style={[Typography.bodyStrong, { color: c.text }]}>{t('play.founder_play')}</Text>
        <Text style={[Typography.caption, { color: c.soft }]}>{t('play.founder_line')}</Text>
      </View>
      <Ionicons name="chevron-forward" size={18} color={c.soft} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  founder: { paddingLeft: Spacing.sm, paddingVertical: Spacing.xs },
  head: { marginBottom: Spacing.lg },
  segments: { flexDirection: 'row', borderRadius: Radii.lg, padding: 3 },
  segment: { flex: 1, minHeight: Sizes.iconButton, alignItems: 'center', justifyContent: 'center', borderRadius: Radii.md, padding: Spacing.xs },
  segmentText: { textAlign: 'center' },
  hint: { minHeight: 36 },
  actions: { gap: Spacing.md, marginTop: Spacing.lg },
  match: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, borderWidth: 1, borderRadius: Radii.lg, paddingHorizontal: Spacing.lg, paddingVertical: Spacing.md, minHeight: 60 },
});
