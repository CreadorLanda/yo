import Ionicons from '@expo/vector-icons/Ionicons';
import {
  isTrackReference,
  useDataChannel,
  useLocalParticipant,
  useParticipants,
  useRoomContext,
  useSpeakingParticipants,
  useTracks,
  VideoTrack,
  type TrackReferenceOrPlaceholder,
} from '@livekit/react-native';
import { StatusBar } from 'expo-status-bar';
import { Track } from 'livekit-client';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AppState,
  Keyboard,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  View,
} from 'react-native';
import { KeyboardAvoidingView, KeyboardEvents, useKeyboardState } from 'react-native-keyboard-controller';
import { SafeAreaView } from 'react-native-safe-area-context';

import { OnAirPanel, useOnAirPanel } from '@/components/lens/on-air-panel';
import { endLiveAsking } from '@/components/live/end-live';
import { CommentStream, HeartLayer, shortCount, Watching, type FloatingHeart } from '@/components/live/live-overlay';
import { LiveBackdrop, LiveGround, RoundBtn, Shade, Speaking, useLiveLook } from '@/components/live/live-parts';
import { formatDuration, LiveToolsSheet } from '@/components/live/live-tools-sheet';
import { ScreenStage } from '@/components/live/screen-stage';
import { VoiceRoom } from '@/components/live/voice-room';
import { playError } from '@/components/play/consent';
import { GamesButton, GamesFromBelow } from '@/components/play/games-button';
import { PlaceTable } from '@/components/play/place-table';
import { Avatar } from '@/components/ui/avatar';
import { CachedImage } from '@/components/ui/cached-image';
import { PeoplePicker } from '@/components/ui/people-picker';
import { Text, TextInput, type TextInputHandle } from '@/components/ui/text';
import { CameraColors, Radii, Spacing, Typography } from '@/constants/theme';
import { closeLive, type ActiveLive } from '@/data/active-live';
import { ApiError } from '@/data/api/client';
import {
  banFromLive,
  deleteLiveComment,
  inviteToLive,
  leaveStage,
  postLiveComment,
  removeFromStage,
  requestStage,
  respondLive,
  sendLiveHearts,
  type LiveComment,
  type LiveGrant,
  type LiveMember,
} from '@/data/api/lives';
import { getCurrentUser } from '@/data/auth-store';
import { useOnline } from '@/data/connection';
import { appAlert } from '@/data/dialog-store';
import { useInCall } from '@/data/incoming-call';
import { officialLinkUrl } from '@/data/link-policy';
import { addOwnComment, countHeart, patchRoom, useLiveRoom } from '@/data/live-room';
import { useLiveViewers } from '@/data/live-store';
import { isTableGame } from '@/data/play-list';
import { useRoomFaces } from '@/data/play-media';
import { gameAt, refreshPlace, rivalsIn, startPlace, usePlace } from '@/data/play-place';
import { buildToOpen } from '@/data/web-games/table-game';
import { showToast } from '@/data/toast-store';
import { t } from '@/i18n';

const shows = (tr?: TrackReferenceOrPlaceholder) => !!tr && isTrackReference(tr) && !tr.publication.isMuted;

/**
 * A live on its own screen, laid out the way people already know: the picture
 * takes the whole screen, who is live and who is watching sit on top, comments
 * rise at the bottom left, and one bar at the bottom writes, invites, shares and
 * sends hearts. Whoever is on the air has their microphone and camera above it.
 *
 * Without a picture (a voice room, a camera that is off) the same things stand
 * on the theme's own ground, light or dark.
 *
 * What someone may do is not this screen's to enforce: the token says whether
 * they may publish, and every tool is checked again by the server. This file
 * decides which buttons to draw. What has to go on while the screen is not
 * showing is in `live-runner`.
 */
