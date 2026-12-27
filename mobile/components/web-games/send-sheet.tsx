import { StyleSheet, useWindowDimensions, View } from 'react-native';

import { PlaySheet, TableButton } from '@/components/play/bits';
import { CardPreview } from '@/components/web-games/card';
import { Spacing } from '@/constants/theme';
import type { WebGame, WebPlay } from '@/data/web-games/model';
import { useLast } from '@/hooks/use-last';
import { t } from '@/i18n';

/**
 * A game asked to send a card. It is shown as it will be in the chat, with the
 * name of who gets it, and only the person sends it.
 */
export function SendSheet({ game, play, to, onSend, onClose }: {
  game: WebGame;
  /** Null: there is nothing to send. */
  play: WebPlay | null;
  to?: string;
  onSend: (play: WebPlay) => void;
  onClose: () => void;
}) {
  const { height } = useWindowDimensions();
  const shown = useLast(play);
  return (
    <PlaySheet visible={!!play} onClose={onClose} title={to ? t('webgames.send_to', { name: to }) : t('webgames.send_title')}>
      {shown ? (
        <View style={styles.body}>
          {/* As large as in the chat, and smaller on a phone with no room for it. */}
          <CardPreview game={game} play={shown} w={Math.round(Math.min(236, height * 0.3))} />
          <View style={styles.ways}>
            <TableButton label={t('webgames.send')} icon="paper-plane" tone="main" onPress={() => play && onSend(play)} />
            <TableButton label={t('webgames.not_now')} onPress={onClose} />
          </View>
        </View>
      ) : null}
    </PlaySheet>
  );
}

const styles = StyleSheet.create({
  body: { alignItems: 'center', gap: Spacing.xl },
  ways: { alignSelf: 'stretch', gap: Spacing.sm },
});
