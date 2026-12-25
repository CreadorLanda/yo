import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';

import { CARD_MOST } from '@/components/play/chat-game-card';
import { useTable } from '@/components/play/table-theme';
import { CoverPiece } from '@/components/web-games/cover';
import { Text } from '@/components/ui/text';
import { Radii, Spacing, Typography } from '@/constants/theme';
import { haveCreation } from '@/data/creations/flow';
import { useCreation } from '@/data/creations/gallery';
import { isHouse } from '@/data/creations/model';
import { useStop } from '@/data/creations/running';
import { getGameBridge } from '@/data/game-bridge';
import { firstName } from '@/data/play-model';
import { showToast } from '@/data/toast-store';
import { pictureOf } from '@/data/web-games/creators';
import { COVER_CUT, type WebGame, type WebPlay } from '@/data/web-games/model';
import { loadWebGames, openWith, useWebGames, webGame } from '@/data/web-games/store';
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
 * into the game, which begins from that play.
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
  // Known and not there: it was taken off, or it is for a newer app.
  const gone = ours ? !!games && !game : !!stop || look.state === 'missing';
  // Or the list is from before there was such a game.
  useEffect(() => {
    if (!gone || !ours || missed.has(play.id)) return;
    missed.add(play.id);
    void loadWebGames({ now: true });
  }, [gone, ours, play.id]);
  const w = Math.round(Math.min(CARD_MOST * Math.max(1, fontScale), width * (fontScale > 1.3 ? 0.72 : 0.62)));

  const press = async () => {
    let it = here;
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
    void open('/games/web/[id]', { id: it.id, at: cardSpot(row), ...(chatId ? { chat: chatId } : {}) });
  };

  const label = gone ? t(stop ? 'gallery.do_stopped' : 'webgames.gone') : t(play.data !== undefined && !mine ? 'webgames.your_turn' : 'webgames.play');
  const line = lineOf(play, game);
  const name = game?.name ?? t('webgames.game');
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
      <CardFace game={game} play={play} name={name} line={line} label={label} w={w} off={gone} busy={busy} draws={fresh} picture={ref} />
    </Pressable>
  );
}

/** The second line: what was done, or what the game is when nothing was. */
function lineOf(play: WebPlay, game: WebGame | undefined): string {
  // The name on the card is the game's own, whatever the message calls it.
  const did = [play.title === game?.name ? '' : play.title, play.text].filter(Boolean).join(' · ');
  return did || (game ? game.about[getLocale() === 'pt' ? 'pt' : 'en'] : '');
}

/** The look of it, for a chat and for the sheet that shows it before it is sent. */
export function CardFace({ game, play, name, line, label, w, off, busy, draws, picture }: {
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
}) {
  const c = useTable();
  return (
    <View style={[styles.card, { width: w, backgroundColor: c.tile }]}>
      <View ref={picture} collapsable={false}>
        {game ? (
          <CoverPiece game={game} line={play.line ?? game.line} w={w} h={w} cut={COVER_CUT} draws={draws} />
        ) : (
          <View style={{ width: w, height: off ? w * 0.4 : w, backgroundColor: c.quiet }} />
        )}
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

const styles = StyleSheet.create({
  pressed: { opacity: 0.94 },
  card: { borderRadius: Radii.xl, overflow: 'hidden' },
  words: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: Spacing.sm, paddingHorizontal: Spacing.md, paddingVertical: Spacing.md },
  text: { flexGrow: 1, flexShrink: 1, flexBasis: 90, gap: 1 },
  go: { minHeight: 36, borderRadius: Radii.pill, paddingHorizontal: Spacing.md, alignItems: 'center', justifyContent: 'center' },
});