export function LiveStage({
  active,
  grant,
  onMinimize,
}: {
  active: ActiveLive;
  grant: LiveGrant;
  onMinimize: () => void;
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
  const cohosts = room.members.filter((m) => m.cohost);
  const hosts: Person[] = [{ user_id: live.host_id, name: live.host_name, avatar_url: live.host_avatar }, ...cohosts];
  const hostIds = new Set(hosts.map((h) => h.user_id));

  /** Nothing of this live is turned on while a call is. */
  const inCall = useInCall();
  const blockedByCall = () => {
    if (inCall) appAlert(t('live.in_call_title'), t('live.in_call_body'));
    return !!inCall;
  };

  // ── a game on the live ──
  // The hosts choose it, whoever is on stage plays, everyone else watches:
  // the players' pictures and the board take the stage, and the live goes on
  // around them.
  const place = usePlace('live', liveId);
  const media = useRoomContext();
  const faces = useRoomFaces(media);
  const [picking, setPicking] = useState(false);
  const gamesButton = useRef<View>(null);
  const keyboard = useKeyboardState((k) => k.isVisible);
  const game = !!gameAt(place);
  useEffect(() => {
    void refreshPlace('live', liveId, publisher);
  }, [liveId, publisher]);

  // ── who is on screen ──
  // Everyone allowed to publish gets a tile, camera or not: a guest who is
  // only talking still needs a face on the stage.
  const tracks = useTracks([{ source: Track.Source.Camera, withPlaceholder: true }], { onlySubscribed: false });
  const tiles = tracks.filter((tr) => tr.participant.permissions?.canPublish);
  const voiceMode = live.mode === 'voice';
  // In the guests mode (#575) the hosts fill the screen and everyone else on
  // stage sits in a numbered seat down the side, so the layout does not shuffle.
  const guestsMode = live.mode === 'guests';
  const mainTiles = guestsMode ? tiles.filter((tr) => hostIds.has(tr.participant.identity)) : tiles;
  const seated = room.members.filter((m) => m.stage === 'on' && m.seat);
  // The host's shared screen (#577) fills the stage; guests keep the seat column.
  const screenMode = live.mode === 'screen';
  const screenTracks = useTracks([{ source: Track.Source.ScreenShare, withPlaceholder: false }], {
    onlySubscribed: false,
  });
  const hostScreen = screenTracks.find((tr) => hostIds.has(tr.participant.identity));
  const canTakeSeat = !isHost && !meMember?.cohost && !room.myStage && room.seatPolicy !== 'invite';

  const participants = useParticipants();
  const speaking = new Set(useSpeakingParticipants().map((p) => p.identity));
  const micOn = new Set(participants.filter((p) => p.isMicrophoneEnabled).map((p) => p.identity));

  const cover = mainTiles.length <= 1 && !mainTiles.some(shows) ? live.cover_url : undefined;
  // With a game the pictures are inside it, and the ground is the theme's.
  const picture =
    !game && !voiceMode && (screenMode ? !isHost && shows(hostScreen) : mainTiles.some(shows) || !!cover);

  // ── microphone, camera, screen ──
  const toggleMicrophone = () => {
    if (!isMicrophoneEnabled && blockedByCall()) return;
    void localParticipant
      .setMicrophoneEnabled(!isMicrophoneEnabled)
      .catch(() => appAlert(t('live.mic_failed'), t('call.camera_permission')));
  };
  const toggleCamera = () => {
    if (!isCameraEnabled && blockedByCall()) return;
    if (!isCameraEnabled && isHost && !active.allowed.camera) {
      appAlert(t('call.camera_failed_title'), t('live.camera_denied'));
      return;
    }
    void localParticipant
      .setCameraEnabled(!isCameraEnabled)
      .catch(() => appAlert(t('call.camera_failed_title'), t('call.camera_failed_body')));
  };
  const toggleScreen = () => {
    if (!isScreenShareEnabled && blockedByCall()) return;
    void localParticipant
      .setScreenShareEnabled(!isScreenShareEnabled)
      .catch(() => appAlert(t('live.screen_failed_title'), t('live.screen_failed_body')));
  };

  const filters = useOnAirPanel();
  const canWear = publisher && !voiceMode && isCameraEnabled;

  // ── hearts ──
  const [hearts, setHearts] = useState<FloatingHeart[]>([]);
  const heartSeq = useRef(0);
  const pending = useRef({ live: 0, seats: {} as Record<string, number> });
  const floatHeart = useCallback(() => {
    const h = { id: ++heartSeq.current, drift: (Math.random() - 0.5) * 50 };
    setHearts((prev) => [...prev.slice(-24), h]);
  }, []);
  const { send } = useDataChannel('hearts', floatHeart);
  const heart = (guest?: LiveMember) => {
    if (isHost) return; // the host cannot like their own live (#508)
    floatHeart();
    countHeart();
    if (guest) pending.current.seats[guest.user_id] = (pending.current.seats[guest.user_id] ?? 0) + 1;
    else pending.current.live += 1;
    void send(new Uint8Array([1]), { reliable: false }).catch(() => {});
  };
  // The count goes to the server in batches; the animation already travelled.
  useEffect(() => {
    const flush = () => {
      const { live: n, seats } = pending.current;
      pending.current = { live: Math.max(0, n - 50), seats: {} };
      for (const [to, count] of Object.entries(seats)) {
        void sendLiveHearts(liveId, Math.min(50, count), to).catch(() => {});
      }
      if (n) void sendLiveHearts(liveId, Math.min(50, n)).catch(() => {});
    };
    const every = setInterval(flush, 3000);
    return () => {
      clearInterval(every);
      flush();
    };
  }, [liveId]);
  const lastTap = useRef(0);
  const tapStage = () => {
    // iPhones have no other way to put the keyboard away.
    if (keyboard) return Keyboard.dismiss();
    const now = Date.now();
    if (now - lastTap.current < 280) heart();
    lastTap.current = now;
  };

  // ── the stage ──
  const [tools, setTools] = useState(false);
  const toggleHand = () => {
    if (room.myStage === 'requested' || onStage) {
      patchRoom({ myStage: undefined });
      void leaveStage(liveId).catch(() => {});
      return;
    }
    // With free seats the server puts you straight on and says so.
    patchRoom({ myStage: 'requested' });
    void requestStage(liveId).catch((err) => {
      patchRoom({ myStage: undefined });
      if (err instanceof ApiError && err.code === 'seats_full') appAlert(t('live.seats_full'), '');
    });
  };
  const seatMenu = (guest: LiveMember) => {
    const mine = guest.user_id === me;
    appAlert(guest.name || t('call.someone'), '', [
      ...(mine ? [{ text: t('live.leave_stage'), onPress: toggleHand }] : []),
      ...(!mine && !isHost ? [{ text: t('live.send_heart'), onPress: () => heart(guest) }] : []),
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

  // ── what there is to say ──
  const online = useOnline();
  const [away, setAway] = useState(AppState.currentState !== 'active');
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => setAway(state !== 'active'));
    return () => sub.remove();
  }, []);
  const notice = !online
    ? t('connection.offline')
    : active.lost
      ? t('live.reconnecting_short')
      : away
        ? t('live.backgrounded')
        : isHost && !active.allowed.microphone
          ? t('live.microphone_denied')
          : publisher && active.mutedBy === 'call' && !isMicrophoneEnabled
            ? t(inCall ? 'live.in_call' : 'live.muted_by_call')
            : null;

  const requests = room.members.filter((m) => m.stage === 'requested').length;
  const hand = !isHost && (room.myStage === 'requested' || onStage || canTakeSeat);
  const host = { id: live.host_id, name: live.host_name, avatar: live.host_avatar };

  return (
    <LiveGround picture={picture}>
      <View
        style={styles.fill}
        accessibilityElementsHidden={picking && !game}
        importantForAccessibility={picking && !game ? 'no-hide-descendants' : 'auto'}
      >
        <Bar />
        <LiveBackdrop />

        {/* The picture, edge to edge. A double tap sends a heart. */}
        <Pressable style={StyleSheet.absoluteFill} onPress={tapStage} accessible={false}>
          {game || voiceMode ? null : screenMode ? (
            <ScreenStage
              screen={hostScreen}
              camera={tracks.find((tr) => tr.participant.identity === live.host_id)}
              host={host}
              isHost={isHost}
              sharing={isScreenShareEnabled}
              onShare={toggleScreen}
            />
          ) : (
            <Tiles tiles={mainTiles} host={host} isHost={isHost} cover={cover} members={room.members} speaking={speaking} />
          )}
        </Pressable>
        {game ? null : (
          <>
            <Shade edge="top" height={170} />
            <Shade edge="bottom" height={360} />
          </>
        )}

        <SafeAreaView style={styles.fill} edges={['top', 'bottom']} pointerEvents="box-none">
          <View style={styles.topBar}>
            <Hosts hosts={hosts} hearts={room.hearts} />
            <View style={styles.fill} />
            <Pressable
              onPress={() => setTools(true)}
              disabled={!moderator}
              accessibilityRole={moderator ? 'button' : undefined}
              accessibilityLabel={t('live.watching', { count: viewers })}
            >
              <Watching faces={room.watchers} count={viewers} />
            </Pressable>
            <RoundBtn icon="chevron-down" size={34} label={t('live.minimize')} onPress={onMinimize} />
            <RoundBtn
              icon="close"
              size={34}
              label={isHost ? t('live.end') : t('live.leave')}
              onPress={() => (isHost ? endLiveAsking(active) : closeLive())}
            />
          </View>
          <Facts
            title={live.title}
            since={isHost ? live.started_at : undefined}
            sharing={isHost && isScreenShareEnabled}
            onStopSharing={toggleScreen}
            notice={notice}
          />

          {room.myStage === 'invited' ? <StageInvite by={room.stageInviteBy} onAnswer={answerStage} /> : null}

          <View style={styles.fill} pointerEvents="box-none">
            {place && gameAt(place) ? (
              <PlaceTable
                place={place}
                me={me ?? ''}
                media={faces}
                room={media}
                leastFaces={84}
                onMyFace={publisher && !voiceMode ? toggleCamera : undefined}
              />
            ) : voiceMode ? (
              <VoiceRoom
                hosts={hosts}
                seats={live.seats ?? 0}
                seated={seated}
                speaking={speaking}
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
                        key={guest?.user_id ?? n}
                        guest={guest}
                        track={guest ? tracks.find((tr) => tr.participant.identity === guest.user_id) : undefined}
                        speaking={!!guest && speaking.has(guest.user_id)}
                        open={!guest && (canTakeSeat || moderator)}
                        onPress={() => (guest ? seatMenu(guest) : emptySeat())}
                      />
                    );
                  })}
                </ScrollView>
              </View>
            ) : (
              <View style={styles.fill} pointerEvents="none" />
            )}
            {/* Over the table and the seats, which would take the tap. */}
            {keyboard ? <Pressable style={StyleSheet.absoluteFill} onPress={Keyboard.dismiss} accessible={false} /> : null}
          </View>

          {/* Not React Native's: Android draws edge to edge, and never resizes for
              the keyboard. */}
          <KeyboardAvoidingView behavior="padding">
            {filters.open && canWear ? <OnAirPanel onClose={filters.close} /> : null}
            <View style={[styles.lower, filters.open && canWear && styles.gone]} pointerEvents="box-none">
              <View style={[styles.comments, game && styles.commentsGame]} pointerEvents="box-none">
                <CommentStream
                  comments={room.comments}
                  note={t('live.not_e2ee')}
                  height={game ? 100 : undefined}
                  onLongPress={commentMenu}
                />
              </View>
              {/* The keyboard takes half the screen: what is left is for the live. */}
              <View style={[styles.rail, game && styles.railGame, keyboard && styles.gone]}>
                {moderator ? (
                  <RoundBtn icon="options" label={t('live.tools')} badge={requests} onPress={() => setTools(true)} />
                ) : null}
                {place?.canRun && !game ? (
                  <GamesButton ref={gamesButton} size={54} expanded={picking} onPress={() => setPicking(true)} />
                ) : null}
                {publisher && !voiceMode ? (
                  <RoundBtn
                    icon={isCameraEnabled ? 'videocam' : 'videocam-off'}
                    label={isCameraEnabled ? t('live.camera_off') : t('live.camera_on')}
                    tone={isCameraEnabled ? 'plain' : 'off'}
                    onPress={toggleCamera}
                  />
                ) : null}
                {canWear ? <RoundBtn icon="color-filter-outline" label={t('lens.title')} tone={filters.open ? 'on' : 'plain'} onPress={filters.toggle} /> : null}
                {publisher ? (
                  <RoundBtn
                    icon={isMicrophoneEnabled ? 'mic' : 'mic-off'}
                    label={isMicrophoneEnabled ? t('call.mute') : t('call.unmute')}
                    tone={isMicrophoneEnabled ? 'plain' : 'off'}
                    onPress={toggleMicrophone}
                  />
                ) : null}
                {hand ? (
                  <RoundBtn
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
                    tone={room.myStage === 'requested' ? 'on' : 'plain'}
                    onPress={toggleHand}
                  />
                ) : null}
              </View>
            </View>

            <BottomBar
              liveId={liveId}
              // A link opens for whoever may watch, so it is only offered where
              // that is anyone who gets it. Elsewhere there is the invitation.
              shareable={live.audience === 'public' || !!live.channel_id}
              title={live.title || live.host_name}
              canComment={room.commentsEnabled || moderator}
              canInvite={moderator}
              onHeart={isHost ? undefined : () => heart()}
            />
            <View style={styles.hearts} pointerEvents="none">
              <HeartLayer hearts={hearts} onDone={(id) => setHearts((prev) => prev.filter((h) => h.id !== id))} />
            </View>
          </KeyboardAvoidingView>
        </SafeAreaView>
      </View>

      {/* What opens over the live is a sheet of the app, in the theme's colours. */}
      <LiveGround picture={false}>
        <GamesFromBelow
          visible={picking && !game}
          button={gamesButton}
          // Whoever watches may ask for the stage once a game is open.
          people={tiles.length + viewers}
          place="live"
          onClose={() => setPicking(false)}
          onPage={(game) => {
            setPicking(false);
            void startPlace('live', liveId, `web:${game.id}`, { build: buildToOpen(game), seats: game.seats, rivals: rivalsIn(media) }).catch((e) => showToast(playError(e), 'error'));
          }}
          onPick={(g) => {
            setPicking(false);
            if (isTableGame(g)) void startPlace('live', liveId, g, { rivals: rivalsIn(media) }).catch((e) => showToast(playError(e), 'error'));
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
      </LiveGround>
    </LiveGround>
  );
}

