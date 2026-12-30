import { useIsFocused } from '@react-navigation/native';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';

import { useStrangerRules } from '@/components/play/consent';
import { TableInvite, TablePeople, WithWhom, type With } from '@/components/web-games/table-sheets';
import type { Others } from '@/components/web-games/use-game-line';
import { ApiError } from '@/data/api/client';
import { findWebMatch, getWebTableCard, inviteToTable, meetAtWebGame, openWebTable, type WebOfTable, type WebTable } from '@/data/api/play';
import { getCurrentUser, useCurrentUser } from '@/data/auth-store';
import { rivalsOfChat } from '@/data/group-store';
import { askRival, playersWith } from '@/data/opponent';
import { useChatWebTables } from '@/data/play-chat';
import { joinMedia, leaveMedia, setTableMic, silenceTable, usePlayMedia } from '@/data/play-media';
import { firstName } from '@/data/play-model';
import { whoIs } from '@/data/play-people';
import { dismissPlayNotice, usePlay } from '@/data/play-store';
import { showToast } from '@/data/toast-store';
import { enterWebTable, getWebTableState, leaveWebTable, startWebTable, useAtWebTable } from '@/data/web-games/at-table';
import type { WebGame, WebPlay } from '@/data/web-games/model';
import { buildToOpen, gameOfTable, isOfTable } from '@/data/web-games/table-game';
import { newsOf, openTableOf, peopleAt, type News, type Someone } from '@/data/web-games/table-look';
import { useStableCallback } from '@/hooks/use-stable-callback';
import { t } from '@/i18n';

/** The table that a game is opened to: from its card, from an invitation, from a notification. */
export type Enter = { id: string; watch?: boolean };

export type TableWords = { key: string; text: string; icon: 'cloud-offline-outline' | 'hourglass-outline' | 'people-outline' | 'search-outline' };

export type StageTable = {
  table: WebTable | null;
  people: Someone[];
  others: Others;
  /** What the strip says in the place of the name, if there is anything. */
  words: TableWords | null;
  speaking: (user: string) => boolean;
  /** Left out when there is nobody to talk to, or no voice at this table. */
  mic?: { on: boolean; toggle: () => void };
  /** A sheet of the app is over the game. */
  covered: boolean;
  openPeople: () => void;
  sheets: ReactNode;
};

type Sheet = 'whom' | 'people' | 'invite';
const NEWS_MS = 2600;
const DOOR_EVERY = 6000;
/** Alone for this long, looking for somebody: it is said that there may be nobody now. */
const ALONE_MS = 30_000;
const NOBODY: Someone[] = [];

/**
 * The table round a web game: with whom, who is there, and what is said of them
 * on the strip. A game only ever asks to be with others. Who they are, and how
 * they came, is between the person and the app.
 */
