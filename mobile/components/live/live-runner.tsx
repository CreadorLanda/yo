import {
  AudioSession,
  LiveKitRoom,
  registerGlobals,
  useDataChannel,
  useLocalParticipant,
  useParticipants,
  useRoomContext,
} from '@livekit/react-native';
import { ConnectionState, DisconnectReason, RemoteParticipant, Room, Track } from 'livekit-client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useCameraPermission, useMicrophonePermission } from 'react-native-vision-camera';

import { TrackLens } from '@/components/lens/track-lens';
import { MiniLive } from '@/components/live/mini-live';
import { closeLive, patchLive, type ActiveLive } from '@/data/active-live';
import {
  endLive,
  heartbeatLive,
  joinLive,
  leaveLive,
  liveDetails,
  liveStats,
  startOrJoinLive,
  type LiveGrant,
} from '@/data/api/lives';
import { getCurrentUser } from '@/data/auth-store';
import { useCapturesHeld } from '@/data/capture-hold';
import { isOfflineError } from '@/data/connection';
import { appAlert } from '@/data/dialog-store';
import { isInCall, onInCallChange, useInCall } from '@/data/incoming-call';
import { endsWhenAbandoned, restoredAfter, silencedBy, type LiveSource } from '@/data/live-call';
import { beatOnce, whatIsOver } from '@/data/live-over';
import { countHeart, getRoom, openRoom, patchRoom, useLiveRoom } from '@/data/live-room';
import { refreshRunningLives } from '@/data/live-store';
import { usePlaceKeeper } from '@/data/play-place';
import { playingElsewhere } from '@/data/play-store';
import { showToast } from '@/data/toast-store';
import { t } from '@/i18n';
import { startCallKeepAlive, stopCallKeepAlive } from '@/modules/call-keepalive';

// WebRTC needs its globals installed before any of it is touched. Done at
// module load: a re-render must not register them again.
registerGlobals();

/** How long between tries when the connection drops. The last one repeats. */
const RETRY_MS = [1000, 2000, 4000, 8000, 15000];

/**
 * Runs a live for as long as it lasts, whatever is on screen: gets in, connects,
 * and keeps the rules that hold whether or not anyone is looking at it. The live
 * screen and the small window are two views of what this does.
 */
export function LiveRunner({ live }: { live: ActiveLive }) {
  const { key, request, grant } = live;
  const camera = useCameraPermission();
  const microphone = useMicrophonePermission();
  const permissions = useRef({ camera, microphone });
  useEffect(() => {
    permissions.current = { camera, microphone };
  });

  /** A voice room (#576) never asks for the camera. */
  const ask = useCallback(async (voice: boolean) => {
    const { camera: cam, microphone: mic } = permissions.current;
    const seen = voice ? false : cam.hasPermission || (await cam.requestPermission().catch(() => false));
    const heard = mic.hasPermission || (await mic.requestPermission().catch(() => false));
    return { camera: seen, microphone: heard };
  }, []);

  // ── getting in ──
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const starting = request.id === 'new';
        let allowed = { camera: false, microphone: false };
        // Ask before creating a new broadcast. A denied permission must not
        // leave an orphaned server-side live while the prompt is on screen.
        if (starting) allowed = await ask(request.start?.mode === 'voice');
        if (cancelled) return;

        const g = starting ? await startOrJoinLive(request.start ?? {}) : await joinLive(request.id);
        // A host returning to an existing room needs the same media state;
        // viewers never receive either permission prompt.
        if (g.host && !starting) allowed = await ask(g.live.mode === 'voice');
        const details = await liveDetails(g.live.id).catch(() => null);
        if (cancelled) {
          const started = starting && !g.resumed;
          void (endsWhenAbandoned({ host: g.host, started }) ? endLive(g.live.id) : leaveLive(g.live.id)).catch(() => {});
          return;
        }
        openRoom(
          details ?? {
            live: g.live,
            members: [],
            role: g.role ?? (g.host ? 'host' : 'viewer'),
            moderator: !!g.moderator,
            comments: [],
          },
        );
        patchLive(key, {
          allowed,
          grant: details ? { ...g, role: details.role, moderator: details.moderator } : g,
        });
        // The host is left out of live.started. Refreshing keeps the Stories
        // rail truthful the moment they go live.
        void refreshRunningLives();
      } catch (err) {
        if (!cancelled) patchLive(key, { failure: failureText(err) });
      }
    })();
    return () => {
      cancelled = true;
    };
    // One opening, one key: nothing else about it changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  // ── the audio session ──
  // It has to be running before the room connects, or the first seconds arrive
  // with nowhere to play. A call uses the same one, and stops it when it ends; so
  // does a recording. The live would go silent, so it is started again after.
  const inCall = useInCall();
  const held = useCapturesHeld();
  const borrowed = !!inCall || held.microphone;
  const wasBorrowed = useRef(false);
  useEffect(() => {
    void AudioSession.startAudioSession();
    return () => {
      if (!isInCall()) void AudioSession.stopAudioSession();
    };
  }, []);
  useEffect(() => {
    if (borrowed) {
      wasBorrowed.current = true;
      return;
    }
    if (!wasBorrowed.current) return;
    wasBorrowed.current = false;
    const again = setTimeout(() => void AudioSession.startAudioSession(), 1000);
    return () => clearTimeout(again);
  }, [borrowed]);

  if (!grant || live.failure || live.stats) return null;
  return <Connected live={live} grant={grant} ask={ask} />;
}

