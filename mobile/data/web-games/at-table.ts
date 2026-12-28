import type { Room } from 'livekit-client';
import { useSyncExternalStore } from 'react';

import { ApiError, getBaseUrl } from '@/data/api/client';
import { getWebTable, heartbeatTable, isWebTable, joinWebTable, leaveTable, type WebTable } from '@/data/api/play';
import { getCurrentUser } from '@/data/auth-store';
import { onMyLook } from '@/data/character/store';
import { connection } from '@/data/connection';
import { onInstalled } from '@/data/creations/installed';
import { decryptFromPeer, encryptForPeerOrFail, isEnvelope } from '@/data/crypto';
import { refreshChatTables } from '@/data/play-chat';
import { personIn } from '@/data/mods/ids';
import { rememberPeople, whoIs } from '@/data/play-people';
import { onPlaces, pageHere } from '@/data/play-place';
import { alsoAt } from '@/data/play-store';
import { joinEvents } from '@/data/web-games/bridge';
import { ownLine, sharedLine, type LineEars } from '@/data/web-games/line';
import type { RoomEnd, RoomEvent } from '@/data/web-games/room';
import { roomMeter } from '@/data/web-games/room-meter';
import { roughLine, type Rough } from '@/data/web-games/rough-line';
import { tableSession, type Session, type SessionLook } from '@/data/web-games/session';
import { myCard, onDraws, smallPicture } from '@/data/web-games/shown';

/**
 * The table of a web game that this phone is at. One, as nobody plays at two. It
 * is kept here and not by a screen: a game that is opened anew, or that asks to
 * be in the room only later, finds everybody still there.
 */
export type AtWebTable = {
  table: WebTable | null;
  look: SessionLook;
  /** It is over for this person. The table may still be there to go back to. */
  ended: RoomEnd | 'elsewhere' | null;
};

const NOBODY: ReadonlySet<string> = new Set();
const NOWHERE: AtWebTable = { table: null, look: { stage: 'over', here: NOBODY }, ended: null };
const TICK = 50;
const FRAME = 16;
/** The server gives a seat to somebody else after three of these. */
const BEAT = 15_000;
const REACH = 3000;

let state: AtWebTable = NOWHERE;
/** `resting`: its screen is not there, and the call or the live goes on. */
type At = { id: string; session: Session; own: boolean; room?: Room; resting: boolean; rough: ReturnType<typeof roughLine>; meter: ReturnType<typeof roomMeter>; stop: () => void };
let at: At | null = null;
let game: ((events: readonly RoomEvent[]) => void) | null = null;
let asleep = false;
const listeners = new Set<() => void>();

function set(next: Partial<AtWebTable>): void {
  state = { ...state, ...next };
  listeners.forEach((l) => l());
}
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};
export const getWebTableState = (): AtWebTable => state;
export const useAtWebTable = (): AtWebTable => useSyncExternalStore(subscribe, getWebTableState, getWebTableState);