type Person = { user_id: string; name: string; avatar_url?: string };

function Bar() {
  const { dark } = useLiveLook();
  return <StatusBar style={dark ? 'light' : 'dark'} />;
}

/** Who is live, with the hearts they have had. Two faces for a joint live. */
function Hosts({ hosts, hearts }: { hosts: Person[]; hearts: number }) {
  const look = useLiveLook();
  return (
    <View style={[styles.hosts, { backgroundColor: look.chip, borderColor: look.line }]}>
      {hosts.slice(0, 2).map((h, i) => (
        <View key={h.user_id} style={i > 0 ? styles.secondHost : undefined}>
          <Avatar uri={h.avatar_url} id={h.user_id} username={h.name} size={34} />
        </View>
      ))}
      <View style={styles.hostText}>
        <Text style={[styles.hostName, { color: look.text }]} numberOfLines={1}>
          {hosts.map((h) => h.name).filter(Boolean).join(' & ')}
        </Text>
        <View style={styles.hostHearts}>
          <Ionicons name="heart" size={11} color={look.live} />
          <Text style={[styles.micro, { color: look.soft }]}>{shortCount(hearts)}</Text>
        </View>
      </View>
    </View>
  );
}

/** On the air, for how long, about what, and anything that went wrong. */
function Facts({
  title,
  since,
  sharing,
  onStopSharing,
  notice,
}: {
  title?: string;
  /** Counts up from here, for whoever is hosting. */
  since?: string;
  sharing: boolean;
  onStopSharing: () => void;
  notice: string | null;
}) {
  const look = useLiveLook();
  const [elapsed, setElapsed] = useState(0);
  useEffect(() => {
    if (!since) return;
    const started = new Date(since).getTime();
    const tick = () => setElapsed(Math.max(0, Math.floor((Date.now() - started) / 1000)));
    tick();
    const every = setInterval(tick, 1000);
    return () => clearInterval(every);
  }, [since]);
  const chip = { backgroundColor: look.chip, borderColor: look.line };
  return (
    <View style={styles.facts} pointerEvents="box-none">
      <View style={[styles.fact, { backgroundColor: look.live, borderColor: 'transparent' }]}>
        <Text style={[styles.micro, styles.strong, { color: look.liveInk }]}>
          {since ? `${t('live.badge')} · ${formatDuration(elapsed)}` : t('live.badge')}
        </Text>
      </View>
      {sharing ? (
        <Pressable onPress={onStopSharing} style={[styles.fact, chip]} accessibilityRole="button">
          <Ionicons name="phone-portrait" size={12} color={look.text} />
          <Text style={[styles.micro, { color: look.text }]} numberOfLines={1}>
            {t('live.screen_sharing_pill')}
          </Text>
        </Pressable>
      ) : null}
      {title ? (
        <View style={[styles.fact, chip]}>
          <Text style={[styles.micro, { color: look.text }]} numberOfLines={1}>
            {title}
          </Text>
        </View>
      ) : null}
      {notice ? (
        <View style={[styles.fact, chip]} accessibilityLiveRegion="polite">
          <Ionicons name="alert-circle" size={13} color={look.text} />
          <Text style={[styles.micro, styles.notice, { color: look.text }]}>{notice}</Text>
        </View>
      ) : null}
    </View>
  );
}

