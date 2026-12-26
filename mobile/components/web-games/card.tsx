import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';

import { CARD_MOST } from '@/components/play/chat-game-card';
import { useTable } from '@/components/play/table-theme';
import { Avatar } from '@/components/ui/avatar';
import { CoverPiece } from '@/components/web-games/cover';
import { Text } from '@/components/ui/text';
import { Radii, Spacing, Typography } from '@/constants/theme';
import type { WebTableCard } from '@/data/api/play';
import { useCurrentUser } from '@/data/auth-store';
import { haveCreation } from '@/data/creations/flow';
import { useCreation } from '@/data/creations/gallery';
import { isHouse } from '@/data/creations/model';
import { useStop } from '@/data/creations/running';
import { getGameBridge } from '@/data/game-bridge';
import { useChatWebTables } from '@/data/play-chat';
import { firstName } from '@/data/play-model';
import { showToast } from '@/data/toast-store';
import { pictureOf } from '@/data/web-games/creators';
import { COVER_CUT, type WebGame, type WebPlay } from '@/data/web-games/model';
import { loadWebGames, openWith, useWebGames, webGame } from '@/data/web-games/store';
import { gameOfTable, isOfTable, sayTestOnly } from '@/data/web-games/table-game';
import { cardDoor, openTableOf, seated, type CardDoor } from '@/data/web-games/table-look';
import { useZoomFrom } from '@/hooks/use-zoom-from';
import { getLocale, t } from '@/i18n';

/** What a card calls its picture, for a game to find its way back to it. */
export const cardSpot = (row: string) => `web-game:${row}`;

/** Cards that have already drawn their thread. A chat takes its messages down and puts them up again as it scrolls. */
const drawn = new Set<string>();

/** Games that a card named and the list did not have. It is asked for again once for each. */
const missed = new Set<string>();

type Props = {
  play: WebPlay;
  /** The message it is in. */
  row: string;
  chatId?: string;
  mine?: boolean;
  /** Who sent it, for the game to say. */
  from?: string;
  onLongPress?: () => void;
};

/**
 * A web game in a chat: its cover in the colours of whoever reads, with what
 * was done in it drawn on top as one gold thread. A tap and the picture grows
 * into the game, which begins from that play. One that was sent with a table says
 * who is there for as long as it is open, and is the way in.
 */
export function WebGameCard({ play, row, chatId, mine, from, onLongPress }: Props) {
  const { width, fontScale } = useWindowDimensions();
  const games = useWebGames();
  const ours = isHouse(play.id);
  const here = games?.find((g) => g.id === play.id);
  // One of a creator that is not on this phone: its name and its picture come from the gallery.
  const look = useCreation(play.id, !ours && !here);
  const stop = useStop(play.id);
  const game = useMemo(() => here ?? (!ours && look.item ? pictureOf(look.item) : undefined), [here, ours, look.item]);
  const { ref, open } = useZoomFrom(cardSpot(row), Radii.xl, { web: true });
  const [busy, setBusy] = useState(false);
  const me = useCurrentUser()?.id;
  const tables = useChatWebTables(play.table ? chatId : undefined);
  // Closed since, there may be another one open for the same game: it is that one that whoever taps wants.
  const table = play.table ? (tables?.find((x) => x.id === play.table && cardDoor(x) !== 'no') ?? openTableOf(tables, play.id)) : undefined;
  /** Not known yet whether it is still there. The way in finds out. */
  const waits = !!play.table && tables === null;
  const door = table && cardDoor(table);
  // Known and not there: it was taken off, or it is for a newer app. At an open table there is a way in, whatever the gallery says.
  const gone = !table && (ours ? !!games && !game : !!stop || look.state === 'missing');
  // Or the list is from before there was such a game.
  useEffect(() => {
    if (!gone || !ours || missed.has(play.id)) return;
    missed.add(play.id);
    void loadWebGames({ now: true });
  }, [gone, ours, play.id]);
  const w = Math.round(Math.min(CARD_MOST * Math.max(1, fontScale), width * (fontScale > 1.3 ? 0.72 : 0.62)));

  const press = async () => {
    if (door === 'testing') {
      setBusy(true);
      await sayTestOnly(table!.web).finally(() => setBusy(false));
      return;
    }
    let it = here;
    if (table?.web.channel && !(it && isOfTable(it, table.web))) {
      setBusy(true);
      it = (await gameOfTable(table.web).finally(() => setBusy(false))) ?? undefined;
      if (!it) return;
    }
    if (!it && !ours) {
      setBusy(true);
      const had = await haveCreation(play.id, game?.name ?? t('webgames.game')).finally(() => setBusy(false));
      it = had ? webGame(play.id) : undefined;
      if (!it) return;
    }
    if (!it) {
      setBusy(true);
      await loadWebGames();
      setBusy(false);
      it = webGame(play.id);
      if (!it) {
        showToast(t('webgames.no_network'), 'error');
        return;
      }
    }
    // Between two people the message does not say who it is from: the chat is called that.
    const who = mine ? '' : (from ?? getGameBridge(chatId ?? '')?.title ?? '');
    openWith(it.id, { play, from: firstName({ name: who, username: '' }) || undefined });
    void open('/games/web/[id]', { id: it.id, at: cardSpot(row), ...(chatId ? { chat: chatId } : {}), ...(table || waits ? { table: table?.id ?? play.table } : {}) });
  };

  const label = gone ? t(stop ? 'gallery.do_stopped' : 'webgames.gone') : door ? t(DOORS[door]) : waits ? t('webgames.enter') : t(play.data !== undefined && !mine ? 'webgames.your_turn' : 'webgames.play');
  const line = table ? tableLine(table, me) : play.table && !waits ? t('webgames.table_over') : lineOf(play, game);
  const name = game?.name ?? table?.web.name ?? t('webgames.game');
  const [fresh] = useState(() => !drawn.has(row));
  if (fresh) drawn.add(row);
  return (
    <Pressable
      onPress={() => void press()}
      onLongPress={onLongPress}
      disabled={gone || busy}
      accessibilityRole="button"
      accessibilityLabel={[name, line, label].filter(Boolean).join('. ')}
      aria-disabled={gone}
      aria-busy={busy}
      style={({ pressed }) => pressed && styles.pressed}
    >
      <CardFace game={game} play={play} name={name} line={line} label={label} w={w} off={gone} busy={busy} draws={fresh} picture={ref} people={table?.people} test={!!table?.web.channel} />
    </Pressable>
  );
}

