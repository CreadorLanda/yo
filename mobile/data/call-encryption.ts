import { RoomEvent, type Room } from 'livekit-client';
import nacl from 'tweetnacl';

import { bytesToB64url } from '@/data/crypto/encoding';

/**
 * Keeping a call's encryption honest on both ends.
 *
 * Two phones encrypt a call only when both have the key of the conversation.
 * One may not: its session with the other person is missing, or it runs a
 * version of the app from before calls were encrypted on phones. Going on
 * anyway means one side hears noise while its screen says the call is
 * encrypted. So the side that has the key stops using it, and both screens say
 * that the call is not encrypted.
 */

/** What one side does about the tracks the other side is sending. */
export function encryptionStep(
  haveKey: boolean,
  othersEncrypted: boolean[],
): 'keep' | 'stop-encrypting' | 'mute-unreadable' {
  if (haveKey) return othersEncrypted.every(Boolean) ? 'keep' : 'stop-encrypting';
  // Without the key an encrypted track is noise. It comes back as a new,
  // readable track once the sender sees that this side sends in the clear.
  return othersEncrypted.some(Boolean) ? 'mute-unreadable' : 'keep';
}

export const PROOF_TOPIC = 'zwo.call-key';
export const NO_KEY = 'none';

// ASCII by hand: what is sent is base64, and Hermes has no TextDecoder.
export const toBytes = (text: string) => Uint8Array.from(text, (c) => c.charCodeAt(0));
export const toText = (bytes: Uint8Array) => String.fromCharCode(...bytes);

/**
 * Shows that this side holds `key` without giving anything of it away: it goes
 * through the call server. Not the fingerprint the screen shows, which is cut
 * from the key itself.
 */
const callKeyProof = (key: string) =>
  bytesToB64url(nacl.hash(toBytes(`call-key-proof:${key}`)).slice(0, 16));

/**
 * Follow a room until the returned function is called. `drop` may run more than
 * once.
 *
 * The two sides may also hold different keys, after one of them reinstalled:
 * then every frame fails to open and the call is silent. Android says nothing
 * when that happens, so each side sends proof of its key instead, and the one
 * that receives another one stops encrypting. The other follows, on seeing an
 * unencrypted track.
 */
export function watchCallEncryption(
  room: Room,
  side: { key: () => string | null; drop: () => void },
): () => void {
  const check = () => {
    const tracks = [...room.remoteParticipants.values()].flatMap((p) => [
      ...p.trackPublications.values(),
    ]);
    const step = encryptionStep(
      !!side.key(),
      tracks.map((track) => track.isEncrypted),
    );
    if (step === 'stop-encrypting') side.drop();
    if (step === 'mute-unreadable') {
      tracks
        .filter((track) => track.isEncrypted && track.isDesired)
        .forEach((track) => track.setSubscribed(false));
    }
  };

  const sendProof = () => {
    const key = side.key();
    const proof = toBytes(key ? callKeyProof(key) : NO_KEY);
    room.localParticipant
      .publishData(proof, { reliable: true, topic: PROOF_TOPIC })
      .catch((err) => console.warn('[call] key proof not sent:', err));
  };
  // Someone who has just come in may not be listening yet, so whoever hears a
  // proof for the first time answers with their own.
  const answered = new Set<string>();
  const onData = (payload: Uint8Array, from?: { identity: string }, _kind?: unknown, topic?: string) => {
    if (topic !== PROOF_TOPIC) return;
    const key = side.key();
    if (key && toText(payload) !== callKeyProof(key)) side.drop();
    if (from && !answered.has(from.identity)) {
      answered.add(from.identity);
      sendProof();
    }
  };
  const onArrival = () => {
    check();
    sendProof();
  };

  room
    .on(RoomEvent.Connected, onArrival)
    .on(RoomEvent.ParticipantConnected, onArrival)
    .on(RoomEvent.TrackPublished, check)
    .on(RoomEvent.TrackSubscribed, check)
    .on(RoomEvent.DataReceived, onData);
  check();
  return () => {
    room
      .off(RoomEvent.Connected, onArrival)
      .off(RoomEvent.ParticipantConnected, onArrival)
      .off(RoomEvent.TrackPublished, check)
      .off(RoomEvent.TrackSubscribed, check)
      .off(RoomEvent.DataReceived, onData);
  };
}
