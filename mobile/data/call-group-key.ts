import { RoomEvent, type Room } from 'livekit-client';

import { encryptionStep, NO_KEY, PROOF_TOPIC, toBytes, toText } from '@/data/call-encryption';
import { bytesToB64url } from '@/data/crypto/encoding';
import { keyKeeper, readTalk, type KeyTalk } from '@/data/web-games/table-key';

/**
 * The key of a call with several people. A call between two has one made from
 * their conversation; here one phone makes it, and it goes to each of the others
 * sealed with the session of messages that the two of them have, as at the table
 * of a game (web-games/table-key). The server passes on what it cannot open.
 *
 * Nothing is sent that can be read while there is no key: a call begins under one
 * that only this phone has, which is noise for everybody until the real one comes.
 *
 * All of them have to have it. An app from before this, or somebody who cannot be
 * given it, would hear nothing: then nobody uses one, and every screen says so.
 */
export type GroupCallState = 'securing' | 'encrypted' | 'clear';

const KEY_TOPIC = 'zwo.group-key';
/** What each phone says of itself under PROOF_TOPIC. Older apps say only NO_KEY in a group. */
const HAS = 'kid:';
const WAITS = 'wait';
/** Somebody is without the key for this long: they are not going to have it. */
export const GIVES_UP = 15_000;
const TICK = 250;
const SAY_EVERY = 2_000;