function StageInvite({ by, onAnswer }: { by?: string; onAnswer: (accept: boolean) => void }) {
  const look = useLiveLook();
  return (
    <View style={[styles.invite, { backgroundColor: look.picture ? CameraColors.surface : look.chip, borderColor: look.line }]}>
      <Ionicons name="mic" size={18} color={look.text} />
      <Text style={[styles.inviteText, { color: look.text }]} numberOfLines={2}>
        {t('live.stage_invited', { name: by || t('call.someone') })}
      </Text>
      <Pressable onPress={() => onAnswer(false)} style={[styles.pill, { backgroundColor: look.chipOn }]} accessibilityRole="button">
        <Text style={[styles.pillText, { color: look.text }]}>{t('live.not_now')}</Text>
      </Pressable>
      <Pressable onPress={() => onAnswer(true)} style={[styles.pill, { backgroundColor: look.main }]} accessibilityRole="button">
        <Text style={[styles.pillText, { color: look.mainInk }]}>{t('live.accept')}</Text>
      </Pressable>
    </View>
  );
}

/** Write, invite, share, send a heart. While writing, the box takes it all. */
function BottomBar({
  liveId,
  title,
  shareable,
  canComment,
  canInvite,
  onHeart,
}: {
  liveId: string;
  title: string;
  shareable: boolean;
  canComment: boolean;
  canInvite: boolean;
  onHeart?: () => void;
}) {
  const look = useLiveLook();
  const [draft, setDraft] = useState('');
  const [writing, setWriting] = useState(false);
  const input = useRef<TextInputHandle>(null);
  // Android's back closes the keyboard and leaves the field in focus: the other
  // buttons stayed away, and the next sheet to close brought the keyboard back.
  useEffect(() => {
    const sub = KeyboardEvents.addListener('keyboardDidHide', () => input.current?.blur());
    return () => sub.remove();
  }, []);
  const [inviting, setInviting] = useState(false);
  const submit = () => {
    const body = draft.trim();
    if (!body) return;
    setDraft('');
    // Sent: back to the live.
    input.current?.blur();
    postLiveComment(liveId, body)
      .then(addOwnComment)
      .catch((err) => {
        setDraft(body);
        appAlert(
          err instanceof Error && /comments_off/.test(err.message) ? t('live.comments_off') : t('live.action_failed'),
          '',
        );
      });
  };
  const share = () => {
    const link = officialLinkUrl({ type: 'live', id: liveId });
    void Share.share({ message: t('live.share_message', { title, link }) }).catch(() => {});
  };
  return (
    <View style={styles.bottomBar}>
      <View style={[styles.field, { backgroundColor: look.field, borderColor: look.line }]}>
        <TextInput
          ref={input}
          value={draft}
          onChangeText={setDraft}
          onFocus={() => setWriting(true)}
          onBlur={() => setWriting(false)}
          editable={canComment}
          placeholder={canComment ? t('live.comment_placeholder') : t('live.comments_off')}
          placeholderTextColor={look.soft}
          maxLength={300}
          returnKeyType="send"
          onSubmitEditing={submit}
          submitBehavior="blurAndSubmit"
          style={[styles.input, { color: look.text }]}
        />
        {draft.trim() ? <RoundBtn icon="arrow-up" size={34} tone="on" label={t('live.send_comment')} onPress={submit} /> : null}
      </View>
      {writing ? null : (
        <>
          {canInvite ? <RoundBtn icon="person-add" label={t('live.invite_people')} onPress={() => setInviting(true)} /> : null}
          {shareable ? <RoundBtn icon="arrow-redo" label={t('live.share')} onPress={share} /> : null}
          {onHeart ? <RoundBtn icon="heart" tone="live" label={t('live.send_heart')} onPress={onHeart} /> : null}
        </>
      )}
      <PeoplePicker
        visible={inviting}
        title={t('live.invite_people')}
        confirmLabel={t('live.invite')}
        onClose={() => setInviting(false)}
        onConfirm={(people) => {
          setInviting(false);
          if (!people.length) return;
          inviteToLive(liveId, people.map((p) => p.id))
            .then(() => showToast(t('live.invites_sent'), 'success'))
            .catch(() => appAlert(t('live.action_failed'), ''));
        }}
      />
    </View>
  );
}

