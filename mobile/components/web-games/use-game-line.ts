import * as Haptics from 'expo-haptics';
import { useEffect, useMemo, useRef, useState, type RefObject } from 'react';
import { useWindowDimensions } from 'react-native';

import type { FrameHandle } from '@/components/web-games/frame-props';
import { ApiError } from '@/data/api/client';
import { onMyLook } from '@/data/character/store';
import { onInstalled } from '@/data/creations/installed';
import { ask, may, setGrant, shownTo } from '@/data/creations/grants';
import { showToast } from '@/data/toast-store';
import { gameInRoom } from '@/data/web-games/at-table';
import { readScores, submitScore } from '@/data/web-games/boards';
import { capsOf, gameBridge, restsAfterNo, type Heard, type Hello } from '@/data/web-games/bridge';
import type { Probe } from '@/data/web-games/probe';
import { packPlay, type WebGame, type WebPlay } from '@/data/web-games/model';
import { lookTo, whoPlays } from '@/data/web-games/shown';
import { openBox, type Opened } from '@/data/web-games/store';
import { useReduceMotion } from '@/hooks/use-reduce-motion';
import { useStableCallback } from '@/hooks/use-stable-callback';
import { useTheme } from '@/hooks/use-theme';
import { getLocale, t } from '@/i18n';

/**
 * `away`: its page could not be fetched. `late`: its first picture never came.
 * `stuck`: it was playing, and has gone quiet. `gone`: the phone closed it.
 */
export type Trouble = 'away' | 'late' | 'stuck' | 'gone';

const LOOK_EVERY = 1000;
const SAVE_AFTER = 800;
/** For what this person did on another phone. The picture is still growing for a part of it. */
const PULLS_WITHIN = 1200;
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

/** What there is around a game for it to be played with others. All of it is asked of the person by the app, and never by the game. */
export type Others = {
  /** Friends are at a table already, and the game goes straight to them. */
  waiting: boolean;
  /** True when this phone is at a table. Whoever says no is asked again when the game asks again. */
  join: () => Promise<boolean>;
  /** True when somebody was called. */
  invite: () => Promise<boolean>;
};

/** A no to a game, in one word for whoever makes it. */
const refuse = (word: string): never => {
  throw new Error(word);
};
const wordOf = (e: unknown): string => {
  if (!(e instanceof ApiError)) return e instanceof Error && /^[a-z_]{1,40}$/.test(e.message) ? e.message : 'failed';
  return e.status ? (e.code ?? 'failed') : 'offline';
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
  /** It draws people as they made themselves, and was told how this one is. */
  draws: boolean;
};

