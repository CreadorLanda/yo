import type { Room } from 'livekit-client';
import nacl from 'tweetnacl';

import { utf8Decode, utf8Encode } from '@/data/crypto/encoding';
import '@/data/crypto/prng';

import { clampAim } from './aim';
import { parseBall, type Ball } from './match';

/**
 * A turn while it is being played. Its message goes to the chat only when the
 * frame is over, and until then the others looked at a lane where nothing
 * happened. Here goes what is on the lane now: where the ball is held, and the
 * balls that were thrown. It is only for the eyes. What counts is the message.
 *
 * It goes through the room where they talk while they play, or the one of the
 * call that they are in. Sealed with a key made from the name of the match, which
 * is said only in the encrypted messages of the chat, so the server reads nothing.
 */
export interface Live {
  /** The number of the turn. */
  turn: number;
  /** The balls of this frame so far. */
  balls: Ball[];
  /** Where the next one is held, across the lane. */
  aim: number;
}

const TOPIC = 'zwo.bowling';
/** Said again this often, for whoever arrives in the middle of it. */
const AGAIN_MS = 1500;
const MOST = 2048;

const keyOf = (gameId: string) => nacl.hash(utf8Encode(`zwo.bowling.live\n${gameId}`)).slice(0, nacl.secretbox.keyLength);

export function sealLive(gameId: string, live: Live): Uint8Array<ArrayBuffer> {
  const nonce = nacl.randomBytes(nacl.secretbox.nonceLength);
  const box = nacl.secretbox(utf8Encode(JSON.stringify(live)), nonce, keyOf(gameId));
  const all = new Uint8Array(nonce.length + box.length);
  all.set(nonce);
  all.set(box, nonce.length);
  return all;
}

/** Null for what is not of this match, or is no turn. */
export function openLive(gameId: string, bytes: Uint8Array): Live | null {
  const n = nacl.secretbox.nonceLength;
  if (bytes.length <= n || bytes.length > MOST) return null;
  const text = nacl.secretbox.open(bytes.slice(n), bytes.slice(0, n), keyOf(gameId));
  if (!text) return null;
  try {
    const v = JSON.parse(utf8Decode(text)) as { turn?: unknown; balls?: unknown; aim?: unknown };
    if (!Number.isInteger(v.turn) || (v.turn as number) < 0 || typeof v.aim !== 'number' || !Number.isFinite(v.aim)) return null;
    if (!Array.isArray(v.balls) || v.balls.length > 3) return null;
    const balls = v.balls.map(parseBall);
    return balls.every((b): b is Ball => b !== null) ? { turn: v.turn as number, balls, aim: clampAim(v.aim) } : null;
  } catch {
    return null;
  }
}

/** The part of a room that is needed here. */
export type LiveRoom = Pick<Room, 'localParticipant'> & {
  on(event: 'dataReceived', heard: (bytes: Uint8Array, from?: { identity: string }, kind?: unknown, topic?: string) => void): unknown;
  off(event: 'dataReceived', heard: (bytes: Uint8Array, from?: { identity: string }, kind?: unknown, topic?: string) => void): unknown;
};

/** Hears what the others do. `from` is who the room says that it is. */
export function hearLive(room: LiveRoom, gameId: string, heard: (from: string, live: Live) => void): () => void {
  const on = (bytes: Uint8Array, from?: { identity: string }, _kind?: unknown, topic?: string) => {
    if (topic !== TOPIC || !from) return;
    const live = openLive(gameId, bytes);
    if (live) heard(from.identity, live);
  };
  room.on('dataReceived', on);
  return () => void room.off('dataReceived', on);
}

/** Tells the others what I do. A ball has to get there. Where it is held may be lost: another one comes. */
export function tellLive(room: LiveRoom, gameId: string) {
  let last: Live | null = null;
  const send = (live: Live, sure: boolean) =>
    void room.localParticipant.publishData(sealLive(gameId, live), { reliable: sure, topic: TOPIC }).catch(() => {});
  const timer = setInterval(() => last && send(last, true), AGAIN_MS);
  return {
    now(live: Live) {
      const thrown = !last || last.turn !== live.turn || last.balls.length !== live.balls.length;
      last = live;
      send(live, thrown);
    },
    /** It is not my turn any more. */
    quiet() {
      last = null;
    },
    stop: () => clearInterval(timer),
  };
}
