import { useIsFocused } from '@react-navigation/native';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { WebGameStage } from '@/components/web-games/stage';
import { PlayColors } from '@/constants/theme';
import { useGameBridge } from '@/data/game-bridge';
import { showToast } from '@/data/toast-store';
import { loadWebGames, openedWith, useWebGames, webGame } from '@/data/web-games/store';
import { t } from '@/i18n';

/**
 * A game in a closed page (#753).
 *
 *   /games/web/<id>?chat=<id>    opened in a chat, where what is done in it can be sent
 *   /games/web/<id>              alone
 *
 * A play is sent through the bridge that the open chat registers. With no chat
 * underneath (a restored route, say) this goes to the chat, which opens the
 * game again on top of itself.
 */
export default function WebGameScreen() {
  const { id, chat, zoom, at } = useLocalSearchParams<{ id: string; chat?: string; zoom?: string; at?: string }>();
  const bridge = useGameBridge(chat ?? '');
  const listed = useWebGames()?.find((g) => g.id === id);
  // The one it opened with stays: a new release must not take the page away from whoever is playing.
  const [game, setGame] = useState(listed);
  if (!game && listed) setGame(listed);
  // Whatever is opened next, this one goes on with what it began with.
  const [opened] = useState(() => openedWith(id));
  const focused = useIsFocused();
  const stranded = !!chat && !bridge && focused;

  useEffect(() => {
    if (stranded) router.replace(`/chat/${chat}?game=web:${id}`);
  }, [stranded, chat, id]);
  useEffect(() => {
    // From a link to a game that is not there, or with no network to ask.
    const had = !!webGame(id);
    void loadWebGames().then(() => {
      if (had || webGame(id)) return;
      showToast(t('webgames.no_network'), 'error');
      leave();
    });
  }, [id]);

  const renew = async () => {
    await loadWebGames({ now: true });
    const now = webGame(id);
    if (now) setGame(now);
  };

  if (!game || stranded) return <View style={styles.dark} />;
  return (
    <WebGameStage
      game={game}
      opened={opened}
      door={zoom}
      at={at ? [at] : NOWHERE}
      chat={bridge?.title}
      onSend={bridge?.sendWeb}
      onRenew={renew}
      onClosed={leave}
    />
  );
}

const NOWHERE: readonly string[] = [];

function leave() {
  // Opened from outside the app, there may be nothing under it.
  if (router.canGoBack()) router.back();
  else router.replace('/');
}

const styles = StyleSheet.create({ dark: { flex: 1, backgroundColor: PlayColors.goldInk } });