export function useStageTable({ game, chat, send, enter, onVersion }: {
  game: WebGame;
  chat?: { id: string; title: string; avatar?: string; group: boolean };
  /** Puts a card in the chat. */
  send?: (play: WebPlay) => boolean;
  enter?: Enter;
  /** The table began with another version, and that is the one to open. */
  onVersion: (game: WebGame) => void;
}): StageTable {
  // A sheet is over the whole screen, and would stay in front of a page that opens over the game.
  const focused = useIsFocused();
  const me = useCurrentUser()?.id ?? '';
  const at = useAtWebTable();
  const table = at.table?.web.id === game.id && !at.ended ? at.table : null;
  const { guard, sheet: rules } = useStrangerRules();
  const [sheet, setSheet] = useState<Sheet | null>(null);
  /** On an iPhone the next one only comes up when the last has gone. */
  const then = useRef<Sheet | null>(null);
  const [busy, setBusy] = useState<With | null>(null);
  const [failed, setFailed] = useState(false);
  /** The table whose host was asked to let this person in. */
  const [door, setDoor] = useState<string | null>(null);
  const told = useRef(false);
  const waiting = useRef<{ entering?: Promise<boolean>; whom?: (yes: boolean) => void; door?: (yes: boolean) => void; invited?: { yes: boolean; done: (yes: boolean) => void } }>({});

  /** The page that everybody there runs. */
  const sameVersion = async (web: WebOfTable): Promise<boolean> => {
    if (isOfTable(game, web)) return true;
    const its = await gameOfTable(web);
    if (its) onVersion(its);
    else leaveWebTable();
    return !!its;
  };
  /** Runs it, with the rules of playing with strangers before it if they were never read. */
  const sit = (act: () => Promise<boolean>): Promise<boolean> =>
    new Promise((done) => {
      void guard(async () => done(await act()), { from_chat: !!chat }, () => done(false));
    });
  const go = async ({ id, watch }: Enter): Promise<boolean> => {
    if ((await enterWebTable(id, { watch })) === 'in') return sameVersion(getWebTableState().table!.web);
    showToast(t('play.asked'), 'success');
    setDoor(id);
    return new Promise((done) => {
      waiting.current.door = done;
    });
  };
  const answered = (yes: boolean) => {
    setDoor(null);
    waiting.current.door?.(yes);
    waiting.current.door = undefined;
  };

  const join = useStableCallback(async (): Promise<boolean> => {
    const w = waiting.current;
    if (w.entering) {
      const came = await w.entering;
      w.entering = undefined;
      return came;
    }
    if (table && isOfTable(game, table.web)) return true;
    if (w.whom || w.door) return false;
    // From a computer it opens on this phone alone, so there is nobody to choose.
    if (game.channel === 'dev') return sit(alone);
    setSheet('whom');
    return new Promise((done) => {
      w.whom = done;
    });
  });
  const sayAlone = () => showToast(t('webgames.dev_alone'), 'info');
  const alone = async (): Promise<boolean> => {
    startWebTable(await openWebTable({ id: game.id, build: game.build, access: 'friends' }), { opened: true });
    if (!told.current) sayAlone();
    told.current = true;
    return true;
  };
  const decided = (yes: boolean) => {
    const { whom } = waiting.current;
    waiting.current.whom = undefined;
    whom?.(yes);
  };
  const invite = useStableCallback((): Promise<boolean> => {
    const ask = () =>
      new Promise<boolean>((done) => {
        waiting.current.invited = { yes: false, done };
      });
    if (table?.web.channel === 'dev') {
      sayAlone();
      return Promise.resolve(false);
    }
    if (table?.origin === 'match') {
      showToast(t('webgames.strangers_come'), 'info');
      return Promise.resolve(false);
    }
    if (table) {
      setSheet('invite');
      return ask();
    }
    return join().then((came) => came && (then.current === 'invite' ? ask() : true));
  });

  const pick = async (who: With) => {
    setBusy(who);
    const came = await sit(async () => {
      if (typeof who === 'object') {
        // Asked at the door, there is nothing more to choose.
        const going = go({ id: who.table, watch: who.watch });
        setTimeout(() => waiting.current.door && setSheet(null), 0);
        return going;
      }
      if (who === 'anyone') {
        const { table_id: id } = await findWebMatch(game.id, buildToOpen(game));
        return !!id && go({ id });
      }
      if (who === 'chat') {
        const rival = chat!.group && game.seats === 2 ? await askRival(rivalsOfChat(chat!.id)) : [];
        if (!rival) return false;
        const players = playersWith(getCurrentUser()?.id, rival);
        const { opened, ...its } = await meetAtWebGame(chat!.id, game.id, buildToOpen(game), players);
        if (players && opened) void inviteToTable(its.id, rival).catch(() => {});
        startWebTable(its, { opened });
        if (!(await sameVersion(its.web))) return false;
        // Somebody may have opened one meanwhile, and then the chat knows.
        if (opened) send?.({ id: game.id, table: its.id });
        return true;
      }
      const its = await openWebTable({ id: game.id, build: buildToOpen(game), access: 'friends' });
      startWebTable(its, { opened: true });
      return sameVersion(its.web);
    });
    setBusy(null);
    if (came) {
      then.current = who === 'friends' ? 'invite' : null;
      setSheet(null);
      decided(true);
    } else if (typeof who === 'object') {
      setSheet(null);
      decided(false);
    }
  };

  const start = useStableCallback(() => {
    if (!enter || (getWebTableState().table?.id === enter.id && !getWebTableState().ended)) return;
    waiting.current.entering = sit(() => go(enter)).then((came) => {
      setFailed(!came);
      return came;
    });
  });
  useEffect(start, [start]);

  // The answer of the host, or its absence: it may never have reached this phone.
  const { notice } = usePlay();
  const said = door && notice?.tableId === door && (notice.kind === 'accepted' || notice.kind === 'declined') ? notice : null;
  const let_in = useStableCallback(async (id: string) => {
    const came = await enterWebTable(id).then((how) => how === 'in' && sameVersion(getWebTableState().table!.web), () => false);
    answered(came);
  });
  const refused = useStableCallback(() => {
    showToast(t('play.declined'), 'info');
    answered(false);
  });
  useEffect(() => {
    if (!said || !door) return;
    dismissPlayNotice(said.id);
    if (said.kind === 'accepted') void let_in(door);
    else refused();
  }, [said, door, let_in, refused]);
  useEffect(() => {
    if (!door) return;
    const timer = setInterval(() => {
      getWebTableCard(door).then(
        ({ can }) => {
          if (can === 'in' || can === 'join') void let_in(door);
          else if (can !== 'pending') refused();
        },
        (e) => {
          if (e instanceof ApiError && e.status === 404) refused();
        },
      );
    }, DOOR_EVERY);
    return () => clearInterval(timer);
  }, [door, let_in, refused]);

  // Whoever closes the game gets up, however it is closed.
  useEffect(
    () => () => {
      if (getWebTableState().table?.web.id === game.id) leaveWebTable();
    },
    [game.id],
  );

  // How it ended, when it was not this person who left.
  const { ended } = at;
  const its = at.table?.web.id === game.id;
  useEffect(() => {
    if (its && ended && ended !== 'left') showToast(t(`webgames.end_${ended}`), 'info');
  }, [its, ended]);

  // ── who is there ──
  const { stage, here } = at.look;
  // Until this phone hears, and while it hears nobody, there is nothing to say of the others.
  const people = useMemo(() => (table ? peopleAt(table, me, stage === 'in' ? here : undefined) : NOBODY), [table, me, stage, here]);
  const last = useRef<{ id: string; people: Someone[] } | null>(null);
  const [news, setNews] = useState<(News & { n: number }) | null>(null);
  useEffect(() => {
    const was = last.current;
    last.current = table ? { id: table.id, people } : null;
    const what = was && was.id === table?.id ? newsOf(was.people, people) : null;
    if (what) setNews((old) => ({ ...what, n: (old?.n ?? 0) + 1 }));
  }, [table, people]);
  useEffect(() => {
    if (!news) return;
    const timer = setTimeout(() => setNews(null), NEWS_MS);
    return () => clearTimeout(timer);
  }, [news]);
  const looks = table?.origin === 'match' && people.length < 2 ? table.id : null;
  const [nobody, setNobody] = useState<string | null>(null);
  useEffect(() => {
    if (!looks) return;
    const timer = setTimeout(() => setNobody(looks), ALONE_MS);
    return () => {
      clearTimeout(timer);
      setNobody(null);
    };
  }, [looks]);
  const words = ((): TableWords | null => {
    if (door) return { key: 'door', text: t('webgames.at_the_door'), icon: 'hourglass-outline' };
    if (!table) return null;
    if (stage === 'fallen') return { key: 'fallen', text: t('webgames.me_fell'), icon: 'cloud-offline-outline' };
    if (!news && looks) return { key: nobody === looks ? 'nobody' : 'looks', text: t(nobody === looks ? 'webgames.nobody_now' : 'webgames.looking'), icon: 'search-outline' };
    if (!news) return null;
    const name = firstName(whoIs(news.who, table.people));
    return { key: `news ${news.n}`, text: t(`webgames.news_${news.what}`, { name }), icon: news.what === 'fell' ? 'cloud-offline-outline' : 'people-outline' };
  })();

  // ── voice ──
  const media = usePlayMedia();
  const mine = people.find((p) => p.mine);
  const talks = table && table.origin === 'table' && table.media_open && people.length > 1 ? table.id : null;
  useEffect(() => {
    if (!talks) return;
    void joinMedia(talks);
    return () => void leaveMedia();
  }, [talks]);
  const may = !!talks && mine?.seat !== null && mine?.person.media_ok !== false;
  useEffect(() => {
    if (!may) void silenceTable();
  }, [may]);
  const toggle = () => void setTableMic(!media.micOn).catch(() => showToast(t('play.mic_refused'), 'error'));

  // A dark screen stops the heartbeat, and the seat goes with it.
  const sits = !!table;
  useEffect(() => {
    if (!sits) return;
    void activateKeepAwakeAsync('web-table').catch(() => {});
    return () => void Promise.resolve(deactivateKeepAwake('web-table')).catch(() => {});
  }, [sits]);

  const open = openTableOf(useChatWebTables(chat?.id), game.id, buildToOpen(game));
  const gone = () => {
    const next = then.current;
    then.current = null;
    if (next) setSheet(next);
  };
  return {
    table,
    people,
    others: { waiting: sits || (!!enter && !failed), join, invite },
    words,
    speaking: (user) => !!media.faces[user]?.speaking,
    ...(may && media.status === 'on' ? { mic: { on: media.micOn, toggle } } : {}),
    covered: sheet !== null,
    openPeople: () => setSheet('people'),
    sheets: (
      <>
        <WithWhom
          name={game.name}
          test={game.channel === 'beta'}
          chat={send ? chat : undefined}
          table={open}
          me={me}
          busy={busy}
          visible={focused && sheet === 'whom'}
          onPick={(who) => void pick(who)}
          onClose={() => {
            if (busy) return;
            setSheet(null);
            decided(false);
          }}
          onGone={gone}
        />
        {table ? (
          <>
            <TablePeople
              table={table}
              people={people}
              me={me}
              voice={!!talks}
              visible={focused && sheet === 'people'}
              onClose={() => setSheet((s) => (s === 'people' ? null : s))}
              onGone={gone}
              onInvite={() => {
                setSheet(null);
                if (table.web.channel === 'dev') return sayAlone();
                then.current = 'invite';
              }}
              onLeave={() => {
                setSheet(null);
                leaveWebTable();
              }}
            />
            <TableInvite
              table={table}
              me={me}
              visible={focused && sheet === 'invite'}
              onClose={() => {
                setSheet(null);
                const { invited } = waiting.current;
                waiting.current.invited = undefined;
                invited?.done(invited.yes);
              }}
              onInvited={() => {
                if (waiting.current.invited) waiting.current.invited.yes = true;
              }}
            />
          </>
        ) : null}
        {rules}
      </>
    ),
  };
}
