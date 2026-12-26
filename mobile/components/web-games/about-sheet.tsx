import Ionicons from '@expo/vector-icons/Ionicons';
import { StyleSheet, View } from 'react-native';

import { PlaySheet, TableButton } from '@/components/play/bits';
import { useTable } from '@/components/play/table-theme';
import { Text } from '@/components/ui/text';
import { Radii, Spacing, Typography } from '@/constants/theme';
import type { WebGame } from '@/data/web-games/model';
import { getLocale, t } from '@/i18n';

type Row = { icon: keyof typeof Ionicons.glyphMap; text: string };

/**
 * What a game is told of whoever plays it, and what it can never reach. The
 * second list holds for every game: the page it runs in is closed to all of it.
 */
export function AboutGame({ game, from, visible, onClose }: {
  game: WebGame;
  /** The first name of whoever sent the play it was opened with: the game was told. */
  from?: string;
  visible: boolean;
  onClose: () => void;
}) {
  const c = useTable();
  const told: Row[] = [
    { icon: 'person-outline', text: t('webgames.told_name') },
    ...(from ? [{ icon: 'mail-open-outline', text: t('webgames.told_from', { name: from }) } as const] : []),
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
    <PlaySheet visible={visible} onClose={onClose} title={game.name}>
      <View style={styles.body}>
        <Text style={[Typography.callout, { color: c.soft }]}>
          {[game.about[getLocale() === 'pt' ? 'pt' : 'en'], t('webgames.made_by'), t('webgames.release', { release: game.release }), game.ageRating].filter(Boolean).join(' · ')}
        </Text>
        <List title={t('webgames.told')} rows={told} />
        <List title={t('webgames.closed')} rows={closed} off />
        <TableButton label={t('webgames.keep_playing')} tone="main" onPress={onClose} />
      </View>
    </PlaySheet>
  );
}

function List({ title, rows, off }: { title: string; rows: Row[]; off?: boolean }) {
  const c = useTable();
  return (
    <View style={styles.list}>
      <Text style={[Typography.bodyStrong, { color: c.text }]} accessibilityRole="header">{title}</Text>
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
  list: { gap: Spacing.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  mark: { width: 36, height: 36, borderRadius: Radii.pill, alignItems: 'center', justifyContent: 'center' },
  slash: { position: 'absolute', width: 24, height: 1.6, borderRadius: 1, transform: [{ rotate: '-45deg' }] },
  text: { flex: 1 },
});