const DOORS: Record<CardDoor, string> = { in: 'webgames.return', join: 'webgames.enter', watch: 'webgames.watch', ask: 'play.ask', asked: 'play.asked', testing: 'webgames.testing', no: 'play.full' };

/** Who is at an open table: somebody who waits for this person, or how many of how many. */
export function tableLine(table: WebTableCard, me: string | undefined): string {
  const others = table.people.filter((p) => p.user_id !== me);
  if (others.length === 1 && cardDoor(table) === 'join') return t('play.waiting_you', { name: firstName(others[0]) });
  return t('play.at_table', { count: seated(table), max: table.web.seats });
}

/** The second line: what was done, or what the game is when nothing was. */
function lineOf(play: WebPlay, game: WebGame | undefined): string {
  // The name on the card is the game's own, whatever the message calls it.
  const did = [play.title === game?.name ? '' : play.title, play.text].filter(Boolean).join(' · ');
  return did || (game ? game.about[getLocale() === 'pt' ? 'pt' : 'en'] : '');
}

/** The look of it, for a chat and for the sheet that shows it before it is sent. */
export function CardFace({ game, play, name, line, label, w, off, busy, draws, picture, people, test }: {
  game?: WebGame;
  play: WebPlay;
  name: string;
  line: string;
  label?: string;
  w: number;
  off?: boolean;
  busy?: boolean;
  draws?: boolean;
  picture?: React.Ref<View>;
  /** At its table now. */
  people?: WebTableCard['people'];
  /** The table is of a version under test, whose picture is not in the gallery. */
  test?: boolean;
}) {
  const c = useTable();
  return (
    <View style={[styles.card, { width: w, backgroundColor: c.tile }]}>
      <View ref={picture} collapsable={false}>
        {game ? (
          <CoverPiece game={game} line={play.line ?? game.line} w={w} h={w} cut={COVER_CUT} draws={draws} />
        ) : (
          <View style={[styles.none, { width: w, height: off || test ? w * 0.4 : w, backgroundColor: c.quiet }]}>{test ? <Ionicons name="flask-outline" size={34} color={c.soft} /> : null}</View>
        )}
        {people?.length ? (
          <View style={styles.faces}>
            {people.slice(0, FACES).map((p, i) => (
              <View key={p.user_id} style={[styles.face, i > 0 && styles.over, { backgroundColor: c.tile }]}>
                <Avatar uri={p.avatar} id={p.user_id} username={p.username} size={28} />
              </View>
            ))}
          </View>
        ) : null}
      </View>
      <View style={styles.words}>
        <View style={styles.text}>
          <Text style={[Typography.h3, { color: c.text }]} numberOfLines={1}>{name}</Text>
          {line ? <Text style={[Typography.caption, { color: c.soft }]} numberOfLines={2}>{line}</Text> : null}
          {game?.by ? <Text style={[Typography.caption, { color: c.soft }]} numberOfLines={1}>{t('gallery.by', { name: game.by })}</Text> : null}
        </View>
        {label ? (
          <View style={[styles.go, { backgroundColor: off ? c.quiet : c.main }]}>
            {busy ? <ActivityIndicator size="small" color={c.mainInk} /> : <Text style={[Typography.label, { color: off ? c.soft : c.mainInk }]}>{label}</Text>}
          </View>
        ) : null}
      </View>
    </View>
  );
}

/** What a play looks like on its card, before it is sent. */
export function CardPreview({ game, play, w }: { game: WebGame; play: WebPlay; w: number }) {
  return <CardFace game={game} play={play} name={game.name} line={lineOf(play, game)} w={w} draws />;
}

const FACES = 4;

const styles = StyleSheet.create({
  none: { alignItems: 'center', justifyContent: 'center' },
  faces: { position: 'absolute', left: Spacing.md, bottom: Spacing.sm, flexDirection: 'row' },
  face: { borderRadius: Radii.pill, padding: 2 },
  over: { marginLeft: -9 },
  pressed: { opacity: 0.94 },
  card: { borderRadius: Radii.xl, overflow: 'hidden' },
  words: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: Spacing.sm, paddingHorizontal: Spacing.md, paddingVertical: Spacing.md },
  text: { flexGrow: 1, flexShrink: 1, flexBasis: 90, gap: 1 },
  go: { minHeight: 36, borderRadius: Radii.pill, paddingHorizontal: Spacing.md, alignItems: 'center', justifyContent: 'center' },
});
