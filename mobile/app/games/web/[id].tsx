import { useIsFocused } from '@react-navigation/native';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { WebGameStage } from '@/components/web-games/stage';
import { PlayColors } from '@/constants/theme';
import { getWebTableCard } from '@/data/api/play';
import { haveCreation, sayCannot } from '@/data/creations/flow';
import { changeInstalled, installed, useInstalled } from '@/data/creations/installed';
import { isHouse } from '@/data/creations/model';
import { useStop } from '@/data/creations/running';
import { useTestTools } from '@/hooks/use-test-tools';
import { useWatchedGame } from '@/hooks/use-watched-game';
import { holdOpen, lookForUpdate } from '@/data/creations/updates';
import { appAlert } from '@/data/dialog-store';
import { useGameBridge } from '@/data/game-bridge';
import { showToast } from '@/data/toast-store';
import { loadWebGames, openedWith, useWebGames, webGame } from '@/data/web-games/store';
import { gameOfTable } from '@/data/web-games/table-game';
import { stepTaken } from '@/data/guide-store';
import { t } from '@/i18n';

/**
 * A game in a closed page (#753).
 *
 *   /games/web/<id>?chat=<id>    opened in a chat, where what is done in it can be sent
 *   /games/web/<id>              alone
 *   /games/web/<id>?table=<id>   at a table where friends are. `watch=1`: without wanting a seat
 *
 * A play is sent through the bridge that the open chat registers. With no chat
 * underneath (a restored route, say) this goes to the chat, which opens the
 * game again on top of itself.
 *
 * A game of a creator that nobody said yes to yet asks first, wherever it was
 * opened from, and one that is switched off while it is open is closed.
 */
export default function WebGameScreen() {
  useEffect(() => stepTaken('play'), []);
  const { id, chat, zoom, at, table, watch } = useLocalSearchParams<{ id: string; chat?: string; zoom?: string; at?: string; table?: string; watch?: string }>();
  const bridge = useGameBridge(chat ?? '');
  const listed = useWebGames()?.find((g) => g.id === id);
  // The one it opened with stays: a new release must not take the page away from whoever is playing.
  const [game, setGame] = useState(listed);
  if (!game && listed) setGame(listed);
  // Whatever is opened next, this one goes on with what it began with.
  const [opened] = useState(() => openedWith(id));
  const [enter] = useState(() => (table ? { id: table, watch: watch === '1' } : undefined));
  const focused = useIsFocused();
  const stranded = !!chat && !bridge && focused;
  // It is to close. A call or another page may be over it, and what goes back then is that one: it waits for its turn.
  const [closes, setCloses] = useState(false);
  useEffect(() => {
    if (closes && focused) leave();
  }, [closes, focused]);

  useEffect(() => {
    if (stranded) router.replace(`/chat/${chat}?game=web:${id}${table ? `&table=${table}` : ''}`);
  }, [stranded, chat, id, table]);
  const ours = isHouse(id);
  useEffect(() => {
    if (ours) return;
    changeInstalled(id, (it) => ({ ...it, used: Date.now() }));
    // A new version waits until nobody has this one open.
    return holdOpen(id);
  }, [ours, id]);
  const stop = useStop(id);
  const why = stop?.why === 'ended' ? 'expired' : (stop?.why ?? null);
  const reason = stop?.why === 'off' ? stop.reason : undefined;
  const name = game?.name ?? installed(id)?.name ?? id;
  useEffect(() => {
    if (!why) return;
    // Its creator has the tests off on this phone: nothing is over, and they are told where to turn them on.
    if (why === 'tests') appAlert(t('creations.state_tests'), t('creations.stop_tests'));
    else sayCannot(name, why, reason);
    setCloses(true);
  }, [why, reason, name]);
  // Taken away while it is open: its test is over, or it was removed or blocked.
  const it = useInstalled(id);
  const here = !!it;
  const had = useRef(here);
  useEffect(() => {
    if (had.current && !here && !ours) setCloses(true);
    had.current = here;
  }, [here, ours]);
  // Whoever was taken out of a test hears of it when they open it, and not tomorrow.
  const tested = it?.channel === 'beta' && !it.over;
  useEffect(() => {
    if (tested) void lookForUpdate(id).catch(() => {});
  }, [tested, id]);
  useEffect(() => {
    if (ours || webGame(id)) return;
    // At a table it is the version of the table that opens, which may be one under test.
    const its = table ? getWebTableCard(table).then(({ web }) => gameOfTable(web), () => null) : haveCreation(id, id).then(() => webGame(id) ?? null);
    void its.then((g) => (g ? setGame(g) : setCloses(true)));
  }, [ours, id, table]);
  useEffect(() => {
    if (!ours) return;
    // From a link to a game that is not there, or with no network to ask.
    const had = !!webGame(id);
    void loadWebGames().then(() => {
      if (had || webGame(id)) return;
      showToast(t('webgames.no_network'), 'error');
      setCloses(true);
    });
  }, [ours, id]);

  const watched = useWatchedGame(ours ? null : id);
  useTestTools(ours ? null : id);
  const renew = async () => {
    await (ours ? loadWebGames({ now: true }) : lookForUpdate(id));
    const now = webGame(id);
    if (now) setGame(now);
  };

  console.warn('[teste] screen', id, !!game, stranded, closes, why);
  if (!game || stranded) return <View style={styles.dark} />;
  return (
    <WebGameStage
      game={game}
      opened={opened}
      door={zoom}
      at={at ? [at] : NOWHERE}
      chat={bridge ? { id: bridge.chatId, title: bridge.title, avatar: bridge.avatar, group: bridge.group } : undefined}
      enter={enter}
      onVersion={setGame}
      onSend={bridge?.sendWeb}
      onRenew={renew}
      onClosed={leave}
      {...watched}
    />
  );
}

const NOWHERE: readonly string[] = [];

function leave() {
  console.warn('[teste] leave', new Error().stack?.slice(0, 300));
  // Opened from outside the app, there may be nothing under it.
  if (router.canGoBack()) router.back();
  else router.replace('/');
}

const styles = StyleSheet.create({ dark: { flex: 1, backgroundColor: PlayColors.goldInk } });
