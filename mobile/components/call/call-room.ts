import { RNE2EEManager, RNKeyProvider } from '@livekit/react-native';
import { Room, type RoomOptions } from 'livekit-client';

const OPTIONS: RoomOptions = { adaptiveStream: true, dynacast: true };

export type CallRoom = {
  room: Room;
  /** Resolves when the key is in place. The room must not connect before. */
  prepare: () => Promise<void>;
  /** Another key from now on, for what is sent and what is heard. */
  use: (key: string) => void;
  dispose: () => void;
};

/**
 * The LiveKit room of a call, encrypting with `key` when there is one.
 *
 * The room is made here and not by `LiveKitRoom`: the encryption is an option of
 * the room, and a prop given to the component for it is ignored without a word.
 */
export function createCallRoom(key: string | null): CallRoom {
  if (!key) return { room: new Room(OPTIONS), prepare: async () => {}, use: () => {}, dispose: () => {} };

  // As the web client's key provider: one key for everyone, never ratcheted by
  // a side that cannot read, which would change it under the other's feet.
  const keys = new RNKeyProvider({ ratchetWindowSize: 0, failureTolerance: -1 });
  const room = new Room({ ...OPTIONS, e2ee: { e2eeManager: new RNE2EEManager(keys) } });
  return {
    room,
    prepare: async () => {
      await keys.setSharedKey(key);
      // Before connecting: the microphone is published as soon as it does.
      await room.setE2EEEnabled(true);
    },
    use: (next) => void keys.setSharedKey(next).catch((err) => console.warn('[call] key not set:', err)),
    dispose: () => keys.dispose(),
  };
}
