// First, and it has to stay first: on a phone this loads the pieces of a
// browser that `livekit-client` expects to find (data/play-media.ts).
import '@/data/play-audio';
import { DisconnectReason, Room, RoomEvent, type Participant } from 'livekit-client';
import { AppState } from 'react-native';

import { ApiError } from '@/data/api/client';
import { tableWire } from '@/data/api/play';
import { connection } from '@/data/connection';

/**
 * What carries the moves of a table from phone to phone: the data channel of a
 * room of LiveKit. A table of its own has a room of its own, which this opens,
 * and opens again for as long as the table is there. In a call or a live it is
 * the room that is open already.
 *
 * It carries bytes. What is in them, and who may open it, is said in sealed.ts
 * and table-key.ts.
 */
export type Topic = 'zwo.game' | 'zwo.key';
const TOPICS: readonly string[] = ['zwo.game', 'zwo.key'] satisfies Topic[];

export type LineEars = {
  /** It carries, for the first time or again. Who is there was said before. */
  open: () => void;
  /** It does not, for now. */
  fell: () => void;
  came: (who: string) => void;
  went: (who: string) => void;
  heard: (who: string, topic: Topic, bytes: Uint8Array) => void;
  /** It will not be back. `elsewhere`: this person opened the same table on another phone. */
  lost: (why: 'removed' | 'lost' | 'elsewhere') => void;
};

export type Line = {
  /** `fast`: it may be lost, and is not to wait. */
  send: (topic: Topic, bytes: Uint8Array, how?: { to?: readonly string[]; fast?: boolean }) => void;
  /** False when the server let this phone in as somebody who only watches, which a seat that came a moment later does not change. */
  maySend: () => boolean;
  /** Out and in again: the others take this phone for one that has just come. */
  again: () => void;
  close: () => void;
};

/** What waits to go out by the channel that loses nothing. Past this the network is slower than what is said, and what may be lost is. */
const WAITING_MOST = 64 * 1024;
/** Between two tries. The last one goes on. */
const TRIES = [300, 700, 1500, 3000, 5000];

/** Who is there and what they say, in any room. Answers with how to stop. */
function listen(room: Room, ears: Pick<LineEars, 'came' | 'went' | 'heard'>) {
  const here = new Set<string>();
  const active = (p: Participant) => {
    if (p.isLocal || here.has(p.identity)) return;
    here.add(p.identity);
    ears.came(p.identity);
  };
  // One who has just connected does not hear yet. When they do it is told before `isActive` says so.
  const came = (p: Participant) => {
    if (p.isActive) active(p);
  };
  const went = (p: Participant) => {
    if (here.delete(p.identity)) ears.went(p.identity);
  };
  const heard = (bytes: Uint8Array, from?: Participant, _kind?: unknown, topic?: string) => {
    if (!from || !topic || !TOPICS.includes(topic)) return;
    if (!here.has(from.identity)) {
      here.add(from.identity);
      ears.came(from.identity);
    }
    ears.heard(from.identity, topic as Topic, bytes);
  };
  room.on(RoomEvent.ParticipantConnected, came).on(RoomEvent.ParticipantActive, active).on(RoomEvent.ParticipantDisconnected, went).on(RoomEvent.DataReceived, heard);
  let waiting = 0;
  return {
    /** Everybody who is there now. */
    look: () => room.remoteParticipants.forEach(came),
    send: ((topic, bytes, { to, fast } = {}) => {
      if (fast && waiting > WAITING_MOST) return;
      if (!fast) waiting += bytes.length;
      // What is lost on the way is noticed by whoever lacks it (room.ts).
      void room.localParticipant
        .publishData(bytes as Uint8Array<ArrayBuffer>, { reliable: !fast, topic, ...(to ? { destinationIdentities: [...to] } : {}) })
        .catch(() => {})
        .finally(() => {
          if (!fast) waiting -= bytes.length;
        });
    }) satisfies Line['send'],
    stop: () => {
      room.off(RoomEvent.ParticipantConnected, came).off(RoomEvent.ParticipantActive, active).off(RoomEvent.ParticipantDisconnected, went).off(RoomEvent.DataReceived, heard);
      for (const who of here) ears.went(who);
      here.clear();
    },
  };
}

