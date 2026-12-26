import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';

import { PlaySheet, TableButton } from '@/components/play/bits';
import { useTable } from '@/components/play/table-theme';
import { Avatar } from '@/components/ui/avatar';
import { Text } from '@/components/ui/text';
import { PlayColors, Radii, Sizes, Spacing, Typography } from '@/constants/theme';
import { scoreWords, type Placed, type Scope, type Standing } from '@/data/web-games/board-model';
import { standing } from '@/data/web-games/boards';
import type { WebGame } from '@/data/web-games/model';
import { getLocale, t } from '@/i18n';

/** The board of a game, in the app: whoever made the game does not see who is on it. */
export function BoardSheet({ game, chatId, visible, onClose }: { game: WebGame; chatId?: string; visible: boolean; onClose: () => void }) {
  const c = useTable();
  const scopes: Scope[] = chatId ? ['chat', 'friends', 'all'] : ['friends', 'all'];
  const [scope, setScope] = useState<Scope>(scopes[0]);
  const [board, setBoard] = useState(game.boards[0]?.id ?? '');
  const [it, setIt] = useState<{ of: string; is: Standing | null } | null>(null);
  const [again, setAgain] = useState(0);
  const of = `${board} ${scope} ${again}`;
  const last = useRef(of);
  useEffect(() => {
    if (!visible || !board) return;
    last.current = of;
    const done = (is: Standing | null) => {
      if (last.current === of) setIt({ of, is });
    };
    standing(game.id, board, scope, chatId).then(done, () => done(null));
  }, [visible, game.id, board, scope, chatId, of]);

  const lang = getLocale() === 'pt' ? 'pt' : 'en';
  const now = it?.of === of ? it : null;
  const far = now?.is?.me && !now.is.rows.some((r) => r.me) ? now.is.me : null;
  return (
    <PlaySheet visible={visible} onClose={onClose} title={game.boards.find((b) => b.id === board)?.name[lang] ?? t('webgames.board')} note={t('webgames.board_told')}>
      {game.boards.length > 1 ? <Choice of={game.boards.map((b) => ({ id: b.id, label: b.name[lang] }))} value={board} label={t('webgames.board')} onChange={setBoard} /> : null}
      <Choice of={scopes.map((s) => ({ id: s, label: t(`webgames.board_${s}`) }))} value={scope} label={t('webgames.board_line')} onChange={(s) => setScope(s as Scope)} />
      <View style={styles.list}>
        {!now ? (
          [0, 1, 2].map((i) => <View key={i} style={[styles.bone, { backgroundColor: c.quiet }]} />)
        ) : !now.is ? (
          <View style={styles.note}>
            <Text style={[Typography.callout, styles.middle, { color: c.soft }]}>{t('webgames.board_away')}</Text>
            <TableButton label={t('play.retry')} onPress={() => setAgain((n) => n + 1)} />
          </View>
        ) : now.is.rows.length ? (
          <Animated.View entering={FadeIn.duration(160)}>
            {now.is.rows.map((r) => <Row key={r.userId} row={r} unit={now.is!.unit} lang={lang} />)}
            {far ? <Row row={far} unit={now.is.unit} lang={lang} apart /> : null}
          </Animated.View>
        ) : (
          <Text style={[Typography.callout, styles.middle, styles.note, { color: c.soft }]}>{t('webgames.board_empty')}</Text>
        )}
      </View>
    </PlaySheet>
  );
}

function Choice({ of, value, label, onChange }: { of: { id: string; label: string }[]; value: string; label: string; onChange: (id: string) => void }) {
  const c = useTable();
  return (
    <View style={[styles.segments, { backgroundColor: c.quiet }]} accessibilityRole="radiogroup" accessibilityLabel={label}>
      {of.map((o) => (
        <Pressable key={o.id} onPress={() => onChange(o.id)} style={[styles.segment, o.id === value && { backgroundColor: c.on }]} accessibilityRole="radio" aria-checked={o.id === value}>
          <Text style={[Typography.label, styles.middle, { color: o.id === value ? c.onInk : c.text }]} numberOfLines={1}>{o.label}</Text>
        </Pressable>
      ))}
    </View>
  );
}

function Row({ row, unit, lang, apart }: { row: Placed; unit: string; lang: string; /** Too far down to be in the list. */ apart?: boolean }) {
  const c = useTable();
  const name = row.me ? t('play.you') : row.name;
  const score = scoreWords(row.score, unit, lang);
  return (
    <View
      style={[styles.row, row.me && { backgroundColor: c.pane }, apart && styles.apart]}
      accessible
      accessibilityLabel={t('webgames.board_row', { rank: row.rank, name, score })}
    >
      <View style={[styles.rank, row.rank === 1 && { backgroundColor: PlayColors.gold }]}>
        <Text style={[Typography.label, { color: row.rank === 1 ? PlayColors.goldInk : c.soft }]} maxFontSizeMultiplier={1.3}>{row.rank}</Text>
      </View>
      <Avatar uri={row.avatar} id={row.userId} username={row.username} size={38} />
      <Text style={[Typography.bodyStrong, styles.name, { color: c.text }]} numberOfLines={1}>{name}</Text>
      <Text style={[Typography.bodyStrong, { color: c.text }]}>{score}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  segments: { flexDirection: 'row', borderRadius: Radii.lg, padding: 3, marginBottom: Spacing.sm },
  segment: { flex: 1, minHeight: Sizes.hitTarget - 6, borderRadius: Radii.md, alignItems: 'center', justifyContent: 'center', paddingHorizontal: Spacing.sm },
  list: { marginTop: Spacing.sm, minHeight: 180 },
  bone: { height: 48, borderRadius: Radii.lg, marginBottom: Spacing.sm, opacity: 0.6 },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, minHeight: 54, borderRadius: Radii.lg, paddingHorizontal: Spacing.sm },
  apart: { marginTop: Spacing.md },
  rank: { minWidth: 26, height: 26, borderRadius: Radii.pill, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 5 },
  name: { flex: 1 },
  note: { paddingVertical: Spacing.xl, gap: Spacing.md },
  middle: { textAlign: 'center' },
});