export function secureGroupCall(
  room: Room,
  {
    call,
    me,
    sealTo,
    openFrom,
    use: goUnder,
    changed,
    now = Date.now,
  }: {
    /** The one that is on. A key of another call is not taken. */
    call: string;
    me: string;
    sealTo: (who: string, text: string) => Promise<string>;
    /** Throws for what nobody sealed. */
    openFrom: (who: string, box: string) => Promise<string>;
    /** The key to send and to hear with from now on. */
    use: (key: string) => void;
    changed: (state: GroupCallState, key: string | null) => void;
    now?: () => number;
  },
): () => void {
  let clear = false;
  let using: string | null = null;
  let sure = false;
  let saidAt = -Infinity;
  /** What the call was last told, so that it is told once. */
  let told = '';
  /** Which key each one said that they have. */
  const kids = new Map<string, string>();
  /** Since when somebody here has another one, or none. */
  const apart = new Map<string, number>();
  const tell = (state: GroupCallState, key: string | null) => {
    if (told === `${state} ${key}`) return;
    told = `${state} ${key}`;
    changed(state, key);
  };
  const here = () => [...room.remoteParticipants.keys()];
  const publish = (topic: string, text: string, to?: string) =>
    void room.localParticipant
      .publishData(toBytes(text), { reliable: true, topic, ...(to ? { destinationIdentities: [to] } : {}) })
      .catch((err) => console.warn('[call] key not sent:', err));

  // Places are by name, the same on every phone: the first of them gives the key.
  const order = () => [me, ...here()].sort();
  const keeper = keyKeeper({
    table: `call:${call}`,
    me,
    version: () => 0,
    seat: () => order().indexOf(me),
    others: () => {
      const all = order();
      return here().map((who) => ({ who, seat: all.indexOf(who) }));
    },
    sealTo,
    openFrom,
    say: (talk: KeyTalk, to) => publish(KEY_TOPIC, JSON.stringify(talk), to),
    got: () => {
      const key = keeper.key;
      if (clear || !key || key.kid === using) return;
      using = key.kid;
      goUnder(bytesToB64url(key.key));
      say();
      look();
    },
    now,
  });

  const say = () => {
    saidAt = now();
    publish(PROOF_TOPIC, clear ? NO_KEY : using ? HAS + using : WAITS);
  };
  const goClear = () => {
    if (clear) return;
    clear = true;
    say();
    tell('clear', null);
    hush();
  };
  /** Once with no key, what the others still send with one is noise. It comes again when they stop. */
  const hush = () => {
    for (const p of room.remoteParticipants.values())
      for (const track of p.trackPublications.values()) if (track.isEncrypted && track.isDesired) track.setSubscribed(false);
  };
  const check = () => {
    if (clear) return hush();
    const tracks = [...room.remoteParticipants.values()].flatMap((p) => [...p.trackPublications.values()]);
    if (encryptionStep(true, tracks.map((track) => track.isEncrypted)) !== 'keep') goClear();
  };
  const look = () => {
    if (clear) return;
    const t = now();
    const all = here();
    for (const who of [...apart.keys()]) if (!all.includes(who)) apart.delete(who);
    // Off the network nobody can be given anything, and it is no fault of theirs.
    if (room.state !== 'connected') {
      apart.clear();
      return;
    }
    for (const who of all) {
      if (using && kids.get(who) === using) apart.delete(who);
      else if (!apart.has(who)) apart.set(who, t);
      else if (t - apart.get(who)! > GIVES_UP) return goClear();
    }
    // Whoever comes later is waited for with the call as it is: nobody else can hear it meanwhile.
    if (using && (sure || !apart.size)) {
      sure = true;
      tell('encrypted', bytesToB64url(keeper.key!.key));
    }
  };

  const onConnected = () => {
    keeper.open();
    for (const who of here()) keeper.came(who);
    say();
    check();
    look();
  };
  const onArrival = (p: { identity: string }) => {
    kids.delete(p.identity);
    if (!clear) keeper.came(p.identity);
    say();
    check();
    look();
  };
  const onLeft = (p: { identity: string }) => {
    kids.delete(p.identity);
    keeper.went(p.identity);
    look();
  };
  const onData = (payload: Uint8Array, from?: { identity: string }, _kind?: unknown, topic?: string) => {
    if (!from || clear) return;
    if (topic === KEY_TOPIC) {
      if (payload.length > 16 * 1024) return;
      try {
        const talk = readTalk(JSON.parse(toText(payload)));
        if (talk) void keeper.hear(from.identity, talk);
      } catch {
        // Nonsense.
      }
      return;
    }
    if (topic !== PROOF_TOPIC) return;
    const said = toText(payload);
    let answers = false;
    if (said === WAITS) kids.delete(from.identity);
    else if (said.startsWith(HAS)) {
      const kid = said.slice(HAS.length, HAS.length + 20);
      // Whoever has just come may not have been listening when I said which one I
      // have, and I say it again only while I miss somebody: they are answered, once.
      answers = kids.get(from.identity) !== kid;
      kids.set(from.identity, kid);
      if (kid === using) keeper.spoke(from.identity, kid);
      else keeper.strange(from.identity, kid);
    } else return goClear();
    if (answers) say();
    look();
  };

  room
    .on(RoomEvent.Connected, onConnected)
    .on(RoomEvent.Reconnected, onConnected)
    .on(RoomEvent.ParticipantConnected, onArrival)
    // Now they hear what is said to them.
    .on(RoomEvent.ParticipantActive, say)
    .on(RoomEvent.ParticipantDisconnected, onLeft)
    .on(RoomEvent.TrackPublished, check)
    .on(RoomEvent.TrackSubscribed, check)
    .on(RoomEvent.DataReceived, onData);
  tell('securing', null);
  if (room.state === 'connected') onConnected();
  const timer = setInterval(() => {
    if (clear || room.state !== 'connected') return;
    keeper.tick();
    look();
    if (apart.size && now() - saidAt > SAY_EVERY) say();
  }, TICK);
  return () => {
    clearInterval(timer);
    room
      .off(RoomEvent.Connected, onConnected)
      .off(RoomEvent.Reconnected, onConnected)
      .off(RoomEvent.ParticipantConnected, onArrival)
      .off(RoomEvent.ParticipantActive, say)
      .off(RoomEvent.ParticipantDisconnected, onLeft)
      .off(RoomEvent.TrackPublished, check)
      .off(RoomEvent.TrackSubscribed, check)
      .off(RoomEvent.DataReceived, onData);
  };
}
