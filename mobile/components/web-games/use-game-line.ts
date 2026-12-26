import * as Haptics from 'expo-haptics';
import { useEffect, useMemo, useRef, useState, type RefObject } from 'react';

import type { FrameHandle } from '@/components/web-games/frame-props';
import { useCurrentUser } from '@/data/auth-store';
import { firstName } from '@/data/play-model';
import { gameBridge, restAfter, type Heard, type Hello } from '@/data/web-games/bridge';
import { packPlay, type WebGame, type WebPlay } from '@/data/web-games/model';
import { openBox, type Opened } from '@/data/web-games/store';
import { useReduceMotion } from '@/hooks/use-reduce-motion';
import { useStableCallback } from '@/hooks/use-stable-callback';
import { useTheme } from '@/hooks/use-theme';
import { getLocale } from '@/i18n';

/**
 * `away`: its page could not be fetched. `late`: its first picture never came.
 * `stuck`: it was playing, and has gone quiet. `gone`: the phone closed it.
 */
export type Trouble = 'away' | 'late' | 'stuck' | 'gone';

const LOOK_EVERY = 1000;
const SAVE_AFTER = 800;
/**
 * Between the page that broke and the one that takes its place. A page that
 * hangs holds its process, and one opened before that is gone lands in the same
 * process and hangs with it. Chrome gives a page half a second to leave: 300 ms
 * after it the next one never opens, and 600 ms after it always does.
 */
const CLEARS_IN = 1000;

const TOUCH = {
  light: () => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light),
  firm: () => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium),
  win: () => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success),
};

export type GameLine = {
  frame: RefObject<FrameHandle | null>;
  /** There is a page to show. Not after the phone closed it, nor in the moment before another takes its place. */
  open: boolean;
  /** Another one each time the game is opened anew. */
  round: number;
  hello: () => Hello;
  said: (raw: unknown) => void;
  lost: (how: 'away' | 'gone') => void;
  /** Its first picture is there. */
  painted: boolean;
  trouble: Trouble | null;
  /** What it asks to send. */
  asked: WebPlay | null;
  answer: (sent: boolean) => void;
  again: () => void;
};

/** The app's end of the line to a game: what it is told, and what is done with what it says. */
export function useGameLine({ game, opened, insets, stopped, canSend, renew }: {
  game: WebGame;
  opened?: Opened;
  /** What the phone and the app's own strip take: top, right, bottom, left. */
  insets: Hello['insets'];
  /** Nobody is looking at it. */
  stopped: boolean;
  /** There is a chat to send to. */
  canSend: boolean;
  /** Asks the server where the game is now. What was known may be from before a new release. */
  renew: () => Promise<void>;
}): GameLine {
  const { colors, isDark } = useTheme();
  const calm = useReduceMotion();
  const user = useCurrentUser();
  const frame = useRef<FrameHandle>(null);
  const [round, setRound] = useState(0);
  const [clearing, setClearing] = useState<'wait' | 'renew' | null>(null);
  const [painted, setPainted] = useState(false);
  const [trouble, setTrouble] = useState<Trouble | null>(null);
  const [card, setCard] = useState<{ id: number; play: WebPlay } | null>(null);
  const [box] = useState(() => openBox(game.id));
  const saving = useRef<ReturnType<typeof setTimeout>>(undefined);
  /** How many times in a row it asked to send and heard no, and until when it is not heard. */
  const refused = useRef({ times: 0, until: 0 });

  const heard = useStableCallback((m: Heard) => {
    switch (m.type) {
      case 'painted':
        setPainted(true);
        setTrouble(null);
        // The phone may have rung while it was on its way, with nobody there yet to be told.
        if (stopped) frame.current?.say({ say: 'pause' });
        break;
      case 'alive':
        // It only took its time.
        if (trouble === 'stuck') setTrouble(null);
        break;
      case 'haptic':
        void TOUCH[m.kind]().catch(() => {});
        break;
      case 'store':
        box.put(m.key, m.value);
        clearTimeout(saving.current);
        saving.current = setTimeout(box.save, SAVE_AFTER);
        break;
      case 'share': {
        const play = canSend && !card && Date.now() >= refused.current.until ? packPlay(game.id, m.card) : null;
        if (play) setCard({ id: m.id, play });
        else frame.current?.say({ id: m.id, value: false });
        break;
      }
    }
  });
  const [line] = useState(() => gameBridge(heard));

  const where = useStableCallback(renew);

  // It is told when nobody looks, and is not held to its word meanwhile.
  const wasStopped = useRef(false);
  useEffect(() => {
    if (wasStopped.current === stopped) return;
    wasStopped.current = stopped;
    line.pause(stopped);
    frame.current?.say({ say: stopped ? 'pause' : 'resume' });
    if (stopped) box.save();
  }, [stopped, line, box]);

  useEffect(() => {
    const look = setInterval(() => setTrouble((was) => was ?? line.trouble()), LOOK_EVERY);
    return () => clearInterval(look);
  }, [line]);
  useEffect(() => {
    if (!clearing) return;
    let here = true;
    const cleared = new Promise((done) => setTimeout(done, CLEARS_IN));
    void Promise.all([cleared, clearing === 'renew' ? where() : null]).then(() => {
      if (!here) return;
      line.open();
      setRound((n) => n + 1);
      setClearing(null);
    });
    return () => {
      here = false;
    };
  }, [clearing, where, line]);
  useEffect(
    () => () => {
      clearTimeout(saving.current);
      box.save();
    },
    [box],
  );

  const { primary } = colors;
  const theme = useMemo(() => ({ dark: isDark, main: primary }), [isDark, primary]);
  const [top, right, bottom, left] = insets;
  const told = useRef(theme);
  useEffect(() => {
    if (told.current === theme) return;
    told.current = theme;
    frame.current?.say({ say: 'theme', hello: { theme, insets: [top, right, bottom, left] } });
  }, [theme, top, right, bottom, left]);

  return {
    frame,
    open: !clearing && trouble !== 'gone' && trouble !== 'away',
    round,
    hello: () => ({
      theme,
      insets,
      name: user ? firstName({ name: user.display_name ?? '', username: user.username }) : '',
      lang: getLocale(),
      calm,
      share: canSend,
      ...(opened ? { start: { from: opened.from, data: opened.play?.data } } : {}),
      store: box.all(),
    }),
    said: line.hear,
    lost: setTrouble,
    painted,
    trouble,
    asked: card?.play ?? null,
    answer: (sent) => {
      if (card) {
        frame.current?.say({ id: card.id, value: sent });
        const times = sent ? 0 : refused.current.times + 1;
        refused.current = { times, until: sent ? 0 : Date.now() + restAfter(times) };
      }
      setCard(null);
    },
    again: () => {
      line.open();
      setPainted(false);
      setTrouble(null);
      setCard(null);
      // After a page that hung or was closed, the address is still right.
      setClearing(trouble === 'away' || trouble === 'late' ? 'renew' : 'wait');
    },
  };
}
