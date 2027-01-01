import {
  AndroidAudioTypePresets,
  AudioSession,
  LiveKitRoom,
  registerGlobals,
  useConnectionState,
  useLocalParticipant,
  useParticipants,
  useRoomContext,
} from '@livekit/react-native';
import { requestRecordingPermissionsAsync } from 'expo-audio';
import { useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';

import { Track } from 'livekit-client';

import { TrackLens } from '@/components/lens/track-lens';
import { cameraStep, dropCall, endCall, getActiveCall, patchCall, type ActiveCall } from '@/data/active-call';
import { createCallRoom } from '@/components/call/call-room';
import { useScreenRelease } from '@/components/call/use-screen-release';
import { callToken, type CallGrant } from '@/data/api/calls';
import { watchAlone } from '@/data/call-alone';
import { ApiError } from '@/data/api/client';
import { listChats } from '@/data/api/messages';
import { watchCallEncryption } from '@/data/call-encryption';
import { secureGroupCall } from '@/data/call-group-key';
import { getCurrentUser } from '@/data/auth-store';
import { callSeals, keyOfNobody } from '@/data/crypto/call-seal';
import { callKeyFor } from '@/data/crypto/call-key';
import { appAlert } from '@/data/dialog-store';
import { onCallDeclined, onCallLeft, onCallOver, RING_TIMEOUT_MS, setInCall } from '@/data/incoming-call';
import { availableMedia, type AvailableMedia } from '@/data/media-devices';
import { usePlaceKeeper } from '@/data/play-place';
import { playingElsewhere } from '@/data/play-store';
import { shouldPreviewWhileRinging } from '@/data/ringing-preview';
import { preferred } from '@/data/call-output';
import { t } from '@/i18n';
import { shapeOf } from '@/data/call-window';
import { setCallWindow, startCallKeepAlive, stopCallKeepAlive } from '@/modules/call-keepalive';

// WebRTC needs its globals installed before any of it is touched. Done at
// module load: a re-render must not register them again.
registerGlobals();

/** What a call prefers to be heard from, on Android. An iPhone is told by the screen of the call. */
const hearFrom = (speaker: boolean): Promise<void> =>
  AudioSession.configureAudio({ android: { preferredOutputList: preferred(speaker), audioTypeOptions: AndroidAudioTypePresets.communication } }).catch(() => {});

/**
 * Runs a call for as long as it lasts, whatever is on screen.
 *
 * The server signs a token saying this user may join the room named after this
 * chat, the SFU relays the media, and the streams are encrypted with a key
 * derived from the conversation's own E2EE session, which the server never
 * sees. See server/internal/modules/calls.
 */
export function CallRunner({ call }: { call: ActiveCall }) {
  const { chatId, mode, incoming } = call;
  const [grant, setGrant] = useState<CallGrant | null>(null);
  const [media, setMedia] = useState<AvailableMedia>({ camera: false, microphone: true });
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let cancelled = false;

    (async () => {
      try {
        // Asked here, before anything else: Android refuses a microphone
        // foreground service to an app without the permission, and a call that
        // cannot keep running in the background is the bug this exists to fix.
        await requestRecordingPermissionsAsync().catch(() => null);
        if (cancelled) return;
        setReady(true);

        // Fetched now, not cached: the token lives five minutes and holding
        // one is holding a key to the room.
        const g = await callToken(chatId, { ring: !incoming, mode });
        if (cancelled) return;

        // Join with the microphone that exists. The camera is never started
        // here: an emulator may advertise one that fails when WebRTC opens it,
        // which crashed the call screen. Video calls begin with the camera off
        // and the person turns it on, where a failure is caught and explained.
        const devices = await availableMedia();
        if (cancelled) return;
        setMedia(devices);

        // The media key is derived from the pairwise session, so both sides
        // arrive at the same bytes without anything being transmitted. With
        // several people one phone makes it and gives it to the others, once
        // they are in the room (data/call-group-key). Somebody who was called
        // into it does not have the chat, and is one of them.
        const chat = (await listChats({}, { whileLocked: true })).find((c) => c.id === chatId);
        if (cancelled) return;
        let e2eeKey: string | null = null;
        if (chat?.type !== 'group' && chat?.peer_user_id) {
          e2eeKey = await callKeyFor(chatId, chat.peer_user_id);
          if (cancelled) return;
        }
        // Don't connect the media room until the call type is known: with it
        // comes under what the first sound goes out.
        const isGroup = chat?.type === 'group';
        patchCall(chatId, {
          e2eeKey,
          securing: isGroup || !chat,
          isGroup,
          // A room is heard, not held to the ear, and goes by its own name.
          ...(isGroup ? { speaker: true, peerName: chat?.title ?? '' } : {}),
        });
        setGrant(g);
      } catch (e) {
        if (!cancelled) {
          patchCall(chatId, {
            failure: t(
              e instanceof ApiError && e.code === 'not_contacts'
                ? 'call.not_contacts' // pending contact request (#506)
                : 'call.failed_to_join',
            ),
          });
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [chatId, incoming, mode]);

  useEffect(() => {
    setInCall(chatId);
    return () => setInCall(null);
  }, [chatId]);

  // The audio session has to be running before the room connects, or the
  // first seconds arrive with nowhere to play.
  //
  // The keep-alive goes up with it and comes down with it, because the two
  // answer the same question from opposite ends: LiveKit's session routes the
  // audio, and this stops the OS from taking the process away mid-call. On
  // Android that is a foreground service; on iOS it is holding the
  // AVAudioSession active. See #160.
  useEffect(() => {
    if (!ready) return;
    // Said before it starts, which is when it is read. What is plugged in later is
    // then used by itself.
    let here = true;
    void hearFrom(mode === 'video')
      .then(() => (here ? AudioSession.startAudioSession() : undefined))
      .catch(() => {});
    startCallKeepAlive({
      video: mode === 'video',
      title: t('call.ongoing_title'),
      body: t('call.ongoing_body'),
    });
    return () => {
      here = false;
      stopCallKeepAlive();
      void AudioSession.stopAudioSession();
      // A live or a game that comes after is heard by the room.
      void hearFrom(true);
    };
  }, [ready, mode]);

  if (!grant || call.failure) return null;
  return <ConnectedCall call={call} grant={grant} media={media} />;
}

/** The room itself. Mounted once the key is known, because it is made with it. */
function ConnectedCall({ call, grant, media }: { call: ActiveCall; grant: CallGrant; media: AvailableMedia }) {
  const { chatId, e2eeKey, securing } = call;
  const [several] = useState(securing);
  const [made] = useState(() => createCallRoom(several ? keyOfNobody() : e2eeKey));
  const { room } = made;
  const [prepared, setPrepared] = useState(false);

  useEffect(() => {
    let mounted = true;
    made
      .prepare()
      .then(() => mounted && setPrepared(true))
      .catch(() => patchCall(chatId, { failure: t('call.failed_to_join') }));
    return () => {
      mounted = false;
      made.dispose();
    };
  }, [chatId, made]);

  // The key in the call's state is what the screen goes by, so it is also what
  // decides: without it the call is not encrypted, and the screen says so.
  const key = useRef(e2eeKey);
  useEffect(() => {
    key.current = e2eeKey;
    if (!e2eeKey && !securing && room.isE2EEEnabled) void room.setE2EEEnabled(false).catch(() => {});
  }, [e2eeKey, securing, room]);
  useEffect(() => {
    const me = getCurrentUser()?.id ?? grant.identity;
    if (several) {
      return secureGroupCall(room, {
        call: grant.room,
        me,
        ...callSeals(chatId),
        use: made.use,
        changed: (state, now) => patchCall(chatId, { securing: state === 'securing', e2eeKey: now }),
      });
    }
    const drop = () => patchCall(chatId, { e2eeKey: null });
    return watchCallEncryption(room, { key: () => key.current, drop });
  }, [chatId, room, several, made, grant.room, grant.identity]);

  return (
    <LiveKitRoom
      room={room}
      serverUrl={grant.url}
      token={grant.token}
      connect={prepared}
      audio={media.microphone}
      video={false}
      onError={() => patchCall(chatId, { failure: t('call.failed_to_join') })}
    >
      <CallWatcher call={call} cameraAvailable={media.camera} tellsLeft={!!grant.tells_left} />
      <TrackLens />
    </LiveKitRoom>
  );
}

/**
 * The rules of a call, which hold whether or not anyone is looking at it.
 * Split out because the LiveKit hooks only work under the provider.
 */
function CallWatcher({ call, cameraAvailable, tellsLeft }: { call: ActiveCall; cameraAvailable: boolean; tellsLeft: boolean }) {
  const { chatId, connectedAt, isGroup, onScreen, mode, incoming } = call;
  const room = useRoomContext();
  const participants = useParticipants();
  const { localParticipant, isCameraEnabled, isScreenShareEnabled } = useLocalParticipant();
  const others = participants.filter((p) => p.identity !== localParticipant.identity);
  const someoneElseHere = others.length > 0;
  const firstName = others[0]?.name || others[0]?.identity || '';

  // The call screen and the bar are outside this provider, and reach the room
  // through the store.
  useEffect(() => {
    patchCall(chatId, { room });
  }, [chatId, room]);

  useEffect(() => {
    if (firstName && !isGroup) patchCall(chatId, { peerName: firstName });
  }, [chatId, firstName, isGroup]);

  // A call is connected when someone else is in it, not when this phone
  // reaches the SFU. For the caller that is immediately, while the other phone
  // is still ringing, and the timer would run for a call nobody had answered.
  useEffect(() => {
    if (someoneElseHere && !connectedAt) patchCall(chatId, { connectedAt: Date.now() });
  }, [chatId, someoneElseHere, connectedAt]);

  // A game in the call belongs to it, not to its screen: minimising the call
  // must not cost anyone their seat.
  usePlaceKeeper('call', chatId, !!connectedAt, playingElsewhere);

  // Nobody came. The other phone stops ringing after RING_TIMEOUT_MS, so this
  // is the same moment seen from the other end: one number for one decision.
  useEffect(() => {
    if (connectedAt) return;
    const giveUp = setTimeout(() => {
      appAlert(t('call.no_answer_title'), t('call.no_answer_body'));
      endCall();
    }, RING_TIMEOUT_MS);
    return () => clearTimeout(giveUp);
  }, [connectedAt]);

  // They said no: calling on for the rest of the ring would be to nobody.
  useEffect(() => {
    if (connectedAt) return;
    return onCallDeclined((declined) => {
      if (declined !== chatId) return;
      appAlert(t('call.declined_title'), t('call.declined_body'));
      endCall();
    });
  }, [chatId, connectedAt]);

  // Everyone else left. The room does not close itself. Somebody whose
  // connection fell is waited for, and so is ours (see data/call-alone).
  useEffect(() => {
    const mine = () => getActiveCall()?.room === room;
    const watch = watchAlone(room, {
      tellsLeft,
      onWaiting: (waiting) => patchCall(chatId, { waiting }),
      onOver: (lost) => {
        // Hanging up here closes the room too, and that is no news.
        if (!mine()) return;
        endCall();
        if (lost) appAlert(t('call.lost_title'), t('call.lost_body'));
      },
      onMoved: () => {
        if (!mine()) return;
        setInCall(null);
        dropCall();
      },
    });
    const offLeft = onCallLeft((chat, who) => chat === chatId && watch.left(who));
    // The other one called again while this phone was still coming back to the
    // old call. Out of it at once, or the new one would not ring here.
    const offOver = onCallOver((chat) => {
      if (chat !== chatId || !mine() || !getActiveCall()?.connectedAt) return;
      setInCall(null);
      dropCall();
    });
    return () => {
      watch.stop();
      offLeft();
      offOver();
    };
  }, [chatId, room, tellsLeft]);

  const [appActive, setAppActive] = useState(AppState.currentState === 'active');
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => setAppActive(s === 'active'));
    return () => sub.remove();
  }, []);
  // Somebody is seen: leaving the app leaves them in a small window (Android). A
  // call with no picture has its notification.
  const seen = others.find((p) => p.isCameraEnabled);
  const { width: seenW, height: seenH } = seen?.getTrackPublication(Track.Source.Camera)?.dimensions ?? { width: 0, height: 0 };
  // Not while sharing: the window would be over the screen the others are seeing.
  const windowed = !!connectedAt && !!seen && !isScreenShareEnabled;
  useScreenRelease(localParticipant, isScreenShareEnabled);
  useEffect(() => {
    const { width, height } = shapeOf({ width: seenW, height: seenH });
    setCallWindow(windowed, { width, height });
    return () => setCallWindow(false);
  }, [windowed, seenW, seenH]);

  const away = !onScreen || !appActive;
  const pausedByUs = useRef(false);
  useEffect(() => {
    const step = cameraStep({ away, enabled: isCameraEnabled, pausedByUs: pausedByUs.current });
    if (!step) return;
    pausedByUs.current = step === 'pause';
    void localParticipant.setCameraEnabled(step === 'resume').catch(() => {});
  }, [away, isCameraEnabled, localParticipant]);

  // A video call shows the caller their own camera while it rings (#507). The
  // screen draws it full size until the other person joins, then as the small
  // picture. Leaving the room, on cancel, decline or hang-up, stops the track,
  // so the camera is released with the call. A refusal (permission) leaves the
  // call running as audio only, with the reason said once.
  const connectionState = useConnectionState();
  const triedPreview = useRef(false);
  useEffect(() => {
    if (
      !shouldPreviewWhileRinging({
        mode,
        incoming,
        isGroup,
        cameraAvailable,
        roomConnected: connectionState === 'connected',
        connected: !!connectedAt,
        away,
        alreadyTried: triedPreview.current,
      })
    ) {
      return;
    }
    triedPreview.current = true;
    localParticipant.setCameraEnabled(true).catch((err: unknown) => {
      appAlert(
        t('call.camera_failed_title'),
        err instanceof Error && /permission|denied/i.test(err.message)
          ? t('call.camera_permission')
          : t('call.camera_failed_body'),
      );
    });
  }, [mode, incoming, isGroup, cameraAvailable, connectionState, connectedAt, away, localParticipant]);

  return null;
}
