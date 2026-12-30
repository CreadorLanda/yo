import Ionicons from '@expo/vector-icons/Ionicons';
import { useFocusEffect, useIsFocused } from '@react-navigation/native';
import * as Haptics from 'expo-haptics';
import { Image } from 'expo-image';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, BackHandler, Platform, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { FadeIn, FadeInUp, FadeOut, runOnJS, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { MeetCharacter } from '@/components/character/meet';
import { TestMark } from '@/components/creations/test-mark';
import { clamp, coverFrame, letGo } from '@/components/motion/zoom';
import { useZoomStage, type Stage } from '@/components/motion/zoom-stage';
import { TableButton } from '@/components/play/bits';
import { GameLoading } from '@/components/play/game-loading';
import { Request } from '@/components/play/table-sheets';
import { Floating, useTable } from '@/components/play/table-theme';
import { AboutGame } from '@/components/web-games/about-sheet';
import { BrokenThread } from '@/components/web-games/broken-thread';
import { BoardSheet } from '@/components/web-games/board-sheet';
import { cardSpot } from '@/components/web-games/card';
import { useCover } from '@/components/web-games/cover';
import { WebGameFrame } from '@/components/web-games/frame';
import { SendSheet } from '@/components/web-games/send-sheet';
import { TablePill } from '@/components/web-games/table-pill';
import { Thread } from '@/components/web-games/thread';
import { useGameLine, type Trouble } from '@/components/web-games/use-game-line';
import { useStageTable, type Enter, type StageTable } from '@/components/web-games/use-table';
import { Text } from '@/components/ui/text';
import { PlayColors, Radii, Sizes, Spacing, Typography } from '@/constants/theme';
import { useIncomingCall } from '@/data/incoming-call';
import { COVER_CUT, COVER_SHAPE, type Line, type WebGame, type WebPlay } from '@/data/web-games/model';
import type { Probe } from '@/data/web-games/probe';
import type { Opened } from '@/data/web-games/store';
import { useReduceMotion } from '@/hooks/use-reduce-motion';
import { useStableCallback } from '@/hooks/use-stable-callback';
import { t } from '@/i18n';

/** The app's own strip, under the phone's: what is open, the way out, and what the game is allowed. */
const STRIP = 48;
/** The page has grown by now. A web view that comes up meanwhile would hold it back. */
const GROWN_MS = Platform.OS === 'web' ? 0 : 360;
/** How long the strip says that something was sent. */
const SAID_MS = 2200;
/** A game that takes longer than this shows that it is on its way. */
const PATIENCE_MS = 500;

/**
 * A web game over the page it was opened from. Its card grows until the picture
 * fills the screen, the game comes up behind that same picture, and the
 * picture goes. Pulled down by the strip, it all goes back into the card.
 *
 * The strip is never the game's: whatever a game draws, what is open and how
 * to leave it are said by the app.
 */
export function WebGameStage({ game, opened, door, at, chat, enter, onVersion, onSend, onRenew, onClosed, mark, fresh, onProbe, onPainted, onTrouble, onTell }: {
  game: WebGame;
  opened?: Opened;
  /** Where on the page behind it came from, and what it can go back into. */
  door?: string;
  at: readonly string[];
  /** The chat it was opened in. */
  chat?: { id: string; title: string; avatar?: string; group: boolean };
  /** The table it is opened to. */
  enter?: Enter;
  /** A table goes on with the version that it began with, and this is it. Left out, the game is alone: nobody else has this version. */
  onVersion?: (game: WebGame) => void;
  /** Sends a play to that chat, and answers with the message it is in. */
  onSend?: (play: WebPlay) => string;
  /** Asks the server where the game is now. */
  onRenew: () => Promise<void>;
  onClosed: () => void;
  /** Nobody of the team has looked at this version, and the strip says so. */
  mark?: 'test' | 'work';
  fresh?: number;
  onProbe?: (m: Probe) => void;
  onPainted?: (ms: number) => void;
  /** It stopped, or never came. */
  onTrouble?: (trouble: Trouble) => void;
  /** Tells whoever made it what went wrong, when the person wants to. */
  onTell?: () => Promise<boolean>;
}) {
  const { width: W, height: H } = useWindowDimensions();
  // The status bar goes while a game is on, and the page must not jump as it does.
  const [safe] = useState(useSafeAreaInsets());
  /** What was sent from here, which is what the page then goes back into. */
  const [sent, setSent] = useState<{ spot: string; line?: Line } | null>(null);
  const stage = useZoomStage({ door, at: sent ? [sent.spot, ...at] : at, onClosed });
  const [said, setSaid] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [about, setAbout] = useState(false);
  const [board, setBoard] = useState(false);
  const active = useActive();
  const focused = useIsFocused();
  const ringing = useIncomingCall() !== null;
  const strip = safe.top + STRIP;
  const post = (play: WebPlay): boolean => {
    const row = onSend?.(play);
    if (!row) return false;
    setSent({ spot: cardSpot(row), line: play.line });
    setSaid(true);
    return true;
  };
  const side = useStageTable({ game, chat, send: onSend && post, enter, onVersion: onVersion ?? NOBODY_ELSE });
  const line = useGameLine({
    game,
    opened,
    insets: [strip, safe.right, safe.bottom, safe.left],
    // With others at the table it goes on behind a sheet: they would wait.
    stopped: !active || !focused || ringing || leaving || (!side.table && (about || board || side.covered)),
    // Whoever came by an invitation may be in the chat of the table all the same.
    chatId: chat?.id ?? side.table?.chat_id,
    canSend: !!onSend,
    others: onVersion && side.others,
    onExit: () => close(),
    renew: onRenew,
    fresh,
    probed: !!mark,
    onProbe,
    onPainted,
  });
  const { trouble } = line;
  const broke = useStableCallback(() => trouble && onTrouble?.(trouble));
  useEffect(() => {
    if (trouble) broke();
  }, [trouble, broke]);
  const cover = useCover(game);
  const path = sent?.line ?? opened?.play?.line ?? game.line;

  const close = useStableCallback(() => {
    setLeaving(true);
    stage.close();
  });
  // Only while it is what is on top: with a call open over it, back is the call's.
  useFocusEffect(
    useCallback(() => {
      const sub = BackHandler.addEventListener('hardwareBackPress', () => {
        close();
        return true;
      });
      return () => sub.remove();
    }, [close]),
  );

  const [up, setUp] = useState(GROWN_MS === 0);
  useEffect(() => {
    if (up) return;
    const timer = setTimeout(() => setUp(true), GROWN_MS);
    return () => clearTimeout(timer);
  }, [up]);

  // The cover, all of it, filling the screen from the middle, as the card has it.
  const wide = Math.max(W, H * COVER_SHAPE);
  const tall = wide / COVER_SHAPE;
  const { p, from, dx, dy } = stage;
  const shown = line.painted && !line.trouble;
  const seen = useSharedValue(0);
  useEffect(() => {
    seen.value = withTiming(shown ? 1 : 0, { duration: 320 });
  }, [shown, seen]);
  const hole = useAnimatedStyle(() => {
    const f = coverFrame(p.value, dx.value, dy.value, from.value, COVER_CUT, W, H, COVER_SHAPE);
    return {
      opacity: f.opacity,
      left: (W - f.w) / 2,
      top: (H - f.h) / 2,
      width: f.w,
      height: f.h,
      borderRadius: f.radius,
      transform: [{ translateX: f.x }, { translateY: f.y }, { scale: f.scale }],
    };
  });
  const inside = useAnimatedStyle(() => {
    const f = coverFrame(p.value, 0, 0, from.value, COVER_CUT, W, H, COVER_SHAPE);
    return { left: f.left, top: f.top };
  });
  const shade = useAnimatedStyle(() => ({ opacity: coverFrame(p.value, dx.value, dy.value, from.value, COVER_CUT, W, H, COVER_SHAPE).shade }));
  // It goes back into the card as the picture it came out as.
  const picture = useAnimatedStyle(() => ({ opacity: Math.max(1 - seen.value, clamp((1 - p.value) * 2.2, 0, 1)) }));
  const over = useAnimatedStyle(() => ({ opacity: clamp(p.value * 2 - 1, 0, 1) }));

  useEffect(() => {
    if (!said) return;
    const timer = setTimeout(() => setSaid(false), SAID_MS);
    return () => clearTimeout(timer);
  }, [said]);

  const waited = useWaited(!line.painted && !line.trouble, PATIENCE_MS, line.round);
  return (
    <View style={StyleSheet.absoluteFill}>
      <StatusBar hidden />
      {stage.behind ? <Image source={stage.behind} style={StyleSheet.absoluteFill} contentFit="cover" /> : null}
      <Animated.View style={[StyleSheet.absoluteFill, styles.shade, shade]} />
      <Animated.View style={[styles.hole, hole]} role="region" aria-label={game.name}>
        <Animated.View style={[styles.inside, { width: W, height: H }, inside]}>
          {up && line.open ? (
            <View style={StyleSheet.absoluteFill}>
              <WebGameFrame key={line.round} ref={line.frame} game={game} hello={line.hello} onSaid={line.said} onGone={line.lost} />
            </View>
          ) : null}
          <Animated.View pointerEvents={shown ? 'none' : 'auto'} style={[styles.inside, { left: (W - wide) / 2, top: (H - tall) / 2, width: wide, height: tall }, picture]}>
            <Image source={cover} style={StyleSheet.absoluteFill} contentFit="cover" cachePolicy="memory-disk" accessible={false} />
            {line.trouble ? <Broken line={path} w={wide} h={tall} /> : <Thread line={path} w={wide} h={tall} runs={waited} />}
          </Animated.View>
          <Animated.View pointerEvents="box-none" style={[StyleSheet.absoluteFill, over]}>
            <Strip name={game.name} lying={game.landscape} mark={mark} sent={said} side={side} height={strip} edge={Math.max(safe.left, safe.right)} stage={stage} onClose={close} onLeave={() => setLeaving(true)} onAbout={() => setAbout(true)} />
            {/* Somebody at the door, for whoever may open it. One at a time, and all of them in the sheet. */}
            {side.table?.requests.length && !side.covered ? (
              <Animated.View key={side.table.requests[0].user_id} entering={FadeInUp.duration(200)} exiting={FadeOut.duration(120)} style={[styles.asker, { top: strip + Spacing.sm }]} accessibilityLiveRegion="polite">
                <Request table={side.table} asker={side.table.requests[0]} loose />
              </Animated.View>
            ) : null}
            {/* Somebody who waits comes before a word about oneself. */}
            {line.draws && shown && !side.table?.requests.length ? <MeetCharacter game={game.id} name={game.name} /> : null}
            {waited ? <GameLoading name={game.name} bottom={safe.bottom + Spacing.xxl} /> : null}
            {line.trouble ? (
              <TroubleCard name={game.name} by={game.by} trouble={line.trouble} alone={!chat} bottom={safe.bottom} onAgain={line.again} onClose={close} onTell={onTell} />
            ) : null}
          </Animated.View>
        </Animated.View>
      </Animated.View>
      <SendSheet
        game={game}
        play={line.asked}
        to={chat?.title}
        onSend={(play) => {
          const went = post(play);
          line.answer(went);
          if (!went) return;
          void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
        }}
        onClose={() => line.answer(false)}
      />
      <AboutGame game={game} from={opened?.from} visible={about} onClose={() => setAbout(false)} onBoard={() => setBoard(true)} />
      <BoardSheet game={game} chatId={chat?.id ?? side.table?.chat_id} visible={board} onClose={() => setBoard(false)} />
      {side.sheets}
    </View>
  );
}

const NOBODY_ELSE = () => {};

/** The thread of the cover gives, on a cover that has lost its light. */
function Broken(props: { line: Line; w: number; h: number }) {
  return (
    <>
      <Animated.View entering={FadeIn.duration(240)} style={[StyleSheet.absoluteFill, styles.dim]} />
      <BrokenThread {...props} />
    </>
  );
}

/** Asked twice where a thumb gets there by itself, and forgotten after this long. */
const SURE_MS = 2500;

function Strip({ name, lying, mark, sent, side, height, edge, stage, onClose, onLeave, onAbout }: {
  name: string;
  /** It is played with the phone on its side. The strip is then under the thumb that drives: it cannot be pulled, and the way out is touched twice. */
  lying: boolean;
  mark?: 'test' | 'work';
  /** Something was just sent, and the strip says so. */
  sent: boolean;
  /** Who is at the table, and what there is to say of them. */
  side: StageTable;
  height: number;
  edge: number;
  stage: Stage;
  onClose: () => void;
  /** It was thrown away with the finger. */
  onLeave: () => void;
  onAbout: () => void;
}) {
  const { aim, drag, release } = stage;
  const still = useReduceMotion();
  const [sure, setSure] = useState(false);
  useEffect(() => {
    if (!sure) return;
    const timer = setTimeout(() => setSure(false), SURE_MS);
    return () => clearTimeout(timer);
  }, [sure]);
  const says = sure ? { key: 'sure', text: t('webgames.close_sure'), icon: 'exit-outline' as const } : side.words ?? (sent ? { key: 'sent', text: t('webgames.sent'), icon: 'checkmark' as const } : { key: 'name', text: name, icon: 'chevron-down' as const });
  const pull = Gesture.Pan()
    .enabled(!lying)
    .activeOffsetY(10)
    .failOffsetY(-14)
    .onBegin(() => {
      runOnJS(aim)();
    })
    .onUpdate((e) => {
      drag(e.translationX, Math.max(0, e.translationY));
    })
    .onEnd((e) => {
      release(e.velocityY);
      // From here on nobody is playing.
      if (letGo(e.translationY, e.velocityY)) runOnJS(onLeave)();
    });
  return (
    <GestureDetector gesture={pull}>
      <View style={[styles.strip, { height, paddingHorizontal: Spacing.md + edge }]}>
        <View style={styles.names}>
          <Pressable onPress={lying && !sure ? () => setSure(true) : onClose} hitSlop={lying ? 0 : 6} style={({ pressed }) => [styles.pill, styles.out, pressed && styles.pressed]} accessibilityRole="button" accessibilityLabel={t('webgames.close', { name })}>
            <Animated.View key={says.key} entering={FadeInUp.duration(200)} exiting={FadeOut.duration(80)} style={styles.says} accessibilityLiveRegion="polite">
              <Ionicons name={says.icon} size={20} color={PlayColors.onScrim} />
              <Text style={[Typography.label, styles.name]} numberOfLines={1} maxFontSizeMultiplier={1.4}>{says.text}</Text>
            </Animated.View>
          </Pressable>
          {mark ? <TestMark over work={mark === 'work'} /> : null}
        </View>
        {side.mic ? (
          <Pressable
            onPress={side.mic.toggle}
            hitSlop={4}
            style={({ pressed }) => [styles.pill, styles.mic, side.mic?.on && styles.talks, pressed && styles.pressed]}
            accessibilityRole="switch"
            aria-checked={side.mic.on}
            accessibilityLabel={t(side.mic.on ? 'play.mic_on' : 'play.mic_off')}
          >
            <Ionicons name={side.mic.on ? 'mic' : 'mic-off'} size={18} color={side.mic.on ? PlayColors.goldInk : PlayColors.onScrim} />
          </Pressable>
        ) : null}
        {side.table ? <TablePill people={side.people} speaking={side.speaking} still={still} onPress={side.openPeople} /> : null}
        <Pressable onPress={onAbout} hitSlop={6} style={({ pressed }) => [styles.pill, styles.more, pressed && styles.pressed]} accessibilityRole="button" accessibilityLabel={t('webgames.about', { name })}>
          <Ionicons name="ellipsis-horizontal" size={20} color={PlayColors.onScrim} />
        </Pressable>
      </View>
    </GestureDetector>
  );
}

/** What went wrong, in words, and the two ways on. */
function TroubleCard({ name, by = '', trouble, alone, bottom, onAgain, onClose, onTell }: { name: string; by?: string; trouble: Trouble; alone: boolean; bottom: number; onAgain: () => void; onClose: () => void; onTell?: () => Promise<boolean> }) {
  const c = useTable();
  const [told, setTold] = useState<'no' | 'going' | 'yes'>('no');
  const tell = async () => {
    setTold('going');
    setTold((await onTell?.()) ? 'yes' : 'no');
  };
  return (
    <Animated.View exiting={FadeOut.duration(140)} style={[styles.trouble, { bottom: bottom + Spacing.md }]} accessibilityLiveRegion="assertive">
      <Floating style={styles.card}>
        <Text style={[Typography.h2, { color: c.text }]} accessibilityRole="header">{t('webgames.broke_title')}</Text>
        <Text style={[Typography.callout, { color: c.soft }]}>{t(`webgames.${trouble}_body`, { name })}</Text>
        <View style={styles.ways}>
          <TableButton label={t('webgames.again')} tone="main" onPress={onAgain} />
          <TableButton label={t(alone ? 'webgames.back_alone' : 'webgames.back')} onPress={onClose} />
        </View>
        {/* With no network there is nobody to tell, and nothing that they did wrong. */}
        {onTell && trouble !== 'away' ? (
          <View style={styles.tell}>
            <Text style={[Typography.caption, styles.told, { color: c.soft }]}>{told === 'yes' ? t('webgames.told_it', { name: by }) : t('webgames.tell_what')}</Text>
            {told === 'yes' ? null : <TableButton small label={t('webgames.tell')} busy={told === 'going'} onPress={() => void tell()} />}
          </View>
        ) : null}
      </Floating>
    </Animated.View>
  );
}

/** Whether something has gone on for this long. */
function useWaited(on: boolean, ms: number, round: number): boolean {
  const [waited, setWaited] = useState(false);
  useEffect(() => {
    if (!on) return;
    const timer = setTimeout(() => setWaited(true), ms);
    return () => {
      clearTimeout(timer);
      setWaited(false);
    };
  }, [on, ms, round]);
  return waited;
}

/** The app is the one in front. */
function useActive(): boolean {
  const [active, setActive] = useState(() => AppState.currentState !== 'background');
  const was = useRef(active);
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      const now = state === 'active';
      if (was.current === now) return;
      was.current = now;
      setActive(now);
    });
    return () => sub.remove();
  }, []);
  return active;
}

