import { router } from 'expo-router';
import { useCallback, useEffect, useImperativeHandle, useMemo, useRef, useState, type RefObject } from 'react';
import { AccessibilityInfo, Platform, StyleSheet, useWindowDimensions, View, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';
import { useKeyboardState } from 'react-native-keyboard-controller';
import type { SharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { playError } from '@/components/play/consent';
import { GamesCorner, type GamesCornerHandle } from '@/components/play/games-corner';
import { closeKeyboard } from '@/components/ui/keyboard-away';
import { useActiveCall } from '@/data/active-call';
import type { GameId } from '@/data/api/play';
import { useCurrentUser } from '@/data/auth-store';
import { CORNER_SIZE, cornerForm, oneAtATime, type Door, type Rect } from '@/data/games-door';
import { takeFirstSwing } from '@/data/games-seen';
import { useChatTables } from '@/data/play-chat';
import { foldsFor, isTableGame } from '@/data/play-list';
import { useOffered } from '@/data/play-offered';
import { goToGame } from '@/data/play-meet';
import type { GameKind } from '@/data/play-theme';
import { showToast } from '@/data/toast-store';
import { useGalleryDoor } from '@/data/creations/gallery';
import { loadWebGames, useWebGames } from '@/data/web-games/store';
import { useStableCallback } from '@/hooks/use-stable-callback';

/**
 * What the thread tells the corner without being drawn again: which bubbles
 * can lie under it, how far back it is, and when it comes to rest.
 */
export type ThreadWatch = {
  bubble: (id: string, view: View | null) => void;
  onScroll: (e: NativeSyntheticEvent<NativeScrollEvent>) => void;
  now: RefObject<{ bubbles: Map<string, View>; scrolled: number; rested: (() => void) | null }>;
};

export function useThreadWatch(): ThreadWatch {
  const now = useRef({ bubbles: new Map<string, View>(), scrolled: 0, rested: null as (() => void) | null });
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const bubble = useCallback((id: string, view: View | null) => {
    if (view) now.current.bubbles.set(id, view);
    else now.current.bubbles.delete(id);
  }, []);
  const onScroll = useCallback((e: NativeSyntheticEvent<NativeScrollEvent>) => {
    now.current.scrolled = e.nativeEvent.contentOffset.y;
    // A browser does not say when a scroll ends, so it ends when it stops.
    clearTimeout(timer.current);
    timer.current = setTimeout(() => now.current.rested?.(), 140);
  }, []);
  return useMemo(() => ({ bubble, onScroll, now }), [bubble, onScroll]);
}

export type ChatGamesHandle = { open: () => void; leave: () => void };

type Props = {
  ref?: React.Ref<ChatGamesHandle>;
  chatId: string;
  door: Exclude<Door, null>;
  headerH: number;
  /** How many are in the conversation, me among them, once that is known. */
  people: number | undefined;
  canWrite: boolean;
  watch: ThreadWatch;
  /** The newest message: another one may have come to lie under the corner. */
  newest: string | undefined;
  searching: boolean;
  selecting: boolean;
  /** The sealed messages notice is out. */
  pill: boolean;
  icon: RefObject<View | null>;
  iconX: number | undefined;
  over: SharedValue<number>;
  /** Tells the chat, which knows who may write in it, that someone sat down. */
  tell: (game: GameId, opened: boolean) => void;
  onTruths: () => void;
  onBowling: () => void;
  onOpenChange: (open: boolean) => void;
};

/**
 * The games of a conversation, below its header: the corner of cloth in a
 * group, or what comes down from the icon one to one. A tap on a game sits you
 * at the chat's table for it, or opens it and tells the chat.
 */
export function ChatGames({ ref, chatId, door, headerH, people, canWrite, watch, newest, searching, selecting, pill, icon, iconX, over, tell, onTruths, onBowling, onOpenChange }: Props) {
  const me = useCurrentUser()?.id;
  const window = useWindowDimensions();
  const safeBottom = useSafeAreaInsets().bottom;
  const [size, setSize] = useState({ w: window.width, h: Math.max(1, window.height - headerH) });
  const keyboard = useKeyboardState((k) => k.isVisible);
  const listening = useScreenReader();
  const [aimed, setAimed] = useState(false);
  const [busy, setBusy] = useState<GameKind | null>(null);
  const [once] = useState(() => oneAtATime((work: () => Promise<void>) => work()));
  const corner = useRef<GamesCornerHandle>(null);

  // Asked for only while the cloth is out: the corner itself says nothing of the tables.
  const [shown, setShown] = useState(false);
  const tables = useChatTables(shown ? chatId : undefined);
  // Bowling and two truths and a lie are played in messages.
  const offered = useOffered();
  const folds = useMemo(
    () => foldsFor({ people, tables, me: me ?? '', truths: canWrite, bowling: canWrite, offered }),
    [people, tables, me, canWrite, offered],
  );

  // Ours, in a page of their own (#753). Kept from the last time, and asked for once the cloth is out.
  const webGames = useWebGames();
  const gallery = useGalleryDoor();
  const web = useMemo(() => (webGames?.length || gallery ? { games: webGames ?? [], chatId, door: gallery } : undefined), [webGames, chatId, gallery]);
  useEffect(() => {
    if (shown) void loadWebGames();
  }, [shown]);

  // It hangs out of sight until what is under it has been looked at.
  const area = useRef<View>(null);
  const [under, setUnder] = useState<{ scrolled: number; targets: Rect[] } | null>(null);
  const looks = useRef(0);
  const look = useStableCallback(async () => {
    if (door !== 'corner' || !area.current) return;
    const turn = (looks.current += 1);
    const [from, ...bubbles] = await Promise.all([area.current, ...watch.now.current.bubbles.values()].map(inWindow));
    if (!from || turn !== looks.current) return;
    const targets = bubbles.flatMap((b) => (b ? [{ ...b, x: b.x - from.x, y: b.y - from.y }] : [])).filter((b) => b.y < CORNER_SIZE.full.h && b.y + b.h > 0);
    const next = { scrolled: watch.now.current.scrolled, targets };
    setUnder((was) => (JSON.stringify(was) === JSON.stringify(next) ? was : next));
  });
  useEffect(() => {
    const { current } = watch.now;
    current.rested = () => void look();
    return () => {
      current.rested = null;
    };
  }, [watch, look]);
  useEffect(() => {
    // After a new message has risen into its place, and the keyboard has moved.
    const timer = setTimeout(() => void look(), 320);
    return () => clearTimeout(timer);
  }, [look, newest, size.w, size.h, keyboard]);

  const form = !under && !searching && !selecting
    ? 'tucked'
    : cornerForm({ w: size.w, searching, selecting, scrolled: under?.scrolled ?? 0, keyboard, pill, assisted: listening || aimed, targets: under?.targets ?? [] });

  // Once on this phone it swings, to say that it can be pulled.
  const hangs = door === 'corner' && (form === 'full' || form === 'small');
  useEffect(() => {
    if (!hangs) return;
    const timer = setTimeout(() => void takeFirstSwing().then((first) => first && corner.current?.swing()), 900);
    return () => clearTimeout(timer);
  }, [hangs]);

  const call = useActiveCall();
  const inCall = call?.chatId === chatId ? call.mode : null;
  const elsewhere = inCall ? () => router.push(`/call/${chatId}?mode=${inCall}&games=1`) : undefined;
  useImperativeHandle(ref, () => ({ open: () => corner.current?.open(), leave: () => corner.current?.leave() }));

  const pick = (id: GameKind) =>
    void once(async () => {
      if (!isTableGame(id)) {
        corner.current?.leave();
        if (id === 'bowling') onBowling();
        else onTruths();
        return;
      }
      setBusy(id);
      try {
        await goToGame({ chatId, game: id, seat: folds.find((f) => f.id === id)?.table?.id, tell });
        corner.current?.leave();
      } catch (e) {
        showToast(playError(e), 'error');
      } finally {
        setBusy(null);
      }
    });

  return (
    <View
      ref={area}
      pointerEvents="box-none"
      style={[styles.area, { top: headerH }]}
      onLayout={(e) => {
        const { width: w, height: h } = e.nativeEvent.layout;
        setSize((was) => (was.w === w && was.h === h ? was : { w, h }));
      }}
    >
      <GamesCorner
        ref={corner}
        door={door}
        form={form}
        icon={icon}
        iconX={iconX}
        w={size.w}
        h={size.h}
        folds={folds}
        safeBottom={safeBottom}
        busy={busy}
        onPick={pick}
        web={web}
        onOpenChange={(open) => {
          if (open) closeKeyboard();
          onOpenChange(open);
        }}
        onShownChange={setShown}
        onAimed={setAimed}
        over={over}
        elsewhere={elsewhere}
      />
    </View>
  );
}

/** Where a view is on the window, or null if it has gone meanwhile. */
const inWindow = (view: View) =>
  new Promise<Rect | null>((found) => {
    setTimeout(() => found(null), 200);
    view.measureInWindow((x, y, w, h) => found(w > 0 && h > 0 ? { x, y, w, h } : null));
  });

/** Only a phone says so. A browser never does, and there the focus says enough. */
function useScreenReader(): boolean {
  const [on, setOn] = useState(false);
  useEffect(() => {
    if (Platform.OS === 'web') return;
    void AccessibilityInfo.isScreenReaderEnabled().then(setOn);
    const sub = AccessibilityInfo.addEventListener('screenReaderChanged', setOn);
    return () => sub.remove();
  }, []);
  return on;
}

const styles = StyleSheet.create({
  // Under the header, over everything else in the conversation.
  area: { position: 'absolute', left: 0, right: 0, bottom: 0, zIndex: 9 },
});