/** Whether there is a network, whatever the line believes. */
async function reachable(): Promise<boolean> {
  if (!connection.online) return false;
  const gaveUp = new AbortController();
  const timer = setTimeout(() => gaveUp.abort(), REACH);
  try {
    // Any answer will do, and nothing in it is read.
    await fetch(`${getBaseUrl()}/api/healthz`, { cache: 'no-store', mode: 'no-cors', signal: gaveUp.signal });
    return true;
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * `opened`: this phone opened the table just now, and makes its key. `room`: the
 * table is in a call or a live, and the moves go over what is open there.
 */
export function startWebTable(table: WebTable, { opened = false, room }: { opened?: boolean; room?: Room } = {}): void {
  if (at?.id === table.id && at.room === room && !state.ended) {
    at.resting = false;
    nap();
    update(table);
    return;
  }
  stop();
  const me = getCurrentUser()?.id ?? '';
  rememberPeople(table.people);
  // They cost next to nothing, and whoever makes the game may open the tools at any moment.
  const rough = roughLine();
  const meter = roomMeter();
  const metered = (hear: LineEars['heard']): LineEars['heard'] => (who, topic, bytes) => {
    meter.in(bytes.length);
    hear(who, topic, bytes);
  };
  let queue: RoomEvent[] = [];
  let frame: ReturnType<typeof setTimeout> | undefined;
  let beat: ReturnType<typeof setInterval> | undefined;
  const flush = () => {
    frame = undefined;
    const events = joinEvents(queue);
    queue = [];
    if (events.length) game?.(events);
  };
  const session = tableSession({
    table,
    me,
    opened,
    everybody: table.origin === 'live',
    line: rough.over((ears) => {
      const line = room ? sharedLine(room, { ...ears, heard: metered(ears.heard) }) : ownLine(table.id, { ...ears, heard: metered(ears.heard) });
      return { ...line, send: (topic, bytes, how) => (meter.out(bytes.length), line.send(topic, bytes, how)) };
    }),
    sealTo: async (who, text) => {
      const { username } = whoIs(who, state.table?.people ?? []);
      // It asks whether they still have the keys that our session is for. The chat is who says that they changed.
      return encryptForPeerOrFail(who, text, { peerUsername: username });
    },
    openFrom: async (who, box) => {
      // A message that nobody sealed is shown as it came. A key that nobody sealed is from nobody.
      if (!isEnvelope(box)) throw new Error('not_sealed');
      return (await decryptFromPeer(who, box)) ?? '';
    },
    card: () => myCard(table.web.id),
    picture: smallPicture,
    tell: (events) => {
      for (const e of events) if (e[0] === 'msg') meter.heard(e[1], e[2]);
      queue.push(...events);
      frame ??= setTimeout(flush, FRAME);
    },
    changed: () => {
      if (at?.session !== session) return;
      const look = session.look();
      if (look.stage === 'over') clearInterval(beat);
      set({ look, ended: look.stage === 'over' ? (look.why ?? 'closed') : null });
    },
    reachable,
  });
  session.sleep(asleep);
  const tick = setInterval(session.tick, TICK);
  // A call and a live say by themselves who is there (data/play-place.ts).
  beat = room ? undefined : setInterval(() => void beatOnce(table.id), BEAT);
  // In a call the room is there before the person says yes to the game, and a name can be changed in the middle of one.
  const cardNow = () => JSON.stringify(myCard(table.web.id));
  let card = cardNow();
  const again = () => {
    if (card === (card = cardNow())) return;
    session.shown();
  };
  // And their character may be made anew over the game itself.
  const unwatch = [onInstalled(again), onMyLook(again), onDraws(again)];
  // The game is of the call or the live, and not of its screen: it ends when they
  // do, or when the table is no longer there.
  if (room) {
    unwatch.push(
      onPlaces(() => {
        if (at?.id !== table.id) return;
        const now = pageHere(table.id);
        if (now) update(now);
        else dropWebTable();
      }),
    );
  }
  at = {
    id: table.id,
    session,
    own: !room,
    room,
    resting: false,
    rough,
    meter,
    stop: () => {
      unwatch.forEach((stop) => stop());
      clearInterval(tick);
      clearInterval(beat);
      clearTimeout(frame);
      flush();
    },
  };
  set({ table, look: session.look(), ended: null });
}

async function beatOnce(id: string): Promise<void> {
  try {
    const { version } = await heartbeatTable(id);
    if (at?.id === id && state.table && version > state.table.version) update(await getWebTable(id));
  } catch (e) {
    // The seat was not kept any longer, or the game was switched off.
    if (e instanceof ApiError && e.status === 404 && at?.id === id) at.session.end('lost');
  }
}

function update(table: WebTable): void {
  if (at?.id !== table.id || (state.table && table.version < state.table.version)) return;
  rememberPeople(table.people);
  at.session.update(table);
  set({ table });
}

/** What is seen of it sleeps, and wakes: the game that nobody looks at, and the one that has no screen. */
const nap = () => at?.session.sleep(asleep || at.resting);

/**
 * The screen of the call or the live went away, to a chat or anywhere else. The room
 * stays as it is on this phone: whoever comes back goes on from there.
 */
export function restWebTable(id: string): void {
  if (at?.id !== id) return;
  at.resting = true;
  nap();
}

/** In a call or a live, the table as it is known there. */
export const updateWebTable = update;

/** After the socket was down, whatever was missed. */
export function catchUpWebTable(): void {
  if (at?.own) void beatOnce(at.id);
}

/** Takes a place at a table. `requested`: its host was asked, and has to answer. */
export async function enterWebTable(id: string, { watch = false } = {}): Promise<'in' | 'requested'> {
  const { table } = await joinWebTable(id, watch);
  if (!table) return 'requested';
  startWebTable(table);
  return 'in';
}

function stop(why: RoomEnd = 'left'): void {
  const was = at;
  if (!was) return;
  was.session.end(why);
  was.stop();
  at = null;
}

/** Gets up. The game is told, and goes on without a room. */
export function leaveWebTable(): void {
  const was = at;
  // On another phone they are still at it, and only this one closes.
  const elsewhere = state.ended === 'elsewhere';
  stop();
  set(NOWHERE);
  // The card of the table would go on saying that this person is at it.
  if (was?.own && !elsewhere) void leaveTable(was.id).catch(() => {}).then(refreshChatTables);
}

/** The table on the screen of a call or a live is gone, or another one took its place. */
export function dropWebTable(): void {
  stop('closed');
  set(NOWHERE);
}

/** Handles the events of a table of this kind. True when it was one of them. */
export function handleWebTableEvent(type: string, payload: unknown): boolean {
  // In a call or a live it is told to whoever is there, and comes from data/play-place.ts.
  if (!at?.own) return false;
  const p = (payload ?? {}) as { table?: unknown; table_id?: unknown; reason?: unknown };
  if (type === 'play.table' && isWebTable(p.table as WebTable | undefined)) {
    update(p.table as WebTable);
    return true;
  }
  if (type === 'play.closed' && p.table_id === at.id) {
    at.session.end(p.reason === 'kicked' ? 'removed' : 'closed');
    return true;
  }
  return false;
}

alsoAt({ id: () => (at?.own ? at.id : undefined), event: handleWebTableEvent, catchUp: catchUpWebTable });

/** The ears of the game that is on, and what it can do in the room. */
export function gameInRoom(hear: (events: readonly RoomEvent[]) => void) {
  game = hear;
  return {
    join: () => at?.session.join(),
    part: () => at?.session.part(),
    do: (ops: unknown) => {
      if (!at) return;
      at.meter.did(personIn(state.table!.web.id, getCurrentUser()?.id ?? ''), ops);
      at.session.do(ops);
    },
    remind: () => at?.session.remind(),
    /** Nobody looks at it, or somebody does again. */
    sleep: (yes: boolean) => {
      if (game !== hear) return;
      asleep = yes;
      nap();
    },
    gone: () => {
      if (game !== hear) return;
      game = null;
      asleep = false;
      nap();
    },
  };
}

/** The room as this phone has it, for the tools of whoever makes the game. Null when it is in none. */
export const roomSight = (game: string) =>
  at && state.table?.web.id === game && !state.ended ? { ...at.session.sight(), ...at.meter.read(), how: at.rough.how } : null;
export type RoomSight = NonNullable<ReturnType<typeof roomSight>>;
/** Makes the network of this phone worse, or as it is. Only the room of the game feels it. */
export const roughen = (how: Rough): void => at?.rough.set(how);
export const clearWords = (): void => at?.meter.clear();

/** Sign-out. */
export function resetWebTable(): void {
  stop();
  set(NOWHERE);
}
