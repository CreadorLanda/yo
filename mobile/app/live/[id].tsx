import Ionicons from '@expo/vector-icons/Ionicons';
import {
  AudioSession,
  isTrackReference,
  LiveKitRoom,
  VideoTrack,
  registerGlobals,
  useDataChannel,
  useLocalParticipant,
  useParticipants,
  useRoomContext,
  useSpeakingParticipants,
  useTracks,
  type TrackReferenceOrPlaceholder,
} from '@livekit/react-native';
import { router, Stack, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { RemoteParticipant, Track } from 'livekit-client';
import { useCameraPermission, useMicrophonePermission } from 'react-native-vision-camera';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  AppState,
  BackHandler,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import {
  CommentStream,
  HeartLayer,
  Initial,
  LIVE_RED,
  type FloatingHeart,
} from '@/components/live/live-overlay';
import { formatDuration, LiveToolsSheet, Stat } from '@/components/live/live-tools-sheet';
import { ScreenStage } from '@/components/live/screen-stage';
import { playError } from '@/components/play/consent';
import { PickGameSheet } from '@/components/play/pick-game';
import { PlaceTable } from '@/components/play/place-table';
import { PlaceGround } from '@/components/play/table-theme';
import { VoiceRoom } from '@/components/live/voice-room';
import { startCallKeepAlive, stopCallKeepAlive } from '@/modules/call-keepalive';
import { CachedImage } from '@/components/ui/cached-image';
import { isOfflineError, useOnline } from '@/data/connection';
import { Text, TextInput } from '@/components/ui/text';
import { Radii, Spacing, Typography } from '@/constants/theme';
import {
  banFromLive,
  deleteLiveComment,
  endLive,
  heartbeatLive,
  joinLive,
  leaveLive,
  leaveStage,
  liveDetails,
  liveStats,
  postLiveComment,
  removeFromStage,
  requestStage,
  respondLive,
  sendLiveHearts,
  startOrJoinLive,
  type LiveAudience,
  type LiveMember,
  type LiveMode,
  type SeatPolicy,
  type LiveComment,
  type LiveGrant,
  type LiveStats,
} from '@/data/api/lives';
import { ApiError } from '@/data/api/client';
import { getCurrentUser } from '@/data/auth-store';
import { appAlert } from '@/data/dialog-store';
import { isInCall, onInCallChange, useInCall } from '@/data/incoming-call';
import { endsWhenAbandoned, silencedByCall } from '@/data/live-call';
import { addOwnComment, closeRoom, openRoom, patchRoom, useLiveRoom } from '@/data/live-room';
import { refreshRunningLives, useLiveViewers } from '@/data/live-store';
import { useRoomFaces } from '@/data/play-media';
import { refreshPlace, startPlace, usePlace, usePlaceKeeper } from '@/data/play-place';
import { playingElsewhere } from '@/data/play-store';
import { showToast } from '@/data/toast-store';
import { t } from '@/i18n';

registerGlobals();

/**
 * A live broadcast, laid out the way people already know from TikTok: the
 * video takes the whole screen, who is live and how many are watching sit on
 * top, comments rise from the bottom left, and a heart floats up on the right.
 *
 * Everything else stays out of the way. A viewer sees a comment box, a heart
 * and a hand to ask to speak. A host adds the microphone and camera. The
 * moderation tools (people, stage, stats, settings) are behind a single
 * button that only moderators have.
 *
 * What someone may do is not this screen's to enforce: the token says whether
 * they may publish, and every tool is checked again by the server. This file
 * decides which buttons to draw.
 *
 * Reached two ways:
 *   /live/new?chat=<id> | ?channel=<id> | (neither, from Stories)
 *             &audience=…&viewers=a,b&title=…   start one (see /live/setup)
 *             &mode=…&seat_policy=…&seats=…
 *   /live/<liveId>                              watch or rejoin one
 */
export default function LiveScreen() {
  const { id, chat, channel, title, audience, viewers, mode, seat_policy: seatPolicy, seats, cover_id: coverId, cover } = useLocalSearchParams<{
    id: string;
    chat?: string;
    channel?: string;
    title?: string;
    /** A cover just uploaded by the host (going live). */
    cover_id?: string;
    /** The cover of a live being joined, from its preview. */
    cover?: string;
    audience?: string;
    viewers?: string;
    mode?: string;
    seat_policy?: string;
    seats?: string;
  }>();

  const [grant, setGrant] = useState<LiveGrant | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const [hostMedia, setHostMedia] = useState({ camera: true, microphone: true });
  const [connectionNotice, setConnectionNotice] = useState<string | null>(null);
  const online = useOnline();
  const [backgrounded, setBackgrounded] = useState(
    AppState.currentState === 'background' || AppState.currentState === 'inactive',
  );
  const { hasPermission: hasCamera, requestPermission: requestCamera } = useCameraPermission();
  const { hasPermission: hasMicrophone, requestPermission: requestMicrophone } =
    useMicrophonePermission();
  const mediaPermission = useRef({ camera: !!hasCamera, microphone: !!hasMicrophone });

  useEffect(() => {
    mediaPermission.current = { camera: !!hasCamera, microphone: !!hasMicrophone };
  }, [hasCamera, hasMicrophone]);

  // A voice room (#576) never asks for the camera.
  const requestHostMedia = useCallback(async (voice: boolean) => {
    const camera = voice
      ? false
      : mediaPermission.current.camera || (await requestCamera().catch(() => false));
    const microphone =
      mediaPermission.current.microphone || (await requestMicrophone().catch(() => false));
    mediaPermission.current = { camera, microphone };
    return { camera, microphone };
  }, [requestCamera, requestMicrophone]);

  /** A guest called on stage needs the microphone, and only then. */
  const askMicrophone = useCallback(async () => {
    const ok = mediaPermission.current.microphone || (await requestMicrophone().catch(() => false));
    mediaPermission.current = { ...mediaPermission.current, microphone: ok };
    return ok;
  }, [requestMicrophone]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        let media = { camera: true, microphone: true };
        // Ask before creating a new broadcast. A denied permission must not
        // leave an orphaned server-side live while the prompt is on screen.
        if (id === 'new') media = await requestHostMedia(mode === 'voice');
        if (cancelled) return;

        const g =
          id === 'new'
            ? await startOrJoinLive({
                chatId: chat,
                channelId: channel,
                title,
                audience: audience as LiveAudience | undefined,
                viewerIds: viewers ? viewers.split(',').filter(Boolean) : undefined,
                mode: mode as LiveMode | undefined,
                seatPolicy: seatPolicy as SeatPolicy | undefined,
                seats: seats ? Number(seats) || undefined : undefined,
                coverMediaId: coverId || undefined,
              })
            : await joinLive(id!);

        // A host returning to an existing room needs the same media state;
        // viewers never receive either permission prompt.
        if (g.host && id !== 'new') media = await requestHostMedia(g.live.mode === 'voice');

        const details = await liveDetails(g.live.id).catch(() => null);
        if (cancelled) {
          const started = id === 'new' && !g.resumed;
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
        setHostMedia(media);
        setGrant(details ? { ...g, role: details.role, moderator: details.moderator } : g);
        // The host is left out of live.started. Refreshing keeps the Stories
        // rail truthful the moment they go live.
        void refreshRunningLives();
      } catch (err) {
        if (cancelled) return;
        const msg = err instanceof Error ? err.message : '';
        if (isOfflineError(err)) {
          // No answer at all: say so instead of a generic failure (#349).
          setFailure(t('connection.offline_live'));
          return;
        }
        setFailure(
          /banned/.test(msg)
            ? t('live.you_were_banned')
            : /already_live/.test(msg)
              ? t('live.already_live')
              : t('live.failed'),
        );
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [id, chat, channel, title, audience, viewers, mode, seatPolicy, seats, coverId, requestHostMedia]);

  useEffect(() => () => closeRoom(), []);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => setBackgrounded(state !== 'active'));
    return () => sub.remove();
  }, []);

  // The audio session has to be running before the room connects, or the
  // first seconds arrive with nowhere to play.
  useEffect(() => {
    void AudioSession.startAudioSession();
    return () => {
      // A call that is still on uses the same session, and stops it itself.
      if (!isInCall()) void AudioSession.stopAudioSession();
    };
  }, []);

  // A call stops the audio session when it ends, and the live would go silent.
  const inCall = useInCall();
  const hadCall = useRef(false);
  useEffect(() => {
    if (inCall) {
      hadCall.current = true;
      return;
    }
    if (!hadCall.current) return;
    hadCall.current = false;
    const again = setTimeout(() => void AudioSession.startAudioSession(), 1000);
    return () => clearTimeout(again);
  }, [inCall]);

  if (failure) {
    return (
      <SafeAreaView style={styles.screen}>
        <StatusBar style="light" />
        <View style={styles.center}>
          <Ionicons name="radio-outline" size={44} color="rgba(255,255,255,0.4)" />
          <Text style={styles.status}>{failure}</Text>
          <Pressable onPress={() => router.back()} hitSlop={10}>
            <Text style={styles.link}>{t('common.close')}</Text>
          </Pressable>
        </View>
      </SafeAreaView>
    );
  }

  if (!grant) {
    // The cover of the live being joined (from its preview) or just chosen by
    // the host, so the wait is a picture and not a blank (#349).
    const waitingCover = cover || (coverId ? `/api/media/${coverId}/file` : undefined);
    return (
      <SafeAreaView style={styles.screen}>
        <StatusBar style="light" />
        {waitingCover ? (
          <>
            <CachedImage url={waitingCover} style={StyleSheet.absoluteFillObject} />
            <View style={[StyleSheet.absoluteFillObject, styles.coverScrim]} />
          </>
        ) : null}
        <View style={styles.center}>
          <ActivityIndicator color="#FFF" size="large" />
          <Text style={styles.status}>
            {id === 'new' ? t('live.starting') : t('live.connecting')}
          </Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <LiveKitRoom
      serverUrl={grant.url}
      token={grant.token}
      connect
      // Hosts start with the microphone and the camera off: an emulator
      // advertises a camera that fails to open, and opening it here took the
      // whole screen down. The camera button turns it on and explains a
      // failure. The audience never asks for either.
      audio={grant.host && hostMedia.microphone && !inCall}
      video={false}
      options={{ adaptiveStream: true, dynacast: true }}
      onConnected={() => setConnectionNotice(null)}
      onDisconnected={() => setConnectionNotice(t('live.reconnecting'))}
      onError={() => setConnectionNotice(t('live.reconnecting'))}
    >
      <Stage
        grant={grant}
        hostMedia={hostMedia}
        askMicrophone={askMicrophone}
        notice={
          !online
            ? t('connection.offline')
            : backgrounded
            ? t('live.backgrounded')
            : connectionNotice ??
              (grant.host && !hostMedia.microphone ? t('live.microphone_denied') : null)
        }
      />
    </LiveKitRoom>
  );
}

