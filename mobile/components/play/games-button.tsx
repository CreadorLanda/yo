import Ionicons from '@expo/vector-icons/Ionicons';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useMemo, useRef, useState, type Ref, type RefObject } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Band } from '@/components/play/band';
import { goTo } from '@/components/play/bits';
import { PulledCloth, useCloth } from '@/components/play/cloth';
import { RECEDES } from '@/components/play/games-corner';
import { GamesList } from '@/components/play/games-list';
import { useTable } from '@/components/play/table-theme';
import { Text } from '@/components/ui/text';
import { PlayColors, Typography } from '@/constants/theme';
import { contrast } from '@/data/color-math';
import { foldsFor } from '@/data/play-list';
import { useOffered } from '@/data/play-offered';
import type { GameKind } from '@/data/play-theme';
import { withAlpha } from '@/data/theme-model';
import type { WebGame } from '@/data/web-games/model';
import { useWebGames } from '@/data/web-games/store';
import { t } from '@/i18n';

const SHAPE = 58 / 62;
/** Below the screen, narrow: what comes up first is the tip. */
const BELOW = { ay: -46, m: 1.1 };

/** Opens the games from a call or a live. It has the colour of the cloth it pulls up, and its line of diamonds. */
export function GamesButton({ size, onPress, expanded, ref }: { size: number; onPress: () => void; expanded: boolean; ref?: Ref<View> }) {
  const c = useTable();
  return (
    <Pressable
      ref={ref}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={t('play.open_games')}
      aria-expanded={expanded}
      style={({ pressed }) => [styles.button, { width: size, height: size * SHAPE, backgroundColor: c.main }, pressed && styles.pressed]}
    >
      <Ionicons name="game-controller" size={Math.round(size * 0.36)} color={c.mainInk} />
      <Text style={[styles.word, { color: c.mainInk }]} numberOfLines={1} maxFontSizeMultiplier={1.15}>{t('play.games')}</Text>
      <Band color={withAlpha(c.mainInk, 0.55)} style={styles.band} />
    </Pressable>
  );
}

type FromBelowProps = {
  visible: boolean;
  /** The button it comes up from, and that takes the focus back. */
  button: RefObject<View | null>;
  /** How many could play: who is in the call, or in the live. */
  people: number;
  /** Two truths and a lie is played here. */
  truths: boolean;
  place: 'call' | 'live';
  onPick: (id: GameKind) => void;
  /** A game that runs in a page. */
  onPage: (game: WebGame) => void;
  onClose: () => void;
};

/**
 * The games over a call or a live: the same list as in a chat, on a cloth that
 * comes up from the button and covers the screen. It is drawn when it is asked
 * for and gone when it is back down, so a call carries none of it. Whoever puts
 * it on a screen hides the rest from a screen reader and the keyboard meanwhile.
 */
export function GamesFromBelow(props: FromBelowProps) {
  const { visible, button } = props;
  const [here, setHere] = useState(visible);
  const [area, setArea] = useState<{ w: number; h: number; x: number } | null>(null);
  if (visible && !here) setHere(true);
  if (!here) return null;
  return (
    <View
      pointerEvents="box-none"
      style={StyleSheet.absoluteFill}
      onLayout={(e) => {
        const { width: w, height: h } = e.nativeEvent.layout;
        if (!button.current) return setArea({ w, h, x: w / 2 });
        button.current.measureInWindow((x, _, size) => setArea({ w, h, x: x + size / 2 }));
      }}
    >
      {area ? <Risen {...props} {...area} onGone={() => setHere(false)} /> : null}
    </View>
  );
}

function Risen({ visible, button, people, truths, place, onPick, onPage, onClose, w, h, x, onGone }: FromBelowProps & { w: number; h: number; x: number; onGone: () => void }) {
  const c = useTable();
  const insets = useSafeAreaInsets();
  const offered = useOffered();
  const pages = useWebGames();
  // Everybody there is to play or to watch, so one that is played alone is not for here.
  const web = useMemo(() => (pages ?? []).filter((g) => g.seats > 1), [pages]);
  const folds = useMemo(() => foldsFor({ people, truths, tables: [], me: undefined, offered }), [people, truths, offered]);
  const cloth = useCloth({ w, h, rest: { ax: x, ...BELOW }, up: true, onOpen: () => {}, onClose });
  const { progress, fade, shown, show, hide } = cloth;

  // Choosing a game leads to its table, and the button is no longer there.
  const chosen = useRef(false);
  const wasUp = useRef(false);
  useEffect(() => {
    if (visible) show();
    else {
      hide();
      if (wasUp.current && !chosen.current) goTo(button.current);
    }
    wasUp.current = visible;
    // `show` and `hide` are made again on every render, and do the same.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);

  const came = useRef(false);
  useEffect(() => {
    if (shown) came.current = true;
    else if (came.current) onGone();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shown]);

  const veil = useAnimatedStyle(() => ({ opacity: progress.value * fade.value * RECEDES.light }));
  const light = contrast(c.mainInk, PlayColors.ink) > contrast(c.mainInk, PlayColors.paper);
  return (
    <>
      {/* The strip that closes it lies under the clock. */}
      {visible ? <StatusBar style={light ? 'light' : 'dark'} /> : null}
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.veil, veil]} />
      <PulledCloth cloth={cloth} w={w} h={h} up>
        <GamesList
          folds={folds}
          w={w}
          h={h}
          place={place}
          safeTop={insets.top}
          safeBottom={insets.bottom}
          busy={null}
          web={{
            games: web,
            chatId: '',
            onPick: (game) => {
              chosen.current = true;
              onPage(game);
            },
          }}
          onPick={(id) => {
            chosen.current = true;
            onPick(id);
          }}
          cloth={cloth}
        />
      </PulledCloth>
    </>
  );
}

const styles = StyleSheet.create({
  button: { borderRadius: 17, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', paddingBottom: 9 },
  pressed: { transform: [{ scale: 0.92 }] },
  word: { ...Typography.micro, lineHeight: 14, fontWeight: '700' },
  band: { position: 'absolute', left: 4, right: 4, bottom: 4 },
  veil: { backgroundColor: PlayColors.clothShade },
});
