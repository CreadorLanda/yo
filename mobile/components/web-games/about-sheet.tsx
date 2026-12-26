import Ionicons from '@expo/vector-icons/Ionicons';
import { router, type Href } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { NeverSees, PermissionRow, Points } from '@/components/creations/permission-row';
import { TestMark } from '@/components/creations/test-mark';
import { PlaySheet, TableButton } from '@/components/play/bits';
import { useTable } from '@/components/play/table-theme';
import { Text } from '@/components/ui/text';
import { Radii, Spacing, Typography } from '@/constants/theme';
import { shownTo } from '@/data/creations/grants';
import { useInstalled, type Installed } from '@/data/creations/installed';
import { takeShot } from '@/data/creations/shot';
import type { WebGame } from '@/data/web-games/model';
import { getLocale, t } from '@/i18n';

type Row = { icon: keyof typeof Ionicons.glyphMap; text: string };

/**
 * What a game is told of whoever plays it, and what it can never reach. The
 * second list holds for every game: the page it runs in is closed to all of it.
 */
export function AboutGame({ game, from, visible, onClose, onBoard }: {
  game: WebGame;
  /** The first name of whoever sent the play it was opened with: the game was told. */
  from?: string;
  visible: boolean;
  onClose: () => void;
  /** Opens the board. It comes up when this has gone. */
  onBoard: () => void;
}) {
  const c = useTable();
  const it = useInstalled(game.id);
  const tests = it?.channel === 'beta' && !it.over;
  const [comments, setComments] = useState(false);
  const [board, setBoard] = useState(false);
  // The picture is of the game, and not of this sheet over it.
  const gone = () => {
    if (board) {
      setBoard(false);
      onBoard();
    }
    if (!comments) return;
    setComments(false);
    void takeShot(game.id).then(() => router.push({ pathname: '/testing/comment/[id]', params: { id: game.id } } as Href));
  };
  const told: Row[] = [
    { icon: 'person-outline', text: t('webgames.told_name') },
    ...(from ? [{ icon: 'mail-open-outline', text: t('webgames.told_from', { name: from }) } as const] : []),
    ...(game.seats > 1 ? [{ icon: 'people-outline', text: t('webgames.told_room') } as const] : []),
    { icon: 'color-palette-outline', text: t('webgames.told_theme') },
    { icon: 'bookmark-outline', text: t('webgames.told_kept') },
  ];
  const closed: Row[] = [
    { icon: 'chatbubble-outline', text: t('webgames.closed_messages') },
    { icon: 'people-outline', text: t('webgames.closed_people') },
    { icon: 'camera-outline', text: t('webgames.closed_phone') },
    { icon: 'globe-outline', text: t('webgames.closed_net') },
  ];
  return (
    <PlaySheet
      visible={visible}
      onClose={onClose}
      onGone={gone}
      title={game.name}
      foot={
        <>
          <TableButton label={t('webgames.keep_playing')} tone="main" onPress={onClose} />
          {tests ? <TableButton icon="chatbubble-ellipses-outline" label={t('testing.comment_to', { name: it.by.name })} onPress={() => { setComments(true); onClose(); }} /> : null}
        </>
      }
    >
      <View style={styles.body}>
        {tests ? <View style={styles.tested}><TestMark /></View> : null}
        <Text style={[Typography.callout, { color: c.soft }]}>
          {[game.about[getLocale() === 'pt' ? 'pt' : 'en'], game.by ? t('gallery.by', { name: game.by }) : t('webgames.made_by'), t('webgames.release', { release: game.release }), game.ageRating].filter(Boolean).join(' · ')}
        </Text>
        {game.boards.length ? <TableButton icon="trophy-outline" label={t('webgames.board')} onPress={() => { setBoard(true); onClose(); }} /> : null}
        {it ? <Allowed it={it} onClose={onClose} /> : (
          <>
            <List title={t('webgames.told')} rows={told} />
            <List title={t('webgames.closed')} rows={closed} off />
          </>
        )}
      </View>
    </PlaySheet>
  );
}

/** A game of a creator: what the person let it know and do, and the way to change it. */
function Allowed({ it, onClose }: { it: Installed; onClose: () => void }) {
  const shown = shownTo(it.id);
  return (
    <>
      <Points title={t('webgames.told')}>
        {it.permissions.includes('profile.basic') ? <PointLine icon="person-outline" text={t(shown.picture ? 'webgames.told_as' : 'webgames.told_as_only', { name: shown.name })} /> : null}
        <PointLine icon="color-palette-outline" text={t('webgames.told_theme')} />
        {it.permissions.filter((p) => p !== 'profile.basic' && it.grants[p]?.yes !== false).map((p) => <PermissionRow key={p} permission={p} hosts={it.network} short />)}
      </Points>
      <NeverSees line kind="game" network={!!it.grants.network?.yes} />
      <View style={styles.ways}>
        <TableButton small label={t('webgames.change')} onPress={() => { onClose(); router.push({ pathname: '/gallery/mine/[id]', params: { id: it.id } } as Href); }} />
        <TableButton small label={t('gallery.report')} onPress={() => { onClose(); router.push({ pathname: '/gallery/report/[id]', params: { id: it.id } } as Href); }} />
      </View>
    </>
  );
}

function PointLine({ icon, text }: Row) {
  return <List rows={[{ icon, text }]} />;
}

function List({ title, rows, off }: { title?: string; rows: Row[]; off?: boolean }) {
  const c = useTable();
  return (
    <View style={styles.list}>
      {title ? <Text style={[Typography.bodyStrong, { color: c.text }]} accessibilityRole="header">{title}</Text> : null}
      {rows.map(({ icon, text }) => (
        <View key={text} style={styles.row}>
          <View style={[styles.mark, { backgroundColor: c.quiet }]}>
            <Ionicons name={icon} size={18} color={off ? c.soft : c.text} />
            {off ? <View style={[styles.slash, { backgroundColor: c.soft }]} /> : null}
          </View>
          <Text style={[Typography.callout, styles.text, { color: c.text }]}>{text}</Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  body: { gap: Spacing.xl },
  tested: { flexDirection: 'row' },
  list: { gap: Spacing.md },
  ways: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  mark: { width: 38, height: 38, borderRadius: Radii.pill, alignItems: 'center', justifyContent: 'center' },
  slash: { position: 'absolute', width: 24, height: 1.6, borderRadius: 1, transform: [{ rotate: '-45deg' }] },
  text: { flex: 1 },
});