/**
 * Everything inside the room. Split out because the LiveKit hooks only work
 * under the provider.
 */
function Stage({
  grant,
  hostMedia,
  askMicrophone,
  notice,
}: {
  grant: LiveGrant;
  hostMedia: { camera: boolean; microphone: boolean };
  askMicrophone: () => Promise<boolean>;
  notice: string | null;
}) {
  const room = useLiveRoom();
  const me = getCurrentUser()?.id;
  const live = grant.live;
  const liveId = live.id;
  const { localParticipant, isMicrophoneEnabled, isCameraEnabled, isScreenShareEnabled } = useLocalParticipant();

  // The count is the server's, counted from rows.
  const viewers = useLiveViewers(liveId, live.viewers);

  const isHost = grant.host;
  const meMember = room.members.find((m) => m.user_id === me);
  const moderator = !!grant.moderator || !!meMember?.moderator;
  const onStage = room.myStage === 'on';
  const publisher = isHost || onStage;

  // ── a call during the live ──
  const inCall = useInCall();
  const [mutedByCall, setMutedByCall] = useState(false);
  useEffect(() => {
    const off = silencedByCall(inCall, {
      microphone: isMicrophoneEnabled,
      camera: isCameraEnabled,
      screen: isScreenShareEnabled,
    });
    if (off.includes('microphone')) {
      setMutedByCall(true);
      void localParticipant.setMicrophoneEnabled(false).catch(() => {});
    }
    if (off.includes('camera')) void localParticipant.setCameraEnabled(false).catch(() => {});
    if (off.includes('screen')) void localParticipant.setScreenShareEnabled(false).catch(() => {});
    if (!inCall && isMicrophoneEnabled) setMutedByCall(false);
  }, [inCall, isMicrophoneEnabled, isCameraEnabled, isScreenShareEnabled, localParticipant]);
  /** Nothing of this live is turned on while a call is. */
  const blockedByCall = () => {
    if (inCall) appAlert(t('live.in_call_title'), t('live.in_call_body'));
    return inCall;
  };
  // ── a game on the live ──
  // The hosts choose it, whoever is on stage plays, everyone else watches:
  // the players' pictures and the board take the stage, and the live goes on
  // around them.
  usePlaceKeeper('live', liveId, true, playingElsewhere);
  const place = usePlace('live', liveId);
  const faces = useRoomFaces(useRoomContext());
  const [picking, setPicking] = useState(false);
  const game = !!place?.table;
  useEffect(() => {
    void refreshPlace('live', liveId, publisher);
  }, [liveId, publisher]);

  // ── who is on screen ──
  // Everyone allowed to publish gets a tile, camera or not: a guest who is
  // only talking still needs a face on the stage.
  const tracks = useTracks([{ source: Track.Source.Camera, withPlaceholder: true }], {
    onlySubscribed: false,
  });
  const tiles = tracks.filter((tr) => tr.participant.permissions?.canPublish);

  // ── seats (#575) ──
  // In the guests mode the hosts fill the screen and everyone else on stage
  // sits in a numbered seat down the side, so the layout does not shuffle.
  const guestsMode = live.mode === 'guests';
  const hostIds = new Set([live.host_id, ...room.members.filter((m) => m.cohost).map((m) => m.user_id)]);
  const mainTiles = guestsMode ? tiles.filter((tr) => hostIds.has(tr.participant.identity)) : tiles;
  const seated = room.members.filter((m) => m.stage === 'on' && m.seat);

  // ── screen (#577) ──
  // The host's shared screen fills the stage; guests keep the seat column.
  const screenMode = live.mode === 'screen';
  const screenTracks = useTracks([{ source: Track.Source.ScreenShare, withPlaceholder: false }], {
    onlySubscribed: false,
  });
  const hostScreen = screenTracks.find((tr) => hostIds.has(tr.participant.identity));
  const hostCamera = tracks.find((tr) => tr.participant.identity === live.host_id);
  const toggleScreen = () => {
    if (!isScreenShareEnabled && blockedByCall()) return;
    void localParticipant
      .setScreenShareEnabled(!isScreenShareEnabled)
      .catch(() => appAlert(t('live.screen_failed_title'), t('live.screen_failed_body')));
  };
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
  const canTakeSeat = !isHost && !meMember?.cohost && !room.myStage && room.seatPolicy !== 'invite';

  // ── voice room (#576) ──
  const voiceMode = live.mode === 'voice';
  const participants = useParticipants();
  const speaking = useSpeakingParticipants();
  // The live's sound would play over the call.
  const hushed = useRef(false);
  useEffect(() => {
    if (!inCall && !hushed.current) return;
    hushed.current = inCall;
    participants.forEach((p) => {
      if (p instanceof RemoteParticipant) p.setVolume(inCall ? 0 : 1);
    });
  }, [inCall, participants]);
  const speakingIds = new Set(speaking.map((p) => p.identity));
  const micOn = new Set(participants.filter((p) => p.isMicrophoneEnabled).map((p) => p.identity));
  const voiceHosts = [
    { user_id: live.host_id, name: live.host_name },
    ...room.members.filter((m) => m.cohost).map((m) => ({ user_id: m.user_id, name: m.name })),
  ];


  // ── hearts ──
  const [hearts, setHearts] = useState<FloatingHeart[]>([]);
  const heartSeq = useRef(0);
  const pendingHearts = useRef(0);
  const pendingSeatHearts = useRef<Record<string, number>>({});
  const floatHeart = useCallback(() => {
    const h = { id: ++heartSeq.current, drift: (Math.random() - 0.5) * 50 };
    setHearts((prev) => [...prev.slice(-24), h]);
  }, []);
  const { send } = useDataChannel('hearts', floatHeart);
  const heart = () => {
    if (isHost) return; // the host cannot like their own live (#508)
    floatHeart();
    pendingHearts.current += 1;
    void send(new Uint8Array([1]), { reliable: false }).catch(() => {});
  };
  // The count goes to the server in batches; the animation already travelled.
  useEffect(() => {
    const flush = setInterval(() => {
      for (const [to, count] of Object.entries(pendingSeatHearts.current)) {
        delete pendingSeatHearts.current[to];
        void sendLiveHearts(liveId, Math.min(50, count), to).catch(() => {});
      }
      const n = Math.min(50, pendingHearts.current);
      if (!n) return;
      pendingHearts.current -= n;
      void sendLiveHearts(liveId, n).catch(() => {});
    }, 3000);
    return () => clearInterval(flush);
  }, [liveId]);

  useEffect(() => {
    if (isHost) return;
    const beat = () => {
      void heartbeatLive(liveId).catch((err) => {
        if (err instanceof ApiError && err.status === 404) patchRoom({ ended: true });
      });
    };
    beat();
    const timer = setInterval(beat, 15_000);
    return () => clearInterval(timer);
  }, [isHost, liveId]);
  const toggleCamera = () => {
    if (!isCameraEnabled && blockedByCall()) return;
    if (!isCameraEnabled && isHost && !hostMedia.camera) {
      appAlert(t('call.camera_failed_title'), t('live.camera_denied'));
      return;
    }
    void localParticipant
      .setCameraEnabled(!isCameraEnabled)
      .catch(() => appAlert(t('call.camera_failed_title'), t('call.camera_failed_body')));
  };
  const lastTap = useRef(0);
  const tapStage = () => {
    const now = Date.now();
    if (now - lastTap.current < 280) heart();
    lastTap.current = now;
  };

  // ── stage: becoming a guest, or stopping being one ──
  useEffect(() => {
    if (isHost) return;
    if (onStage) {
      void askMicrophone().then((ok) => {
        if (ok && !isInCall()) void localParticipant.setMicrophoneEnabled(true).catch(() => {});
      });
    } else {
      void localParticipant.setMicrophoneEnabled(false).catch(() => {});
      void localParticipant.setCameraEnabled(false).catch(() => {});
    }
  }, [onStage, isHost, localParticipant, askMicrophone]);

  const toggleHand = () => {
    if (room.myStage === 'requested' || onStage) {
      patchRoom({ myStage: undefined });
      void leaveStage(liveId).catch(() => {});
    } else {
      // With free seats the server puts you straight on and says so.
      patchRoom({ myStage: 'requested' });
      void requestStage(liveId).catch((err) => {
        patchRoom({ myStage: undefined });
        if (err instanceof ApiError && err.code === 'seats_full') appAlert(t('live.seats_full'), '');
      });
    }
  };

  const heartTo = (guest: LiveMember) => {
    floatHeart();
    pendingSeatHearts.current[guest.user_id] = (pendingSeatHearts.current[guest.user_id] ?? 0) + 1;
    void send(new Uint8Array([1]), { reliable: false }).catch(() => {});
  };

  const seatMenu = (guest: LiveMember) => {
    const mine = guest.user_id === me;
    appAlert(guest.name || t('call.someone'), '', [
      ...(mine ? [{ text: t('live.leave_stage'), onPress: toggleHand }] : []),
      ...(!mine && !isHost ? [{ text: t('live.send_heart'), onPress: () => heartTo(guest) }] : []),
      ...(moderator && !mine
        ? [
            {
              text: t('live.remove_from_stage'),
              style: 'destructive' as const,
              onPress: () => void removeFromStage(liveId, guest.user_id).catch(() => {}),
            },
          ]
        : []),
      { text: t('common.cancel'), style: 'cancel' as const },
    ]);
  };

  const emptySeat = () => {
    if (canTakeSeat) toggleHand();
    else if (moderator) setTools(true);
  };

  const answerStage = (accept: boolean) => {
    patchRoom({ myStage: accept ? 'on' : undefined, stageInviteBy: undefined });
    void respondLive(liveId, accept).catch(() => patchRoom({ myStage: undefined }));
  };

  // ── leaving, ending ──
  const [summary, setSummary] = useState<LiveStats | null>(null);
  const ending = useRef(false);
  const left = useRef(false);
  const reportLeaving = useCallback(() => {
    if (left.current) return;
    left.current = true;
    void leaveLive(liveId).catch(() => {});
  }, [liveId]);
  useEffect(() => reportLeaving, [reportLeaving]);

  const leave = () => {
    reportLeaving();
    router.back();
  };

  const finish = () => {
    appAlert(t('live.end_title'), t('live.end_body'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('live.end_confirm'),
        style: 'destructive',
        // Leave only once the server confirms: a request that failed would
        // otherwise drop the host out of a broadcast that is still on air.
        onPress: async () => {
          if (ending.current) return;
          ending.current = true;
          try {
            await endLive(liveId);
            await refreshRunningLives();
          } catch {
            ending.current = false;
            appAlert(t('live.end_title'), t('live.end_failed'));
            return;
          }
          const stats = await liveStats(liveId).catch(() => null);
          if (stats) setSummary(stats);
          else router.back();
        },
      },
    ]);
  };

  useEffect(() => {
    if (!room.banned) return;
    appAlert(t('live.you_were_banned'), '');
    router.back();
  }, [room.banned]);

  // Back asks, like the close button. It used to leave without ending: an empty
  // room that stayed on air. Only while this screen is in front, because a call
  // answered over the live has a Back of its own.
  const askToEnd = useRef(finish);
  useEffect(() => {
    askToEnd.current = finish;
  });
  const mustAsk = isHost && !summary && !room.ended;
  useFocusEffect(
    useCallback(() => {
      if (!mustAsk) return;
      const sub = BackHandler.addEventListener('hardwareBackPress', () => {
        askToEnd.current();
        return true;
      });
      return () => sub.remove();
    }, [mustAsk]),
  );

  // A co-host ending it, or the sweeper: hosts see the numbers, viewers a note.
  useEffect(() => {
    if (!room.ended || summary) return;
    if (isHost || moderator) {
      void liveStats(liveId).then(setSummary).catch(() => {});
    }
  }, [room.ended, summary, isHost, moderator, liveId]);

  // ── comments ──
  const [draft, setDraft] = useState('');
  const canComment = room.commentsEnabled || moderator;
  const submit = () => {
    const body = draft.trim();
    if (!body) return;
    setDraft('');
    postLiveComment(liveId, body)
      .then(addOwnComment)
      .catch((err) => {
        setDraft(body);
        appAlert(
          err instanceof Error && /comments_off/.test(err.message)
            ? t('live.comments_off')
            : t('live.action_failed'),
          '',
        );
      });
  };

  const commentMenu = (c: LiveComment) => {
    const mine = c.user_id === me;
    if (!mine && !moderator) return;
    appAlert(c.name || t('call.someone'), c.body, [
      {
        text: t('live.delete_comment'),
        style: 'destructive',
        onPress: () => void deleteLiveComment(liveId, c.id).catch(() => {}),
      },
      ...(moderator && !mine
        ? [
            {
              text: t('live.ban'),
              style: 'destructive' as const,
              onPress: () => void banFromLive(liveId, c.user_id).catch(() => {}),
            },
          ]
        : []),
      { text: t('common.cancel'), style: 'cancel' as const },
    ]);
  };

  // ── top bar ──
  const cohosts = room.members.filter((m) => m.cohost);
  const hosts = [live.host_name, ...cohosts.map((m) => m.name)].filter(Boolean).join(' & ');
  const [elapsed, setElapsed] = useState(0);
  useEffect(() => {
    if (!isHost) return;
    const started = new Date(live.started_at).getTime();
    const tick = () => setElapsed(Math.max(0, Math.floor((Date.now() - started) / 1000)));
    tick();
    const every = setInterval(tick, 1000);
    return () => clearInterval(every);
  }, [isHost, live.started_at]);

  const [tools, setTools] = useState(false);
  const requests = room.members.filter((m) => m.stage === 'requested').length;

  const over = !!summary || room.ended;
  // Whoever speaks in a voice room keeps doing so with the screen off: the
  // same foreground service a call uses. Listeners have no microphone to
  // keep, and that service type needs one; they play while the app is open.
  //
  // A call takes that service over and stops it when it ends, so it is started
  // again then, and left alone if the live closes first.
  const [callsEnded, setCallsEnded] = useState(0);
  useEffect(() => onInCallChange(() => void (isInCall() || setCallsEnded((n) => n + 1))), []);
  useEffect(() => {
    if (!voiceMode || !publisher || over) return;
    startCallKeepAlive({ video: false, title: t('live.voice_ongoing_title'), body: live.title || live.host_name });
    return () => {
      if (!isInCall()) stopCallKeepAlive();
    };
  }, [voiceMode, publisher, over, live.title, live.host_name, callsEnded]);

  const shownNotice =
    notice ?? (publisher && mutedByCall && !isMicrophoneEnabled ? t(inCall ? 'live.in_call' : 'live.muted_by_call') : null);

  if (summary) return <Summary stats={summary} title={live.title || hosts} />;

  if (room.ended && !isHost && !moderator) {
    return (
      <SafeAreaView style={styles.screen}>
        <View style={styles.center}>
          <Ionicons name="radio-outline" size={44} color="rgba(255,255,255,0.4)" />
          <Text style={styles.status}>{t('live.ended_already')}</Text>
          <Pressable onPress={leave} hitSlop={10}>
            <Text style={styles.link}>{t('common.close')}</Text>
          </Pressable>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <View style={styles.screen}>
      <StatusBar style="light" />
      {/* The swipe from the edge is the iPhone's Back. */}
      <Stack.Screen options={{ gestureEnabled: !mustAsk }} />

      {/* The video, edge to edge. Double tap sends a heart. */}
      <Pressable style={StyleSheet.absoluteFill} onPress={tapStage}>
        {game ? (
          <PlaceGround />
        ) : voiceMode ? (
          <View style={styles.voiceBackdrop} />
        ) : screenMode ? (
          <ScreenStage
            screen={hostScreen}
            camera={hostCamera}
            hostName={live.host_name}
            isHost={isHost}
            sharing={isScreenShareEnabled}
            onShare={toggleScreen}
          />
        ) : (
          <Tiles tiles={mainTiles} hostName={live.host_name} isHost={isHost} cover={live.cover_url} />
        )}
      </Pressable>

      {/* Scrims so white text reads over any picture. */}
      {voiceMode || game ? null : (
        <>
          <View style={[styles.scrim, styles.scrimTop]} pointerEvents="none" />
          <View style={[styles.scrim, styles.scrimBottom]} pointerEvents="none" />
        </>
      )}

      <SafeAreaView style={styles.chrome} edges={['top', 'bottom']} pointerEvents="box-none">
        <View style={styles.topBar}>
          <View style={styles.hostPill}>
            <Initial name={live.host_name} size={34} />
            <View style={{ flexShrink: 1 }}>
              <Text style={styles.hostName} numberOfLines={1}>
                {hosts}
              </Text>
              <Text style={styles.hostSub} numberOfLines={1}>
                {live.title || (live.joint ? t('live.joint') : t('live.badge'))}
              </Text>
            </View>
          </View>
          <View style={{ flex: 1 }} />
          <Pressable
            onPress={() => moderator && setTools(true)}
            style={styles.countPill}
            accessibilityRole={moderator ? 'button' : undefined}
          >
            <View style={styles.liveDot} />
            <Ionicons name="eye" size={13} color="#FFF" />
            <Text style={styles.countText}>{viewers}</Text>
          </Pressable>
          <Pressable
            onPress={isHost ? finish : leave}
            hitSlop={10}
            style={styles.closeBtn}
            accessibilityRole="button"
            accessibilityLabel={isHost ? t('live.end') : t('common.close')}
          >
            <Ionicons name="close" size={22} color="#FFF" />
          </Pressable>
        </View>

        <View style={styles.subBar}>
          {isHost ? (
            <View style={styles.smallPill}>
              <Text style={styles.smallPillText}>{formatDuration(elapsed)}</Text>
            </View>
          ) : null}
          {isHost && isScreenShareEnabled ? (
            <Pressable onPress={toggleScreen} style={[styles.smallPill, { backgroundColor: LIVE_RED }]} accessibilityRole="button">
              <Ionicons name="phone-portrait" size={12} color="#FFF" />
              <Text style={styles.smallPillText} numberOfLines={1}>
                {t('live.screen_sharing_pill')}
              </Text>
            </Pressable>
          ) : null}
          {shownNotice ? (
            <View style={styles.smallPill}>
              <Ionicons name="warning-outline" size={12} color="#FBBF24" />
              <Text style={styles.smallPillText} numberOfLines={1}>
                {shownNotice}
              </Text>
            </View>
          ) : null}
        </View>

        {room.myStage === 'invited' ? (
          <View style={styles.inviteBanner}>
            <Ionicons name="mic" size={18} color="#FFF" />
            <Text style={styles.inviteText} numberOfLines={2}>
              {t('live.stage_invited', { name: room.stageInviteBy || t('call.someone') })}
            </Text>
            <Pressable onPress={() => answerStage(false)} style={styles.inviteBtn}>
              <Text style={styles.inviteBtnText}>{t('live.not_now')}</Text>
            </Pressable>
            <Pressable onPress={() => answerStage(true)} style={[styles.inviteBtn, { backgroundColor: LIVE_RED }]}>
              <Text style={styles.inviteBtnText}>{t('live.accept')}</Text>
            </Pressable>
          </View>
        ) : null}

        {place?.table ? (
          <PlaceTable
            place={place}
            me={me ?? ''}
            media={faces}
            leastFaces={84}
            onMyFace={publisher && !voiceMode ? toggleCamera : undefined}
          />
        ) : voiceMode ? (
          <VoiceRoom
            hosts={voiceHosts}
            seats={live.seats ?? 0}
            seated={seated}
            speaking={speakingIds}
            micOn={micOn}
            open={canTakeSeat || moderator}
            onEmpty={emptySeat}
            onSeat={seatMenu}
          />
        ) : guestsMode || screenMode ? (
          <View style={styles.seatArea} pointerEvents="box-none">
            <ScrollView style={styles.seatColumn} contentContainerStyle={styles.seatList} showsVerticalScrollIndicator={false}>
              {Array.from({ length: live.seats ?? 0 }, (_, i) => i + 1).map((n) => {
                const guest = seated.find((m) => m.seat === n);
                return (
                  <Seat
                    key={n}
                    guest={guest}
                    track={guest ? tracks.find((tr) => tr.participant.identity === guest.user_id) : undefined}
                    open={!guest && (canTakeSeat || moderator)}
                    onPress={() => (guest ? seatMenu(guest) : emptySeat())}
                  />
                );
              })}
            </ScrollView>
          </View>
        ) : (
          <View style={{ flex: 1 }} pointerEvents="none" />
        )}

        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <View style={styles.lower}>
            <View style={[styles.commentsCol, game && styles.commentsGame]}>
              <CommentStream comments={room.comments} note={t('live.not_e2ee')} most={game ? 3 : undefined} onLongPress={commentMenu} />
            </View>
            <View style={[styles.rail, game && styles.railGame]}>
              {moderator ? (
                <RailBtn icon="people" label={t('live.tools')} badge={requests} onPress={() => setTools(true)} />
              ) : null}
              {place?.canRun && !game ? (
                <RailBtn icon="game-controller" label={t('play.open_game')} onPress={() => setPicking(true)} />
              ) : null}
              {publisher ? (
                <>
                  <RailBtn
                    icon={isMicrophoneEnabled ? 'mic' : 'mic-off'}
                    label={isMicrophoneEnabled ? t('call.mute') : t('call.unmute')}
                    off={!isMicrophoneEnabled}
                    onPress={() => {
                      if (!isMicrophoneEnabled && blockedByCall()) return;
                      void localParticipant
                        .setMicrophoneEnabled(!isMicrophoneEnabled)
                        .catch(() => appAlert(t('live.mic_failed'), t('call.camera_permission')));
                    }}
                  />
                  {voiceMode ? null : (
                  <RailBtn
                    icon={isCameraEnabled ? 'videocam' : 'videocam-off'}
                    label={t('call.camera')}
                    off={!isCameraEnabled}
                    onPress={toggleCamera}
                  />
                  )}
                </>
              ) : null}
              {!isHost && (room.myStage === 'requested' || onStage || canTakeSeat) ? (
                <RailBtn
                  icon={onStage ? 'exit-outline' : room.myStage === 'requested' ? 'hand-left' : 'hand-left-outline'}
                  label={
                    onStage
                      ? t('live.leave_stage')
                      : room.myStage === 'requested'
                        ? t('live.cancel_request')
                        : room.seatPolicy === 'free'
                          ? t('live.take_seat')
                          : t('live.ask_to_speak')
                  }
                  active={room.myStage === 'requested'}
                  onPress={toggleHand}
                />
              ) : null}
            </View>
          </View>

          <View style={styles.bottomBar}>
            <TextInput
              value={draft}
              onChangeText={setDraft}
              editable={canComment}
              placeholder={canComment ? t('live.comment_placeholder') : t('live.comments_off')}
              placeholderTextColor="rgba(255,255,255,0.6)"
              maxLength={300}
              returnKeyType="send"
              onSubmitEditing={submit}
              blurOnSubmit={false}
              style={styles.input}
            />
            <View>
              <HeartLayer hearts={hearts} onDone={(hid) => setHearts((prev) => prev.filter((h) => h.id !== hid))} />
              {isHost ? null : ( // host cannot like own live; heart button hidden (#508)
                <Pressable onPress={heart} style={styles.heartBtn} accessibilityRole="button" accessibilityLabel={t('live.send_heart')}>
                  <Ionicons name="heart" size={24} color="#FFF" />
                </Pressable>
              )}
            </View>
          </View>
        </KeyboardAvoidingView>
      </SafeAreaView>

      <PickGameSheet
        visible={picking && !game}
        kind="live"
        onClose={() => setPicking(false)}
        onPick={(g) => {
          setPicking(false);
          void startPlace('live', liveId, g).catch((e) => showToast(playError(e), 'error'));
        }}
      />

      {moderator ? (
        <LiveToolsSheet
          visible={tools}
          onClose={() => setTools(false)}
          liveId={liveId}
          isHost={isHost}
          members={room.members}
          commentsEnabled={room.commentsEnabled}
          seatPolicy={room.seatPolicy}
        />
      ) : null}
    </View>
  );
}