function failureText(err: unknown): string {
  // No answer at all: say so instead of a generic failure (#349).
  if (isOfflineError(err)) return t('connection.offline_live');
  const msg = err instanceof Error ? err.message : '';
  if (/banned/.test(msg)) return t('live.you_were_banned');
  if (/already_live/.test(msg)) return t('live.already_live');
  // A notification outlives the live it is about.
  if (/no_live/.test(msg)) return t('live.ended_already');
  return t('live.failed');
}

/** What the server says of a live that this person cannot go on in, on the screen. False when it says nothing of the kind. */
function sayOver(over: 'ended' | 'banned' | null): boolean {
  if (over) patchRoom(over === 'ended' ? { ended: true } : { banned: true });
  return !!over;
}

/** The room itself, and staying in it. */
function Connected({
  live,
  grant,
  ask,
}: {
  live: ActiveLive;
  grant: LiveGrant;
  ask: (voice: boolean) => Promise<{ camera: boolean; microphone: boolean }>;
}) {
  const { key } = live;
  const liveId = grant.live.id;
  const [room] = useState(() => new Room({ adaptiveStream: true, dynacast: true }));
  const [token, setToken] = useState(grant.token);

  // What the person has on. LiveKitRoom sets both again every time it connects:
  // left at what the live opened with, a dropped connection would open the
  // microphone of someone who had turned it off. Hosts start heard and not seen:
  // an emulator advertises a camera that fails to open, and opening it here took
  // the whole screen down.
  const [wanted, setWanted] = useState({ microphone: grant.host && live.allowed.microphone && !isInCall(), camera: false });

  useEffect(() => {
    patchLive(key, { room });
  }, [key, room]);

  // ── staying in ──
  // The token lasts minutes, so a try is a new one: the server also says there
  // whether the live is over or the person was put out.
  const tries = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const gone = useRef(false);
  const retry = useCallback(() => {
    // Also called for a microphone that would not open, with the room up.
    if (gone.current || timer.current || room.state === ConnectionState.Connected || getRoom().ended) return;
    patchLive(key, { lost: true });
    timer.current = setTimeout(() => {
      timer.current = null;
      if (gone.current) return;
      if (room.state !== ConnectionState.Disconnected) {
        patchLive(key, { lost: false });
        return;
      }
      tries.current += 1;
      joinLive(liveId)
        .then((g) => !gone.current && setToken(g.token))
        .catch((err: unknown) => {
          if (gone.current) return;
          if (!sayOver(whatIsOver(err))) retry();
        });
    }, RETRY_MS[Math.min(tries.current, RETRY_MS.length - 1)]);
  }, [key, liveId, room]);
  useEffect(
    () => () => {
      gone.current = true;
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );
  const onConnected = useCallback(() => {
    tries.current = 0;
    patchLive(key, { lost: false });
  }, [key]);
  useEffect(() => {
    const onDisconnected = (reason?: DisconnectReason) => {
      if (reason === DisconnectReason.CLIENT_INITIATED) return;
      if (reason === DisconnectReason.DUPLICATE_IDENTITY) {
        // The same person, in the same live, on another device. Coming back
        // would throw that one out, and it would do the same.
        showToast(t('live.open_elsewhere'), 'info');
        closeLive();
        return;
      }
      retry();
    };
    room.on('disconnected', onDisconnected);
    return () => void room.off('disconnected', onDisconnected);
  }, [room, retry]);

  return (
    <LiveKitRoom
      room={room}
      serverUrl={grant.url}
      token={token}
      connect
      audio={wanted.microphone}
      video={wanted.camera}
      onConnected={onConnected}
      // Kept the same between renders: LiveKitRoom connects again when it changes.
      onError={retry}
    >
      <LiveWatcher live={live} grant={grant} ask={ask} onWanted={setWanted} />
      <TrackLens />
      {live.onScreen ? null : <MiniLive live={live} grant={grant} />}
    </LiveKitRoom>
  );
}

/**
 * The rules of a live. Split out because the LiveKit hooks only work under the
 * provider.
 */
function LiveWatcher({
  live,
  grant,
  ask,
  onWanted,
}: {
  live: ActiveLive;
  grant: LiveGrant;
  ask: (voice: boolean) => Promise<{ camera: boolean; microphone: boolean }>;
  onWanted: (w: { microphone: boolean; camera: boolean }) => void;
}) {
  const { key, mutedBy, onScreen } = live;
  const liveId = grant.live.id;
  const isHost = grant.host;
  const room = useRoomContext();
  const state = useLiveRoom();
  const { localParticipant, isMicrophoneEnabled, isCameraEnabled, isScreenShareEnabled } = useLocalParticipant();
  const onStage = state.myStage === 'on';
  const publisher = isHost || onStage;
  const voice = grant.live.mode === 'voice';

  useEffect(() => {
    if (room.state === ConnectionState.Connected) onWanted({ microphone: isMicrophoneEnabled, camera: isCameraEnabled });
  }, [room, isMicrophoneEnabled, isCameraEnabled, onWanted]);

  // ── what else has the microphone ──
  const inCall = !!useInCall();
  const held = useCapturesHeld();
  const paused = useRef(new Set<LiveSource>());
  const { microphone: recording, camera: filming } = held;
  useEffect(() => {
    const other = { call: inCall, recording, camera: filming };
    // A call takes everything for good: nothing paused before it comes back.
    if (inCall) paused.current.clear();
    for (const source of silencedBy(other, {
      microphone: isMicrophoneEnabled,
      camera: isCameraEnabled,
      screen: isScreenShareEnabled,
    })) {
      if (!inCall) paused.current.add(source);
      if (source === 'microphone') {
        patchLive(key, { mutedBy: inCall ? 'call' : 'recording' });
        void localParticipant.setMicrophoneEnabled(false).catch(() => {});
      }
      if (source === 'camera') void localParticipant.setCameraEnabled(false).catch(() => {});
      if (source === 'screen') void localParticipant.setScreenShareEnabled(false).catch(() => {});
    }
  }, [key, inCall, recording, filming, isMicrophoneEnabled, isCameraEnabled, isScreenShareEnabled, localParticipant]);
  useEffect(() => {
    const back = restoredAfter({ call: inCall, recording, camera: filming }, paused.current);
    // A beat later, when the recorder has let go of the microphone.
    const later = back.length
      ? setTimeout(() => {
          for (const source of back) {
            paused.current.delete(source);
            if (source === 'microphone') void localParticipant.setMicrophoneEnabled(true).catch(() => {});
            if (source === 'camera') void localParticipant.setCameraEnabled(true).catch(() => {});
          }
        }, 1200)
      : null;
    return () => {
      if (later) clearTimeout(later);
    };
  }, [inCall, recording, filming, localParticipant]);
  // Turned on again, by the person or by the above: there is nothing to say.
  useEffect(() => {
    if (mutedBy && !inCall && !recording && isMicrophoneEnabled) patchLive(key, { mutedBy: null });
  }, [key, mutedBy, inCall, recording, isMicrophoneEnabled]);

  // The live's sound would play over the call, and into a voice message.
  const participants = useParticipants();
  const hush = inCall || recording;
  const hushed = useRef(false);
  useEffect(() => {
    if (!hush && !hushed.current) return;
    hushed.current = hush;
    participants.forEach((p) => {
      if (p instanceof RemoteParticipant) p.setVolume(hush ? 0 : 1);
    });
  }, [hush, participants]);

  // ── the stage: becoming a guest, or stopping being one ──
  useEffect(() => {
    if (isHost) return;
    if (onStage) {
      void ask(true).then(({ microphone }) => {
        if (microphone && !isInCall()) void localParticipant.setMicrophoneEnabled(true).catch(() => {});
      });
    } else {
      void localParticipant.setMicrophoneEnabled(false).catch(() => {});
      void localParticipant.setCameraEnabled(false).catch(() => {});
    }
  }, [onStage, isHost, localParticipant, ask]);

  // ── being counted ──
  useEffect(() => {
    if (isHost) return;
    let here = true;
    const beat = () => {
      void beatOnce({ beat: () => heartbeatLive(liveId), join: () => joinLive(liveId) }, () => here).then((over) => here && sayOver(over));
    };
    beat();
    const timer = setInterval(beat, 15_000);
    return () => {
      here = false;
      clearInterval(timer);
    };
  }, [isHost, liveId]);
  useDataChannel('hearts', countHeart);

  // A game on the live belongs to it, not to its screen: shrinking the live must
  // not cost anyone their seat.
  usePlaceKeeper('live', liveId, true, playingElsewhere);

  // Stopping a screen track ends the capture but leaves the native projection
  // service (and its "ongoing" notification) up until the track is released,
  // which LiveKit never does. Release it once sharing stops or the live closes;
  // on unmount, a beat later so the room has unpublished it first.
  const screenTrack = useRef<{ release?: () => void } | null>(null);
  useEffect(() => {
    if (isScreenShareEnabled) {
      const mst = localParticipant.getTrackPublication(Track.Source.ScreenShare)?.track?.mediaStreamTrack;
      screenTrack.current = (mst as { release?: () => void } | undefined) ?? null;
    } else {
      screenTrack.current?.release?.();
      screenTrack.current = null;
    }
  }, [isScreenShareEnabled, localParticipant]);
  useEffect(
    () => () => {
      const mst = screenTrack.current;
      if (mst) setTimeout(() => mst.release?.(), 1000);
    },
    [],
  );

  // Whoever speaks in a voice room keeps doing so with the screen off: the same
  // foreground service a call uses. Listeners have no microphone to keep, and
  // that service type needs one; they play while the app is open.
  //
  // A call takes that service over and stops it when it ends, so it is started
  // again then, and left alone if the live closes first.
  const [callsEnded, setCallsEnded] = useState(0);
  useEffect(() => onInCallChange(() => void (isInCall() || setCallsEnded((n) => n + 1))), []);
  const { title, host_name: hostName } = grant.live;
  const { ended, banned } = state;
  useEffect(() => {
    if (!voice || !publisher || ended) return;
    startCallKeepAlive({ video: false, title: t('live.voice_ongoing_title'), body: title || hostName });
    return () => {
      if (!isInCall()) stopCallKeepAlive();
    };
  }, [voice, publisher, ended, title, hostName, callsEnded]);

  // ── the end ──
  useEffect(() => {
    if (!banned) return;
    closeLive();
    appAlert(t('live.you_were_banned'), '');
  }, [banned]);
  // A co-host ending it, or the sweeper. The screen has its own words for it, and
  // the numbers for whoever ran it. The small window has no room for either, so it
  // goes and says so.
  const told = useRef(false);
  const runs = isHost || grant.moderator || !!state.members.find((m) => m.user_id === getCurrentUser()?.id)?.moderator;
  useEffect(() => {
    if (!ended) return;
    if (onScreen) {
      told.current = true;
      if (runs) void liveStats(liveId).then((stats) => patchLive(key, { stats })).catch(() => {});
      return;
    }
    closeLive();
    if (!told.current) showToast(t('live.ended_already'), 'info');
  }, [ended, onScreen, runs, liveId, key]);

  return null;
}
