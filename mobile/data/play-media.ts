// First, and it has to stay first: on a phone this loads the pieces of a
// browser that `livekit-client` expects to find, and without them the app
// closes as it starts.
import { playRemoteAudio, startTableAudio, stopRemoteAudio, stopTableAudio } from '@/data/play-audio';
import { Room, RoomEvent, Track, type Participant, type VideoTrack as LkVideoTrack } from 'livekit-client';
import { useEffect, useState, useSyncExternalStore } from 'react';

import { chatVoice, tableMedia } from '@/data/api/play';

/**
 * The voice and video of the table on screen.
 *
 * One room, held here rather than by a component: the faces are drawn in a
 * grid before a game and in a row during it, and moving a tile must not drop
 * the connection. The same `livekit-client` room runs on a phone and in a
 * browser; only how a track is drawn and played differs (`play-audio`,
 * `components/play/face-video`).
 *
 * Not end-to-end encrypted. People at a table may share no chat to derive a
 * key from. The table says so on its people sheet.
 */

export type FaceMedia = {
  video?: LkVideoTrack;
  /** What the native view needs to draw it. */
  participant?: Participant;
  micOn: boolean;
  speaking: boolean;
};

export type MediaState = {
  status: 'off' | 'connecting' | 'on' | 'failed';
  micOn: boolean;
  camOn: boolean;
  faces: Record<string, FaceMedia>;
};

const OFF: MediaState = { status: 'off', micOn: false, camOn: false, faces: {} };

let state: MediaState = OFF;
let room: Room | null = null;
let tableId: string | null = null;
let run = 0;
const listeners = new Set<() => void>();

function set(next: MediaState): void {
  state = next;
  listeners.forEach((l) => l());
}

export function usePlayMedia(): MediaState {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => state,
    () => state,
  );
}

function faceOf(p: Participant): FaceMedia {
  const cam = p.getTrackPublication(Track.Source.Camera);
  const live = !!cam?.track && !cam.isMuted;
  return {
    participant: p,
    video: live ? (cam.track as LkVideoTrack) : undefined,
    micOn: p.isMicrophoneEnabled,
    speaking: p.isSpeaking,
  };
}

/** Everyone in a room, by user id. */
function facesIn(r: Room): Record<string, FaceMedia> {
  const faces: Record<string, FaceMedia> = {};
  for (const p of [r.localParticipant, ...r.remoteParticipants.values()]) faces[p.identity] = faceOf(p);
  return faces;
}

/** What changes a face. */
const FACE_EVENTS = [
  RoomEvent.ParticipantConnected,
  RoomEvent.ParticipantDisconnected,
  RoomEvent.TrackMuted,
  RoomEvent.TrackUnmuted,
  RoomEvent.LocalTrackPublished,
  RoomEvent.LocalTrackUnpublished,
  RoomEvent.ActiveSpeakersChanged,
  RoomEvent.Reconnected,
] as const;

/**
 * The faces of a room that is not the table's: a game inside a call or a live
 * shows the people already on it, over the connection they already have.
 */
export function useRoomFaces(r: Room | null | undefined): Record<string, FaceMedia> {
  const [faces, setFaces] = useState<Record<string, FaceMedia>>({});
  useEffect(() => {
    if (!r) return;
    const look = () => setFaces(facesIn(r));
    const events = [...FACE_EVENTS, RoomEvent.TrackSubscribed, RoomEvent.TrackUnsubscribed] as const;
    look();
    for (const ev of events) r.on(ev, look);
    return () => {
      for (const ev of events) r.off(ev, look);
    };
  }, [r]);
  return faces;
}

function read(): void {
  if (!room) return;
  set({ ...state, faces: facesIn(room), micOn: room.localParticipant.isMicrophoneEnabled, camOn: room.localParticipant.isCameraEnabled });
}

const CHAT = 'chat:';
/** The room of a game that is played in the messages of a chat: voice alone, and no table. */
export const chatRoom = (chat: string) => `${CHAT}${chat}`;

/** Connect to a table's room, or to that of a chat (`chatRoom`). Does nothing when already there. */
export async function joinMedia(id: string): Promise<void> {
  if (tableId === id && state.status !== 'failed') return;
  await leaveMedia();
  const mine = ++run;
  tableId = id;
  set({ ...OFF, status: 'connecting' });
  const r = new Room({ adaptiveStream: true, dynacast: true });
  try {
    const grant = await (id.startsWith(CHAT) ? chatVoice(id.slice(CHAT.length)) : tableMedia(id));
    if (mine !== run) return;
    await startTableAudio();
    for (const ev of FACE_EVENTS) r.on(ev, read);
    r.on(RoomEvent.TrackSubscribed, (track) => {
      if (track.kind === Track.Kind.Audio) playRemoteAudio(track);
      read();
    });
    r.on(RoomEvent.TrackUnsubscribed, (track) => {
      if (track.kind === Track.Kind.Audio) stopRemoteAudio(track);
      read();
    });
    r.on(RoomEvent.Disconnected, () => {
      if (mine === run) set({ ...OFF, status: 'failed' });
    });
    room = r;
    await r.connect(grant.url, grant.token);
    if (mine !== run) {
      void r.disconnect();
      return;
    }
    set({ ...state, status: 'on' });
    read();
  } catch {
    if (mine === run) set({ ...OFF, status: 'failed' });
  }
}

export async function leaveMedia(): Promise<void> {
  run += 1;
  const r = room;
  const was = tableId;
  room = null;
  tableId = null;
  if (state !== OFF) set(OFF);
  if (r) {
    r.remoteParticipants.forEach((p) =>
      p.trackPublications.forEach((pub) => {
        if (pub.track?.kind === Track.Kind.Audio) stopRemoteAudio(pub.track);
      }),
    );
    await r.disconnect();
  }
  if (was) await stopTableAudio();
}

/** The room that is open, for what goes over it besides voices. */
export const mediaRoom = (): Room | null => (state.status === 'on' ? room : null);

/** Throws when the device refuses, so the button can say why. */
export async function setTableMic(on: boolean): Promise<void> {
  await room?.localParticipant.setMicrophoneEnabled(on);
  read();
}

export async function setTableCamera(on: boolean): Promise<void> {
  await room?.localParticipant.setCameraEnabled(on);
  read();
}

/** The table took the permission back: stop sending at once, on this side too. */
export async function silenceTable(): Promise<void> {
  if (state.micOn) await setTableMic(false).catch(() => {});
  if (state.camOn) await setTableCamera(false).catch(() => {});
}