const styles = StyleSheet.create({
  shade: { backgroundColor: '#000' },
  hole: { position: 'absolute', overflow: 'hidden', backgroundColor: PlayColors.goldInk },
  inside: { position: 'absolute' },
  dim: { backgroundColor: PlayColors.scrim },
  strip: { position: 'absolute', top: 0, left: 0, right: 0, flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', gap: Spacing.md, paddingBottom: (STRIP - 38) / 2 },
  // Over any picture a game can draw: the dark of what lies on a photo.
  pill: { height: 38, borderRadius: Radii.pill, backgroundColor: PlayColors.scrim, flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
  out: { paddingLeft: Spacing.sm, paddingRight: Spacing.lg, flexShrink: 1 },
  says: { flexDirection: 'row', alignItems: 'center', gap: 6, flexShrink: 1 },
  more: { width: Sizes.hitTarget },
  mic: { width: 38 },
  talks: { backgroundColor: PlayColors.gold },
  // The name gives way before the mark does.
  names: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, flexGrow: 1, flexShrink: 1 },
  name: { color: PlayColors.onScrim, flexShrink: 1 },
  pressed: { opacity: 0.7 },
  asker: { position: 'absolute', left: Spacing.md, right: Spacing.md, maxWidth: 460, alignSelf: 'center' },
  trouble: { position: 'absolute', left: Spacing.md, right: Spacing.md, alignItems: 'center' },
  card: { padding: Spacing.xl, gap: Spacing.sm, width: '100%', maxWidth: 440 },
  ways: { gap: Spacing.sm, marginTop: Spacing.md },
  tell: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, marginTop: Spacing.sm },
  told: { flex: 1 },
});