/** The room of a table of its own. */
export function ownLine(table: string, ears: LineEars): Line {
  let at: { room: Room; on: ReturnType<typeof listen> } | null = null;
  let run = 0;
  let tries = 0;
  let open = false;
  let closed = false;
  /** Somebody took this person out, as far as the wire knows. */
  let removed = false;
  let timer: ReturnType<typeof setTimeout> | undefined;

  const fell = () => {
    if (open) ears.fell();
    open = false;
  };
  const drop = () => {
    const was = at;
    at = null;
    was?.on.stop();
    void was?.room.disconnect();
  };
  const lost = (why: Parameters<LineEars['lost']>[0]) => {
    if (closed) return;
    close();
    ears.lost(why);
  };
  const later = () => {
    clearTimeout(timer);
    if (!closed) timer = setTimeout(() => void connect(), TRIES[Math.min(tries++, TRIES.length - 1)]);
  };
  const connect = async () => {
    const mine = ++run;
    drop();
    const room = new Room({
      // After this long it is given up here, and opened anew with another token.
      reconnectPolicy: { nextRetryDelayInMs: ({ retryCount, elapsedMs }) => (elapsedMs > 20_000 ? null : Math.min(1500, 300 * 1.6 ** retryCount)) },
    });
    const ours = () => !closed && mine === run;
    try {
      const wire = await tableWire(table);
      if (!ours() || !wire.url || !wire.token) return;
      const on = listen(room, ears);
      at = { room, on };
      room
        .on(RoomEvent.Reconnecting, () => ours() && fell())
        .on(RoomEvent.Reconnected, () => {
          if (!ours()) return;
          on.look();
          open = true;
          ears.open();
        })
        .on(RoomEvent.Disconnected, (why) => {
          if (!ours()) return;
          fell();
          removed = why === DisconnectReason.PARTICIPANT_REMOVED;
          if (why === DisconnectReason.DUPLICATE_IDENTITY) lost('elsewhere');
          else later();
        });
      await room.connect(wire.url, wire.token, { autoSubscribe: false });
      if (!ours()) return;
      tries = 0;
      removed = false;
      on.look();
      open = true;
      ears.open();
    } catch (e) {
      if (!ours()) return;
      fell();
      // This person is no longer at the table. When nobody took them out, the seat was not kept while they had no network.
      if (e instanceof ApiError && e.status >= 400 && e.status < 500 && e.status !== 408 && e.status !== 429) lost(removed ? 'removed' : 'lost');
      else later();
    }
  };
  // Back in front, or with a network again: there is no reason to wait.
  const now = () => {
    if (closed || open) return;
    tries = 0;
    void connect();
  };
  const app = AppState.addEventListener('change', (state) => state === 'active' && now());
  const network = connection.subscribe(() => connection.online && now());
  const close = () => {
    closed = true;
    clearTimeout(timer);
    app.remove();
    network();
    drop();
  };
  void connect();

  return {
    send: (...what) => at?.on.send(...what),
    maySend: () => at?.room.localParticipant.permissions?.canPublishData !== false,
    again: () => {
      if (closed) return;
      fell();
      tries = 0;
      void connect();
    },
    close,
  };
}

/** The room of a call or of a live, which others opened and will close. */
export function sharedLine(room: Room, ears: LineEars): Line {
  const on = listen(room, ears);
  const fell = () => ears.fell();
  const back = () => {
    on.look();
    ears.open();
  };
  room.on(RoomEvent.Reconnecting, fell).on(RoomEvent.Reconnected, back).on(RoomEvent.Connected, back);
  // What is told has to find who is told ready for it.
  const first = setTimeout(() => room.state === 'connected' && back(), 0);
  return {
    send: on.send,
    maySend: () => true,
    // Whoever watches is in the call for more than the game. They are given what they lack when they next fall.
    again: () => {},
    close: () => {
      clearTimeout(first);
      room.off(RoomEvent.Reconnecting, fell).off(RoomEvent.Reconnected, back).off(RoomEvent.Connected, back);
      on.stop();
    },
  };
}