/**
 * The stage. One person fills the screen; two split it top and bottom (a
 * joint live, or a host with one guest); three or four share a grid.
 */
function Tiles({
  tiles,
  hostName,
  isHost,
  cover,
}: {
  tiles: TrackReferenceOrPlaceholder[];
  hostName: string;
  isHost: boolean;
  /** The host's cover, shown until their video arrives (#349). */
  cover?: string;
}) {
  if (tiles.length === 0) {
    return (
      <View style={[styles.tile, styles.center]}>
        {cover ? (
          <>
            <CachedImage url={cover} style={StyleSheet.absoluteFillObject} />
            <View style={[StyleSheet.absoluteFillObject, styles.coverScrim]} />
          </>
        ) : null}
        <Initial name={hostName} size={96} />
        <Text style={styles.status}>{isHost ? t('live.your_camera_is_off') : t('live.waiting_for_host')}</Text>
      </View>
    );
  }
  const shown = tiles.slice(0, 4);
  const grid = shown.length > 2;
  return (
    <View style={[styles.tiles, grid && styles.grid]}>
      {shown.map((tr) => {
        const video = isTrackReference(tr) && !tr.publication.isMuted;
        const name = tr.participant.name || '';
        return (
          <View
            key={`${tr.participant.identity}:${tr.source}`}
            style={[styles.tile, grid ? styles.gridTile : { flex: 1 }]}
          >
            {video ? (
              <VideoTrack trackRef={tr} style={StyleSheet.absoluteFillObject} objectFit="cover" />
            ) : (
              <View style={styles.center}>
                <Initial name={name} size={shown.length === 1 ? 96 : 64} />
              </View>
            )}
            {shown.length > 1 ? (
              <View style={styles.tileName}>
                <Text style={styles.tileNameText} numberOfLines={1}>
                  {name}
                </Text>
              </View>
            ) : null}
          </View>
        );
      })}
    </View>
  );
}