/** The app's end of the line to a game: what it is told, and what is done with what it says. */
export function useGameLine({ game, opened, insets, stopped, chatId, canSend, others, onExit, renew, fresh = 0, probed = false, onProbe, onPainted }: {
  game: WebGame;
  opened?: Opened;
  /** What the phone and the app's own strip take: top, right, bottom, left. */
  insets: Hello['insets'];
  /** Nobody is looking at it. */
  stopped: boolean;
  /** The chat it was opened in: its board is the one of that chat. */
  chatId?: string;
  /** There is a chat to send to. */
  canSend: boolean;
  /** Left out where a game is alone by its nature, as a version that is only on the computer of who makes it. */
  others?: Others;
  /** The person asked to leave, in the game. */
  onExit: () => void;
  /** Asks the server where the game is now. What was known may be from before a new release. */
  renew: () => Promise<void>;
  /** Another number each time the page has to be opened anew, by whoever makes the game. */
  fresh?: number;
  /** It is under test, and has the probe in its page. */
  probed?: boolean;
  /** What the probe tells, and what a game says by itself when it breaks. */
  onProbe?: (m: Probe) => void;
  /** Its first picture is there, and how long it took. */
  onPainted?: (ms: number) => void;
}): GameLine {
  const { colors, isDark } = useTheme();
  const calm = useReduceMotion();
  const letters = useWindowDimensions().fontScale;
  const frame = useRef<FrameHandle>(null);
  const [round, setRound] = useState(0);
  const [clearing, setClearing] = useState<'wait' | 'renew' | null>(null);
  const [painted, setPainted] = useState(false);
  const [trouble, setTrouble] = useState<Trouble | null>(null);
  const [draws, setDraws] = useState(false);
  const [card, setCard] = useState<{ id: number; play: WebPlay } | null>(null);
  // Another version may take its place on the same stage, as at a table of one under test, and that one has a box of its own.
  const its = game.keeps ?? game.id;
  const box = useMemo(() => openBox(its), [its]);
  const keeps = game.asks.includes('storage');
  const [has, setHas] = useState(!keeps);
  useEffect(() => {
    if (!keeps) return;
    const late = setTimeout(() => setHas(true), PULLS_WITHIN);
    void box.pull().finally(() => setHas(true));
    return () => clearTimeout(late);
  }, [box, keeps]);
  const saving = useRef<ReturnType<typeof setTimeout>>(undefined);
  /** What it asks for and hears no to: to send, and to play with others. */
  const [sending] = useState(() => restsAfterNo());
  const [playing] = useState(() => restsAfterNo());

  const caps = capsOf(game, { send: canSend, rooms: !!others });
  const quietUntil = useRef(0);
  const room = useRef<ReturnType<typeof gameInRoom>>(null);
  useEffect(() => {
    const it = gameInRoom((events) => frame.current?.say({ room: events }));
    room.current = it;
    return () => {
      it.part();
      it.gone();
    };
  }, []);

  const answerTo = async (m: Extract<Heard, { type: 'ask' }>): Promise<unknown> => {
    if (!m.what) return refuse('unknown');
    if (!caps.includes(m.what)) return refuse('not_allowed');
    switch (m.what) {
      case 'player': {
        const who = await whoPlays(game.id, { draws: !!m.look });
        if (m.look && who.look) setDraws(true);
        return who;
      }
      case 'join':
        // Whoever came in by a table where somebody waits has said yes to it with that very touch.
        if (others!.waiting && may(game.id, 'rooms') !== 'yes') setGrant(game.id, 'rooms', true);
        if (may(game.id, 'rooms') === 'no') {
          // They said no before, and now touch the button of the game: it has to say why nothing comes. A game may ask in every frame.
          if (Date.now() > quietUntil.current) showToast(t('webgames.rooms_off', { name: game.name }), 'info');
          quietUntil.current = Date.now() + 4000;
          return false;
        }
        if (!others!.waiting && !playing.mayAsk()) return false;
        if (!(await ask(game.id, 'rooms')) || !(await others!.join())) {
          playing.heard(false);
          return false;
        }
        playing.heard(true);
        room.current?.join();
        return true;
      case 'leave':
        room.current?.part();
        return true;
      case 'invite': {
        if (!playing.mayAsk()) return false;
        const yes = (await ask(game.id, 'rooms')) && (await others!.invite());
        playing.heard(yes);
        return yes;
      }
      case 'score':
        return (await ask(game.id, 'leaderboard')) ? submitScore(game, m, chatId) : refuse('not_allowed');
      case 'scores':
        return (await ask(game.id, 'leaderboard')) ? readScores(game, m, chatId) : refuse('not_allowed');
    }
  };

  const heard = useStableCallback((m: Heard) => {
    switch (m.type) {
      case 'painted':
        if (!painted) onPainted?.(Date.now() - began.current);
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
        if (!keeps) break;
        box.put(m.key, m.value);
        clearTimeout(saving.current);
        saving.current = setTimeout(box.save, SAVE_AFTER);
        break;
      case 'share': {
        const play = canSend && !card && sending.mayAsk() ? packPlay(game.id, m.card) : null;
        if (play) setCard({ id: m.id, play });
        else frame.current?.say({ id: m.id, value: false });
        break;
      }
      case 'ask': {
        const { id } = m;
        const page = round;
        const say = (answer: { value: unknown } | { error: string }) => {
          // Another page has other questions under the same numbers.
          if (now.current === page) frame.current?.say({ id, ...answer });
        };
        void answerTo(m).then((value) => say({ value }), (e: unknown) => say({ error: wordOf(e) }));
        break;
      }
      case 'room':
        room.current?.do(m.do);
        break;
      case 'exit':
        onExit();
        break;
      case 'log':
      case 'frames':
        onProbe?.(m);
    }
  });
  // Somebody who changes their character over a game is the new one in it at once.
  useEffect(() => {
    if (!draws) return;
    let was = lookTo(game.id);
    // Another character, or another word on whether this game sees it.
    const again = () => {
      const look = lookTo(game.id);
      if (look === was) return;
      was = look;
      frame.current?.say({ say: 'look', look });
    };
    const off = [onMyLook(again), onInstalled(again)];
    return () => off.forEach((f) => f());
  }, [draws, game.id]);
  const [line] = useState(() => gameBridge(heard, Date.now, { probed, onDropped: () => room.current?.remind() }));
  const began = useRef(0);
  const now = useRef(round);
  useEffect(() => {
    now.current = round;
    // The page that was in the room is gone, and this one has not asked yet.
    return () => room.current?.part();
  }, [round]);

  const where = useStableCallback(renew);

  // It is told when nobody looks, and is not held to its word meanwhile.
  const wasStopped = useRef(false);
  useEffect(() => {
    if (wasStopped.current === stopped) return;
    wasStopped.current = stopped;
    line.pause(stopped);
    room.current?.sleep(stopped);
    frame.current?.say({ say: stopped ? 'pause' : 'resume' });
    if (stopped) box.push();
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
      began.current = Date.now();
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
      box.push();
    },
    [box],
  );

  // It was saved again on the computer: the new page takes the place of the last one, on the same screen.
  const page = `${fresh} ${game.page}`;
  const last = useRef(page);
  useEffect(() => {
    if (!began.current) began.current = Date.now();
    if (last.current === page) return;
    last.current = page;
    box.save();
    line.open();
    began.current = Date.now();
    setPainted(false);
    setTrouble(null);
    setCard(null);
    setRound((n) => n + 1);
  }, [page, line, box]);

  const { primary } = colors;
  const theme = useMemo(() => ({ dark: isDark, main: primary }), [isDark, primary]);
  const [top, right, bottom, left] = insets;
  const look = useMemo(() => ({ theme, insets: [top, right, bottom, left] as Hello['insets'], letters }), [theme, top, right, bottom, left, letters]);
  const told = useRef(look);
  useEffect(() => {
    if (told.current === look) return;
    told.current = look;
    frame.current?.say({ say: 'theme', hello: look });
  }, [look]);

  return {
    frame,
    open: has && !clearing && trouble !== 'gone' && trouble !== 'away',
    round,
    hello: () => ({
      theme,
      insets,
      // To a creator's game, the name that was chosen for it.
      name: shownTo(game.id).name,
      lang: getLocale(),
      calm,
      letters,
      caps,
      share: canSend,
      ...(opened || others?.waiting ? { start: { from: opened?.from, data: opened?.play?.data, ...(others?.waiting ? { room: true } : {}) } } : {}),
      store: box.all(),
    }),
    said: line.hear,
    lost: setTrouble,
    painted,
    trouble,
    draws,
    asked: card?.play ?? null,
    answer: (sent) => {
      if (card) {
        frame.current?.say({ id: card.id, value: sent });
        sending.heard(sent);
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