/**
 * The stage. One person fills the screen; two split it top and bottom (a
 * joint live, or a host with one guest); three or four share a grid.
 */
function Tiles({
  tiles,
  host,
  isHost,
  cover,
  members,
  speaking,
}: {
  tiles: TrackReferenceOrPlaceholder[];
  host: { id: string; name: string; avatar?: string };
  isHost: boolean;
  /** The host's cover, shown while there is no video of them (#349). */
  cover?: string;
  members: LiveMember[];
  speaking: Set<string>;
}) {
  const look = useLiveLook();
  if (tiles.length < 2 && !shows(tiles[0])) {
    const who = tiles[0]?.participant.identity ?? host.id;
    const says = isHost
      ? t('live.your_camera_is_off')
      : tiles.length
        ? t('live.host_camera_off')
        : t('live.waiting_for_host');
    return (
      <View style={styles.center}>
        {cover ? (
          // Chosen by the host to be seen: their photo is at the top already.
          <>
            <CachedImage url={cover} style={StyleSheet.absoluteFillObject} />
            <View style={[StyleSheet.absoluteFillObject, styles.coverShade]} />
          </>
        ) : (
          <Face id={host.id} name={host.name} uri={host.avatar} size={120} speaking={speaking.has(who)} />
        )}
        <Text style={[styles.status, { color: look.soft }]}>{says}</Text>
      </View>
    );
  }
  const shown = tiles.slice(0, 4);
  const grid = shown.length > 2;
  return (
    <View style={[styles.fill, grid && styles.grid]}>
      {shown.map((tr, i) => {
        const { identity, name = '' } = tr.participant;
        // The lower ones have the comments over their foot.
        const lower = i >= (grid ? 2 : 1);
        const uri = identity === host.id ? host.avatar : members.find((m) => m.user_id === identity)?.avatar_url;
        return (
          <View
            key={`${identity}:${tr.source}`}
            style={[styles.tile, grid ? styles.gridTile : styles.fill, look.picture && styles.tileGround]}
          >
            {shows(tr) && isTrackReference(tr) ? (
              <VideoTrack trackRef={tr} style={StyleSheet.absoluteFillObject} objectFit="cover" />
            ) : (
              <View style={styles.center}>
                <Face id={identity} name={name} uri={uri} size={80} speaking={speaking.has(identity)} />
              </View>
            )}
            {shown.length > 1 ? (
              <View style={[styles.tileName, lower ? styles.tileNameTop : styles.tileNameFoot, { backgroundColor: look.chip }]}>
                <Text style={[styles.micro, { color: look.text }]} numberOfLines={1}>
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

function Face({ id, name, uri, size, speaking }: { id: string; name: string; uri?: string; size: number; speaking: boolean }) {
  const box = size + 12;
  return (
    <View style={[styles.face, { width: box, height: box }]}>
      <Speaking on={speaking} size={box} />
      <Avatar uri={uri} id={id} username={name} size={size} />
    </View>
  );
}

/**
 * One seat of the guests mode: the guest's camera or face, their hearts and
 * whether their microphone is off. An empty seat shows + to whoever can take it
 * or call someone to it.
 */
function Seat({
  guest,
  track,
  speaking,
  open,
  onPress,
}: {
  guest?: LiveMember;
  track?: TrackReferenceOrPlaceholder;
  speaking: boolean;
  open: boolean;
  onPress: () => void;
}) {
  const look = useLiveLook();
  if (!guest) {
    return (
      <Pressable
        onPress={onPress}
        disabled={!open}
        style={[styles.seat, styles.seatEmpty, { backgroundColor: look.chip, borderColor: look.line }]}
        accessibilityRole="button"
        accessibilityLabel={open ? t('live.take_seat') : t('live.seat_empty')}
      >
        {open ? <Ionicons name="add" size={26} color={look.soft} /> : null}
      </Pressable>
    );
  }
  const micOff = !!track && !track.participant.isMicrophoneEnabled;
  return (
    <Pressable
      onPress={onPress}
      // The border is always there and only changes colour: Android stops drawing
      // what is inside a clipped view when its border goes away.
      style={[styles.seat, styles.tileGround, { borderColor: speaking ? look.speaking : 'transparent' }]}
      accessibilityRole="button"
      accessibilityLabel={guest.name}
    >
      {shows(track) && track && isTrackReference(track) ? (
        <VideoTrack trackRef={track} style={StyleSheet.absoluteFillObject} objectFit="cover" />
      ) : (
        <View style={styles.center}>
          <Avatar uri={guest.avatar_url} id={guest.user_id} username={guest.name} size={44} />
        </View>
      )}
      <View style={styles.seatHearts}>
        <Ionicons name="heart" size={10} color={CameraColors.onStage} />
        <Text style={styles.seatText}>{guest.hearts ?? 0}</Text>
      </View>
      <View style={styles.seatName}>
        <Text style={[styles.seatText, styles.fill]} numberOfLines={1}>
          {guest.name}
        </Text>
        {micOff ? <Ionicons name="mic-off" size={11} color={CameraColors.onStage} /> : null}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: Spacing.md },
  status: { ...Typography.callout, textAlign: 'center' },
  coverShade: { backgroundColor: 'rgba(0,0,0,0.45)' },
  micro: { ...Typography.micro, fontVariant: ['tabular-nums'] },
  strong: { fontWeight: '700' },

  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.md,
    paddingTop: Spacing.sm,
  },
  hosts: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    flexShrink: 1,
    padding: 3,
    paddingRight: Spacing.md,
    borderRadius: Radii.pill,
    borderWidth: StyleSheet.hairlineWidth,
  },
  secondHost: { marginLeft: -20 },
  hostText: { flexShrink: 1 },
  hostName: { ...Typography.label },
  hostHearts: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  facts: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: Spacing.md,
    paddingTop: Spacing.sm,
  },
  fact: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    maxWidth: '100%',
    paddingHorizontal: Spacing.sm,
    paddingVertical: 3,
    borderRadius: Radii.pill,
    borderWidth: StyleSheet.hairlineWidth,
  },
  notice: { flexShrink: 1 },

  invite: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    margin: Spacing.md,
    padding: Spacing.sm,
    paddingLeft: Spacing.md,
    borderRadius: Radii.xl,
    borderWidth: StyleSheet.hairlineWidth,
  },
  inviteText: { ...Typography.callout, flex: 1 },
  pill: { paddingHorizontal: Spacing.md, paddingVertical: Spacing.sm, borderRadius: Radii.pill },
  pillText: { ...Typography.label },

  tile: { overflow: 'hidden' },
  tileGround: { backgroundColor: CameraColors.surface },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  gridTile: { width: '50%', height: '50%' },
  tileName: {
    position: 'absolute',
    left: Spacing.sm,
    maxWidth: '80%',
    paddingHorizontal: Spacing.sm,
    paddingVertical: 2,
    borderRadius: Radii.pill,
  },
  tileNameTop: { top: Spacing.sm },
  tileNameFoot: { bottom: Spacing.sm },
  face: { alignItems: 'center', justifyContent: 'center' },

  seatArea: { flex: 1, alignItems: 'flex-end', paddingHorizontal: Spacing.md, paddingVertical: Spacing.sm },
  seatColumn: { flexGrow: 0 },
  seatList: { gap: Spacing.sm },
  seat: { width: 76, height: 96, borderRadius: Radii.lg, borderWidth: 2, overflow: 'hidden' },
  seatEmpty: { alignItems: 'center', justifyContent: 'center', borderWidth: StyleSheet.hairlineWidth },
  seatHearts: {
    position: 'absolute',
    top: 4,
    left: 4,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    paddingHorizontal: 5,
    borderRadius: Radii.pill,
    backgroundColor: CameraColors.scrim,
  },
  seatText: { ...Typography.micro, color: CameraColors.onStage },
  seatName: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 6,
    paddingVertical: 3,
    backgroundColor: CameraColors.scrim,
  },

  lower: { flexDirection: 'row', alignItems: 'flex-end', paddingHorizontal: Spacing.md, gap: Spacing.md },
  comments: { flex: 1, maxHeight: 300, justifyContent: 'flex-end', overflow: 'hidden' },
  rail: { gap: Spacing.sm, alignItems: 'center' },
  // The board needs the height: the last few comments, and the buttons in a
  // block of two by two beside them.
  commentsGame: { height: 100, maxHeight: 100 },
  gone: { display: 'none' },
  railGame: { flexDirection: 'row', flexWrap: 'wrap', width: 44 * 2 + Spacing.sm, justifyContent: 'flex-end' },

  bottomBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.md,
    paddingTop: Spacing.md,
    paddingBottom: Spacing.sm,
  },
  field: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    height: 44,
    paddingRight: 5,
    borderRadius: Radii.pill,
    borderWidth: StyleSheet.hairlineWidth,
  },
  input: { ...Typography.callout, flex: 1, height: '100%', paddingHorizontal: Spacing.lg, paddingVertical: 0 },
  hearts: { position: 'absolute', right: 0, bottom: 56 },
});