/**
 * One seat of the guests mode: the guest's camera or initial, their hearts
 * and whether their microphone is off. An empty seat shows + to whoever can
 * take it or call someone to it.
 */
function Seat({
  guest,
  track,
  open,
  onPress,
}: {
  guest?: LiveMember;
  track?: TrackReferenceOrPlaceholder;
  open: boolean;
  onPress: () => void;
}) {
  if (!guest) {
    return (
      <Pressable
        onPress={onPress}
        disabled={!open}
        style={[styles.seat, styles.seatEmpty]}
        accessibilityRole="button"
        accessibilityLabel={open ? t('live.take_seat') : t('live.seat_empty')}
      >
        {open ? <Ionicons name="add" size={26} color="rgba(255,255,255,0.85)" /> : null}
      </Pressable>
    );
  }
  const video = !!track && isTrackReference(track) && !track.publication.isMuted;
  const micOff = !!track && !track.participant.isMicrophoneEnabled;
  return (
    <Pressable onPress={onPress} style={styles.seat} accessibilityRole="button" accessibilityLabel={guest.name}>
      {video ? (
        <VideoTrack trackRef={track} style={StyleSheet.absoluteFillObject} objectFit="cover" />
      ) : (
        <View style={styles.center}>
          <Initial name={guest.name} size={40} />
        </View>
      )}
      <View style={styles.seatHearts}>
        <Ionicons name="heart" size={10} color="#FFF" />
        <Text style={styles.seatHeartsText}>{guest.hearts ?? 0}</Text>
      </View>
      <View style={styles.seatName}>
        <Text style={styles.seatNameText} numberOfLines={1}>
          {guest.name}
        </Text>
        {micOff ? <Ionicons name="mic-off" size={11} color="#FFF" /> : null}
      </View>
    </Pressable>
  );
}

function RailBtn({
  icon,
  label,
  onPress,
  badge,
  off,
  active,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  onPress: () => void;
  badge?: number;
  off?: boolean;
  active?: boolean;
}) {
  return (
    <Pressable onPress={onPress} style={styles.railItem} accessibilityRole="button" accessibilityLabel={label}>
      <View style={[styles.railCircle, off && styles.railOff, active && { backgroundColor: LIVE_RED }]}>
        <Ionicons name={icon} size={22} color="#FFF" />
        {badge ? (
          <View style={styles.railBadge}>
            <Text style={styles.railBadgeText}>{badge}</Text>
          </View>
        ) : null}
      </View>
    </Pressable>
  );
}

/** What the host sees when it is over: the numbers worth keeping. */
function Summary({ stats, title }: { stats: LiveStats; title: string }) {
  return (
    <SafeAreaView style={styles.screen}>
      <StatusBar style="light" />
      <View style={styles.summary}>
        <View style={styles.summaryBadge}>
          <Text style={styles.summaryBadgeText}>{t('live.summary_title')}</Text>
        </View>
        <Text style={styles.summaryHeading} numberOfLines={2}>
          {title}
        </Text>
        <Text style={styles.status}>{formatDuration(stats.duration_seconds)}</Text>
        <View style={styles.summaryGrid}>
          <Stat icon="people" value={stats.unique_viewers} label={t('live.stat_unique')} />
          <Stat icon="trending-up" value={stats.peak_viewers} label={t('live.stat_peak')} />
          <Stat icon="heart" value={stats.hearts} label={t('live.stat_hearts')} />
          <Stat icon="chatbubble" value={stats.comments} label={t('live.stat_comments')} />
        </View>
      </View>
      <Pressable onPress={() => router.back()} style={styles.summaryClose}>
        <Text style={styles.summaryCloseText}>{t('common.done')}</Text>
      </Pressable>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#000' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: Spacing.md },
  status: { ...Typography.body, color: 'rgba(255,255,255,0.75)', textAlign: 'center' },
  coverScrim: { backgroundColor: 'rgba(0,0,0,0.45)' },
  link: { ...Typography.bodyStrong, color: '#FFF' },

  tiles: { flex: 1, backgroundColor: '#0B0C10' },
  voiceBackdrop: { flex: 1, backgroundColor: '#14101F' },
  seatArea: { flex: 1, alignItems: 'flex-end', paddingHorizontal: Spacing.md, paddingVertical: Spacing.sm },
  seatColumn: { flexGrow: 0 },
  seatList: { gap: Spacing.sm },
  seat: {
    width: 76,
    height: 96,
    borderRadius: Radii.md,
    overflow: 'hidden',
    backgroundColor: 'rgba(17,18,24,0.85)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255,255,255,0.25)',
  },
  seatEmpty: { alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(0,0,0,0.35)' },
  seatHearts: {
    position: 'absolute',
    top: 4,
    left: 4,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    paddingHorizontal: 5,
    borderRadius: Radii.pill,
    backgroundColor: 'rgba(0,0,0,0.45)',
  },
  seatHeartsText: { ...Typography.micro, color: '#FFF' },
  seatName: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 5,
    paddingVertical: 3,
    backgroundColor: 'rgba(0,0,0,0.45)',
  },
  seatNameText: { ...Typography.micro, color: '#FFF', flex: 1 },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  tile: { backgroundColor: '#111218', overflow: 'hidden' },
  gridTile: { width: '50%', height: '50%' },
  tileName: {
    position: 'absolute',
    left: Spacing.sm,
    bottom: Spacing.sm,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 2,
    borderRadius: Radii.pill,
    backgroundColor: 'rgba(0,0,0,0.45)',
  },
  tileNameText: { ...Typography.micro, color: '#FFF' },

  scrim: { position: 'absolute', left: 0, right: 0 },
  scrimTop: { top: 0, height: 140, backgroundColor: 'rgba(0,0,0,0.22)' },
  scrimBottom: { bottom: 0, height: 300, backgroundColor: 'rgba(0,0,0,0.22)' },

  chrome: { flex: 1 },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.md,
    paddingTop: Spacing.sm,
  },
  hostPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    maxWidth: '62%',
    paddingLeft: 3,
    paddingRight: Spacing.md,
    paddingVertical: 3,
    borderRadius: Radii.pill,
    backgroundColor: 'rgba(0,0,0,0.35)',
  },
  hostName: { ...Typography.label, color: '#FFF' },
  hostSub: { ...Typography.micro, color: 'rgba(255,255,255,0.7)' },
  countPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    height: 32,
    paddingHorizontal: Spacing.md,
    borderRadius: Radii.pill,
    backgroundColor: 'rgba(0,0,0,0.35)',
  },
  liveDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: LIVE_RED },
  countText: { ...Typography.label, color: '#FFF', fontVariant: ['tabular-nums'] },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(0,0,0,0.35)',
  },
  subBar: { flexDirection: 'row', gap: Spacing.xs, paddingHorizontal: Spacing.md, paddingTop: Spacing.sm },
  smallPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    maxWidth: '80%',
    paddingHorizontal: Spacing.sm,
    paddingVertical: 3,
    borderRadius: Radii.pill,
    backgroundColor: 'rgba(0,0,0,0.35)',
  },
  smallPillText: { ...Typography.micro, color: '#FFF', fontVariant: ['tabular-nums'] },

  inviteBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    margin: Spacing.md,
    padding: Spacing.sm,
    paddingLeft: Spacing.md,
    borderRadius: Radii.lg,
    backgroundColor: 'rgba(17,18,24,0.94)',
  },
  inviteText: { ...Typography.callout, color: '#FFF', flex: 1 },
  inviteBtn: {
    paddingHorizontal: Spacing.md,
    paddingVertical: 6,
    borderRadius: Radii.pill,
    backgroundColor: 'rgba(255,255,255,0.14)',
  },
  inviteBtnText: { ...Typography.label, color: '#FFF' },

  lower: { flexDirection: 'row', alignItems: 'flex-end', paddingHorizontal: Spacing.md, gap: Spacing.md },
  commentsCol: { flex: 1, maxHeight: 280, justifyContent: 'flex-end' },
  rail: { gap: Spacing.md, alignItems: 'center', paddingBottom: Spacing.xs },
  // The board needs the height: the last few comments, and the buttons in a
  // block of two by two beside them.
  commentsGame: { height: 100, maxHeight: 100, overflow: 'hidden' },
  railGame: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm, width: 46 * 2 + Spacing.sm, justifyContent: 'flex-end' },
  railItem: { alignItems: 'center' },
  railCircle: {
    width: 46,
    height: 46,
    borderRadius: 23,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(0,0,0,0.35)',
  },
  railOff: { backgroundColor: 'rgba(239,68,68,0.85)' },
  railBadge: {
    position: 'absolute',
    top: -2,
    right: -2,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    paddingHorizontal: 4,
    backgroundColor: LIVE_RED,
    alignItems: 'center',
    justifyContent: 'center',
  },
  railBadgeText: { ...Typography.micro, color: '#FFF', fontWeight: '700' },

  bottomBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.md,
    paddingTop: Spacing.md,
    paddingBottom: Spacing.sm,
  },
  input: {
    ...Typography.callout,
    flex: 1,
    height: 44,
    paddingHorizontal: Spacing.lg,
    borderRadius: Radii.pill,
    color: '#FFF',
    backgroundColor: 'rgba(255,255,255,0.16)',
  },
  heartBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: LIVE_RED,
  },

  summary: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: Spacing.xl, gap: Spacing.md },
  summaryBadge: { backgroundColor: LIVE_RED, borderRadius: 6, paddingHorizontal: 10, paddingVertical: 3 },
  summaryBadgeText: { ...Typography.label, color: '#FFF' },
  summaryHeading: { ...Typography.h1, color: '#FFF', textAlign: 'center' },
  summaryGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm, marginTop: Spacing.lg, width: '100%' },
  summaryClose: {
    margin: Spacing.lg,
    height: 52,
    borderRadius: Radii.pill,
    backgroundColor: 'rgba(255,255,255,0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  summaryCloseText: { ...Typography.bodyStrong, color: '#FFF' },
});
