import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import {
  AudioSession,
  RoomContext,
  VideoTrack,
  useLocalParticipant,
  useParticipants,
  useTracks,
} from '@livekit/react-native';
import { Track, type LocalVideoTrack, type Room } from 'livekit-client';
import { isTrackReference, type TrackReferenceOrPlaceholder } from '@livekit/react-native';
import { useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { ActivityIndicator, Platform, Pressable, StyleSheet, useWindowDimensions, View, type LayoutChangeEvent } from 'react-native';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { OnAirPanel, useOnAirPanel } from '@/components/lens/on-air-panel';
import {
  CallFace,
  ControlDock,
  PictureInPicture,
  RoundControl,
  type Corner,
} from '@/components/call/call-ui';
import { GroupStage } from '@/components/call/group-stage';
import { SharedScreen, ShareScreenButton } from '@/components/call/shared-screen';
import { LiveBackdrop, LiveGround, Shade, useLiveLook } from '@/components/live/live-parts';
import { playError } from '@/components/play/consent';
import { GamesButton, GamesFromBelow } from '@/components/play/games-button';
import { PlaceTable } from '@/components/play/place-table';
import { PlaceGround, useTable } from '@/components/play/table-theme';
import { PeoplePicker, type PickablePerson } from '@/components/ui/people-picker';
import { Text } from '@/components/ui/text';
import { CameraColors, Palette, Radii, Spacing, Typography } from '@/constants/theme';
import {
  beginCall,
  endCall,
  formatCallDuration,
  patchCall,
  useActiveCall,
  useCallSeconds,
  type CallMode,
} from '@/data/active-call';
import { inviteToCall } from '@/data/api/calls';
import { dockSizes } from '@/data/call-grid';
import { useChat } from '@/data/chat-store';
import { useGroup } from '@/data/group-store';
import { cancelRing, dismissIncoming, endCallEverywhere } from '@/data/incoming-call';
import { getCallSecurityState } from '@/data/call-security';
import { canShareScreen, screenToShow } from '@/data/screen-share';
import { iosWindow } from '@/data/call-window';
import { callKeyFingerprint } from '@/data/crypto/call-key';
import { appAlert } from '@/data/dialog-store';
import { isTableGame } from '@/data/play-list';
import { useRoomFaces } from '@/data/play-media';
import { gameAt, startPlace, usePlace } from '@/data/play-place';
import { buildToOpen } from '@/data/web-games/table-game';
import type { GameKind } from '@/data/play-theme';
import { useProfile } from '@/data/profile-store';
import { showToast } from '@/data/toast-store';
import { useGamesWish } from '@/hooks/use-games-wish';
import { useTheme } from '@/hooks/use-theme';
import { appleSession, outputFor, pressSpeaker, wornOf } from '@/data/call-output';
import { t } from '@/i18n';

/**
 * The screen of a call.
 *
 * Only a view of it. The call itself runs in the root layout (see
 * components/call/call-runner.tsx), so going back or leaving the app keeps it
 * going, with the green bar as the way back.
 */
export default function CallScreen() {
  const { id, mode, incoming, games } = useLocalSearchParams<{
    id: string;
    mode?: string;
    incoming?: string;
    /** Came here from the chat's GAMES corner, to choose a game. */
    games?: string;
  }>();
  const callMode: CallMode = mode === 'video' ? 'video' : 'voice';
  const { colors, isDark } = useTheme();
  const active = useActiveCall();
  const call = active?.chatId === id ? active : null;

  useEffect(() => {
    if (!id) return;
    // Opened by answering the ring notification (or the in-app screen): the
    // phone must stop ringing, here and on the lock screen.
    if (incoming === '1') {
      dismissIncoming();
      cancelRing(id);
    }
    beginCall({ chatId: id, mode: callMode, incoming: incoming === '1' });
    patchCall(id, { onScreen: true });
    return () => patchCall(id, { onScreen: false });
  }, [id, callMode, incoming]);

  // The call ended while this screen was showing.
  const seen = useRef(false);
  useEffect(() => {
    if (call) seen.current = true;
    else if (seen.current) {
      // An iPhone that answered through CallKit has the call on the system's
      // list until it is told it is over.
      if (id) endCallEverywhere(id);
      leaveCallScreen();
    }
  }, [call, id]);

  if (call?.failure) {
    return (
      <SafeAreaView style={[styles.screen, { backgroundColor: colors.background }]}>
        <LiveBackdrop />
        <StatusBar style={isDark ? 'light' : 'dark'} />
        <View style={styles.center}>
          <Ionicons name="cloud-offline-outline" size={44} color={colors.textMuted} />
          <Text style={[styles.status, { color: colors.text }]}>{call.failure}</Text>
          <Pressable onPress={endCall} hitSlop={10}>
            <Text style={[styles.link, { color: colors.primary }]}>{t('common.close')}</Text>
          </Pressable>
        </View>
      </SafeAreaView>
    );
  }

  if (!call?.room) {
    return (
      <SafeAreaView style={[styles.screen, { backgroundColor: colors.background }]}>
        <LiveBackdrop />
        <StatusBar style={isDark ? 'light' : 'dark'} />
        <View style={styles.center}>
          <ActivityIndicator color={colors.primary} size="large" />
          <Text style={[styles.status, { color: colors.textSecondary }]}>
            {t('call.connecting')}
          </Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <RoomContext.Provider value={call.room as Room}>
      <CallStage
        chatId={id!}
        mode={call.mode}
        e2eeKey={call.e2eeKey}
        securing={call.securing}
        isGroup={call.isGroup}
        title={call.peerName}
        connectedAt={call.connectedAt}
        waiting={call.waiting}
        speakerOn={call.speaker}
        speakerAsked={call.speakerAsked}
        askedForGames={games === '1'}
        onDropE2EE={() => patchCall(id!, { e2eeKey: null })}
      />
    </RoomContext.Provider>
  );
}

function leaveCallScreen() {
  if (router.canGoBack()) router.back();
  else router.replace('/(tabs)');
}

/**
 * Everything inside the room.
 *
 * Split out because the LiveKit hooks only work under the provider — the
 * outer component cannot see participants or tracks at all.
 */
function CallStage({
  chatId,
  mode,
  e2eeKey,
  securing,
  isGroup,
  title,
  connectedAt,
  waiting,
  speakerOn,
  speakerAsked,
  askedForGames,
  onDropE2EE,
}: {
  chatId: string;
  mode: CallMode;
  e2eeKey: string | null;
  securing: boolean;
  isGroup: boolean;
  title: string;
  connectedAt: number | null;
  waiting: boolean;
  speakerOn: boolean;
  speakerAsked: boolean;
  askedForGames: boolean;
  /**
   * Give up the derived media key.
   *
   * Required before a third person can hear anything: the key comes from a
   * session between two people, and nobody else has a share in it.
   */
  onDropE2EE: () => void;
}) {
  const room = useContext(RoomContext);
  const participants = useParticipants();
  const table = useTable();
  const profile = useProfile();
  const chat = useChat(chatId);
  const group = useGroup(isGroup ? chatId : undefined);
  const { localParticipant, isMicrophoneEnabled, isCameraEnabled, isScreenShareEnabled } = useLocalParticipant();

  const tracks = useTracks(
    [
      { source: Track.Source.Camera, withPlaceholder: true },
      { source: Track.Source.ScreenShare, withPlaceholder: false },
    ],
    { onlySubscribed: false },
  );

  const others = participants.filter((p) => p.identity !== localParticipant.identity);
  const photoOf = (identity: string): string | undefined => {
    if (identity === localParticipant.identity) return profile.avatarUri || undefined;
    if (!isGroup && identity === chat?.peer_user_id) return chat.avatar_url || undefined;
    return group?.members.find((m) => m.id === identity)?.avatarUri || undefined;
  };

  const seconds = useCallSeconds(connectedAt);
  const connected = !!connectedAt;
  const [adding, setAdding] = useState(false);

  // Maka, chess and the others: for everyone in the call, over its own video.
  const [picking, setPicking] = useState(false);
  const gamesButton = useRef<View>(null);
  const faces = useRoomFaces(room);
  const rivals = others.map((p) => ({ id: p.identity, name: p.name || p.identity, avatar: photoOf(p.identity) }));
  const pickGame = (game: GameKind) => {
    if (!isTableGame(game)) return;
    setPicking(false);
    void startPlace('call', chatId, game, { rivals }).catch((e) => showToast(playError(e), 'error'));
  };

  // Looks: who fills the screen, where the small picture rests, whether the
  // controls are showing, and the speaker and lens choices.
  const [swapped, setSwapped] = useState(false);
  const [corner, setCorner] = useState<Corner>('br');
  const [area, setArea] = useState({ w: 0, h: 0 });
  const [chrome, setChrome] = useState(true);
  const place = usePlace('call', chatId);
  const inGame = !!gameAt(place);
  const choosing = picking && !inGame;
  const dock = dockSizes(useWindowDimensions().width);
  const canChoose = connected && others.length > 0 && !inGame;
  useGamesWish({
    asked: askedForGames,
    can: canChoose,
    onTaken: () => router.setParams({ games: undefined }),
    onGrant: () => setPicking(true),
  });
  const [facing, setFacing] = useState<'user' | 'environment'>('user');

  /**
   * Turn the camera on or off mid-call.
   *
   * A voice call starts without a video track at all, so turning the camera on
   * has to create and publish one — and that asks for a permission the call
   * never requested. It fails silently otherwise: the button flips back and
   * nothing explains why, which reads as the feature being broken rather than
   * as a permission being missing.
   */
  const toggleCamera = async () => {
    try {
      await localParticipant.setCameraEnabled(!isCameraEnabled);
    } catch (err) {
      appAlert(
        t('call.camera_failed_title'),
        err instanceof Error && /permission|denied/i.test(err.message)
          ? t('call.camera_permission')
          : t('call.camera_failed_body'),
      );
    }
  };

  // useTracks hands back placeholders for participants who have not published
  // yet. They have no publication, so they cannot be drawn as video: they
  // become an avatar tile instead of a blank rectangle.
  const cameraTiles = tracks.filter((tr) => tr.source === Track.Source.Camera);
  const hasVideo = (tr: TrackReferenceOrPlaceholder) =>
    isTrackReference(tr) && tr.publication.kind === Track.Kind.Video && !tr.publication.isMuted;
  const localTile = cameraTiles.find((tr) => tr.participant.isLocal);
  const remoteTiles = cameraTiles.filter((tr) => !tr.participant.isLocal);
  const localVideoOn = !!localTile && hasVideo(localTile);
  const shared = screenToShow(tracks.filter((tr) => tr.source === Track.Source.ScreenShare).filter(isTrackReference));

  const callSecurity = getCallSecurityState(isGroup, e2eeKey, securing);
  useEffect(() => {
    if (!localVideoOn && swapped) setSwapped(false);
  }, [localVideoOn, swapped]);

  const filters = useOnAirPanel();
  const wearing = filters.open && isCameraEnabled;

  // The controls fade away on a video call so the picture gets the screen,
  // and come back on a tap. A voice call keeps them: there is no picture.
  const video = mode === 'video';
  useEffect(() => {
    // A game has its own controls. When it closes, the call's are in view.
    if (inGame) return () => setChrome(true);
    // The list comes out of one of these controls, and goes back to it.
    if (!video || !connected || !chrome || choosing || wearing) return;
    const hide = setTimeout(() => setChrome(false), 5000);
    return () => clearTimeout(hide);
  }, [video, connected, chrome, inGame, choosing, wearing]);
  const showChrome = !video || !connected || chrome;

  // Video calls start on the speaker, voice calls at the ear, as on a phone, and
  // both in the headphones of whoever has them on (data/call-output.ts).
  const [worn, setWorn] = useState(false);
  const route = useCallback(async (speaker: boolean, asked: boolean) => {
    try {
      if (Platform.OS === 'ios') {
        await AudioSession.setAppleAudioConfiguration(appleSession(speaker));
        await AudioSession.selectAudioOutput(speaker && asked ? 'force_speaker' : 'default');
        return;
      }
      const outputs = await AudioSession.getAudioOutputs();
      setWorn(!!wornOf(outputs));
      const pick = outputFor(outputs, speaker, asked);
      if (pick) await AudioSession.selectAudioOutput(pick);
    } catch {
      // No routing control on this device: the call keeps its default.
    }
  }, []);
  // Said again once somebody is heard: the library sets the iPhone's audio its own
  // way when the first sound begins.
  useEffect(() => {
    void route(speakerOn, speakerAsked);
  }, [route, speakerOn, speakerAsked, connected]);

  const toggleSpeaker = async () => {
    // They may have been put on since the call began.
    const now = Platform.OS === 'android' ? !!wornOf(await AudioSession.getAudioOutputs().catch(() => [])) : false;
    const { speaker, asked } = pressSpeaker({ speaker: speakerOn, asked: speakerAsked }, now);
    patchCall(chatId, { speaker, speakerAsked: asked });
  };
  /** Heard by the room, and not in somebody's ears. */
  const aloud = speakerOn && (speakerAsked || !worn);

  const flipCamera = async () => {
    const next = facing === 'user' ? 'environment' : 'user';
    try {
      const pub = localParticipant.getTrackPublication(Track.Source.Camera);
      await (pub?.track as LocalVideoTrack | undefined)?.restartTrack({ facingMode: next });
      setFacing(next);
    } catch {
      appAlert(t('call.camera_failed_title'), t('call.camera_failed_body'));
    }
  };

  const toggleScreen = async () => {
    try {
      await localParticipant.setScreenShareEnabled(!isScreenShareEnabled);
    } catch {
      appAlert(t('live.screen_failed_title'), t('live.screen_failed_body'));
    }
  };

  const onStageLayout = (e: LayoutChangeEvent) =>
    setArea({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height });

  const inviteMore = async (people: PickablePerson[]) => {
    if (people.length === 0) return;

    // The cost of a third person, stated before it is paid.
    //
    // The media key is derived from the session between two people. A third
    // has no share in it and would hear silence — and dropping the key means
    // the SFU could read the streams, which is exactly what the key exists to
    // prevent. Doing that quietly, with the lock still showing, would be the
    // worst of the options.
    // A group gives its key to whoever comes.
    if (e2eeKey && !isGroup) {
      appAlert(t('call.drop_e2ee_title'), t('call.drop_e2ee_body'), [
        { text: t('common.cancel'), style: 'cancel' },
        {
          text: t('call.drop_e2ee_confirm'),
          style: 'destructive',
          onPress: () => {
            onDropE2EE();
            void doInvite(people);
          },
        },
      ]);
      return;
    }
    void doInvite(people);
  };

  const doInvite = async (people: PickablePerson[]) => {
    try {
      // The call's guest list, not the chat's. A one-to-one conversation stays
      // one-to-one; only the room grows.
      await inviteToCall(chatId, people.map((p) => p.id));
    } catch {
      appAlert(t('chats.action_failed_title'), t('call.invite_failed'));
    }
  };

  const peerName =
    others.length === 0
      ? ((!connected || waiting) && !isGroup && (title || chat?.title)) || t('call.waiting_for_others')
      : others.length === 1
        ? others[0].name || others[0].identity
        : t('call.participants', { count: others.length + 1 });
  const status = waiting
    ? t('call.reconnecting')
    : connected
    ? formatCallDuration(seconds)
    : room?.state === 'connected'
      ? mode === 'video'
        ? t('call.ringing')
        : t('call.calling')
      : t('call.connecting');

  // One person is the big picture. With one other person and the camera on,
  // you are the small picture and a tap swaps the two.
  const one = remoteTiles.length === 1;
  const mainTile = one ? (swapped && localVideoOn ? localTile : remoteTiles[0]) : undefined;
  const pipTile = one && localVideoOn ? (swapped ? remoteTiles[0] : localTile) : undefined;
  const grid = video && remoteTiles.length > 1;
  const peerSpeaking = !!others[0]?.isSpeaking;
  // Known once the room exists: before that, no key only means not asked yet.
  const warnUnencrypted = !!room && callSecurity !== 'encrypted' && callSecurity !== 'securing';
  const headerH = warnUnencrypted ? 150 : 96;
  // A camera filling the screen, whoever's: white on a shade. Otherwise the
  // call is a screen of the app, on the theme's ground.
  const mainVideo = !!mainTile && hasVideo(mainTile);
  const callingVideo = !one && video && localVideoOn;
  const picture = grid || mainVideo || callingVideo;
  const look = useLiveLook(picture);
  const reserve = { top: headerH, bottom: showChrome ? 150 : 24 };

  const controls = (
    <>
      <RoundControl
        icon={aloud ? 'volume-high' : 'volume-medium'}
        active={aloud}
        label={t('call.speaker')}
        onPress={() => void toggleSpeaker()}
      />
      <RoundControl
        icon={isCameraEnabled ? 'videocam' : 'videocam-off'}
        active={!isCameraEnabled}
        label={t('call.camera')}
        onPress={() => void toggleCamera()}
      />
      <RoundControl
        icon={isMicrophoneEnabled ? 'mic' : 'mic-off'}
        active={!isMicrophoneEnabled}
        label={t('call.mute')}
        onPress={() => void localParticipant.setMicrophoneEnabled(!isMicrophoneEnabled)}
      />
      {canChoose ? (
        <GamesButton ref={gamesButton} size={dock.games} expanded={choosing} onPress={() => setPicking(true)} />
      ) : null}
      {isCameraEnabled && !inGame ? <RoundControl icon="color-filter" active={wearing} label={t('lens.title')} onPress={filters.toggle} /> : null}
      {isCameraEnabled ? (
        <RoundControl icon="camera-reverse" label={t('call.flip_camera')} onPress={() => void flipCamera()} />
      ) : null}
      <RoundControl icon="call" label={t('call.hang_up')} danger onPress={endCall} />
    </>
  );

  // A group's notice sits on the theme's ground, over the tiles.
  const plain = useLiveLook(false);
  const noticeInk = isGroup || others.length > 1 ? plain : look;
  const noticeIn = (ink: { text: string; soft: string }) =>
    warnUnencrypted ? (
      <View style={styles.e2eeWarning} accessibilityRole="alert" accessibilityLiveRegion="polite">
        <Ionicons name="warning-outline" size={16} color={Palette.semantic.warning} />
        <View style={styles.e2eeWarningCopy}>
          <Text style={[styles.e2eeWarningTitle, { color: ink.text }]}>
            {callSecurity === 'group-unencrypted'
              ? t('call.group_not_e2ee_title')
              : t('call.not_e2ee_title')}
          </Text>
          <Text style={[styles.e2eeWarningBody, { color: ink.soft }]}>{t('call.not_e2ee_body')}</Text>
        </View>
      </View>
    ) : null;
  const securityNotice = noticeIn(noticeInk);

  // Who shares keeps the way to stop in sight, whatever the controls are doing.
  const shareButton =
    canShareScreen({ os: Platform.OS, mode, connected }) && (showChrome || isScreenShareEnabled) ? (
      <ShareScreenButton sharing={isScreenShareEnabled} onPress={() => void toggleScreen()} />
    ) : null;

  const sheets = (
    <>
    <GamesFromBelow
      visible={choosing}
      button={gamesButton}
      people={participants.length}
      place="call"
      onPick={pickGame}
      onClose={() => setPicking(false)}
      onPage={(game) => {
        setPicking(false);
        void startPlace('call', chatId, `web:${game.id}`, { build: buildToOpen(game), seats: game.seats, rivals }).catch((e) => showToast(playError(e), 'error'));
      }}
    />
    <PeoplePicker
      visible={adding}
      title={t('call.add_people')}
      confirmLabel={t('common.done')}
      excludeIds={participants.map((p) => p.identity)}
      onClose={() => setAdding(false)}
      onConfirm={(people) => void inviteMore(people)}
    />
    </>
  );

  // A game turns the call into its table: the same people, the same controls,
  // the board between them.
  if (place && gameAt(place)) {
    const safe = callSecurity === 'encrypted' && !!e2eeKey;
    const soon = callSecurity === 'securing';
    return (
      <Under sheets={sheets} covered={choosing}>
      <SafeAreaView style={styles.screen} edges={['top', 'bottom']}>
        <StatusBar style={table.dark ? 'light' : 'dark'} />
        <PlaceGround />
        <View style={styles.gameHeader}>
          <Pressable
            onPress={leaveCallScreen}
            hitSlop={10}
            style={[styles.gameHeaderBtn, { backgroundColor: table.pane }]}
            accessibilityRole="button"
            accessibilityLabel={t('call.minimize')}
          >
            <Ionicons name="contract-outline" size={20} color={table.text} />
          </Pressable>
          <Pressable
            style={styles.headerText}
            onPress={() =>
              safe
                ? appAlert(t('call.encrypted'), callKeyFingerprint(e2eeKey))
                : soon
                ? appAlert(t('call.securing'), t('call.securing_body'))
                : appAlert(
                    t(callSecurity === 'group-unencrypted' ? 'call.group_not_e2ee_title' : 'call.not_e2ee_title'),
                    t('call.not_e2ee_body'),
                  )
            }
            accessibilityRole="button"
          >
            <Text style={[styles.gamePeer, { color: table.text }]} numberOfLines={1}>{(isGroup && title) || peerName}</Text>
            <View style={styles.gameStatus}>
              <Text style={[styles.gameTimer, { color: table.soft }]}>{status}</Text>
              <Ionicons
                name={safe || soon ? 'lock-closed' : 'warning-outline'}
                size={12}
                color={safe || soon ? table.soft : Palette.semantic.warning}
              />
              {safe ? null : (
                <Text style={[styles.gameTimer, { color: table.soft, flexShrink: 1 }]} numberOfLines={1}>
                  {t(soon ? 'call.securing' : callSecurity === 'group-unencrypted' ? 'call.group_not_e2ee_title' : 'call.not_e2ee_title')}
                </Text>
              )}
            </View>
          </Pressable>
          <Pressable
            onPress={() => setAdding(true)}
            hitSlop={10}
            style={[styles.gameHeaderBtn, { backgroundColor: table.pane }]}
            accessibilityRole="button"
            accessibilityLabel={t('call.add_people')}
          >
            <Ionicons name="person-add" size={18} color={table.text} />
          </Pressable>
        </View>
        <PlaceTable place={place} me={localParticipant.identity} media={faces} room={room} onMyFace={() => void toggleCamera()} />
        {/* A game may open while the screen is shared: the way to stop stays. */}
        {isScreenShareEnabled ? shareButton : null}
        <ControlDock style={styles.gamePanel}>{controls}</ControlDock>
      </SafeAreaView>
      </Under>
    );
  }

  // A shared screen is all there is of the call, one to one or in a group.
  if (shared) {
    return (
      <Under sheets={sheets} covered={choosing}>
        <SharedScreen
          screen={shared}
          status={status}
          chrome={showChrome}
          notice={noticeIn({ text: CameraColors.onStage, soft: CameraColors.onStageMuted })}
          panel={wearing ? <OnAirPanel onClose={filters.close} /> : null}
          controls={controls}
          onTap={() => setChrome((v) => !v)}
          onMinimize={leaveCallScreen}
        />
      </Under>
    );
  }

  // More than two people is a room, not a conversation, and gets a tile each.
  if (isGroup || others.length > 1) {
    return (
      <Under sheets={sheets} covered={choosing}>
        <GroupStage
          title={title || peerName}
          status={
            connected
              ? `${t('call.participants', { count: participants.length })} · ${status}`
              : status
          }
          tiles={cameraTiles}
          notice={
            <>
              {securityNotice}
              {shareButton}
            </>
          }
          controls={controls}
          photoOf={photoOf}
          onMinimize={leaveCallScreen}
          onAddPeople={() => setAdding(true)}
        />
      </Under>
    );
  }

  return (
    <Under sheets={sheets} covered={choosing}>
    <LiveGround picture={picture}>
    <View style={styles.screen}>
      <StatusBar style={look.dark ? 'light' : 'dark'} />
      <LiveBackdrop />

      {/* The picture. Everything else floats over it. */}
      <Pressable
        style={StyleSheet.absoluteFill}
        onPress={() => video && connected && setChrome((v) => !v)}
        onLayout={onStageLayout}
        accessibilityLabel={peerName}
      >
        {grid ? (
          <View style={styles.grid}>
            {[...remoteTiles, ...(localVideoOn && localTile ? [localTile] : [])].map((tr) => (
              <View key={tr.participant.identity + tr.source} style={styles.tile}>
                {hasVideo(tr) && isTrackReference(tr) ? (
                  <VideoTrack trackRef={tr} style={StyleSheet.absoluteFillObject} objectFit="cover" />
                ) : (
                  <View style={styles.tileEmpty}>
                    <CallFace
                      person={{ id: tr.participant.identity, name: tr.participant.name || '', uri: photoOf(tr.participant.identity) }}
                      size={72}
                    />
                  </View>
                )}
                <View style={styles.tileName}>
                  {!tr.participant.isMicrophoneEnabled ? (
                    <Ionicons name="mic-off" size={12} color="#FFFFFF" />
                  ) : null}
                  <Text style={styles.tileNameText} numberOfLines={1}>
                    {tr.participant.isLocal ? t('call.you') : tr.participant.name || tr.participant.identity}
                  </Text>
                </View>
              </View>
            ))}
          </View>
        ) : mainTile && mainVideo && isTrackReference(mainTile) ? (
          <VideoTrack trackRef={mainTile} style={StyleSheet.absoluteFillObject} objectFit="cover" iosPIP={mainTile.participant.isLocal ? undefined : iosWindow(mainTile)} />
        ) : callingVideo && localTile && isTrackReference(localTile) ? (
          // Calling: your own camera until the other person answers.
          <VideoTrack trackRef={localTile} style={StyleSheet.absoluteFillObject} objectFit="cover" />
        ) : (
          <View style={styles.center}>
            <CallFace
              person={{
                id: others[0]?.identity ?? chat?.peer_user_id,
                name: others[0]?.name || title || peerName,
                uri: chat?.avatar_url,
              }}
              size={184}
              speaking={peerSpeaking}
            />
            {/* The header already says ringing and the time; this adds only
                why there is no picture. */}
            {connected && video ? <Text style={[styles.status, { color: look.soft }]}>{t('call.camera_off_peer')}</Text> : null}
          </View>
        )}
      </Pressable>

      {/* So white text reads over any picture; nothing on the theme's ground. */}
      <Shade edge="top" height={190} />
      {showChrome ? <Shade edge="bottom" height={260} /> : null}

      {pipTile && area.w > 0 ? (
        <PictureInPicture
          area={area}
          reserve={reserve}
          corner={corner}
          onCorner={setCorner}
          onPress={() => setSwapped((v) => !v)}
        >
          {hasVideo(pipTile) && isTrackReference(pipTile) ? (
            <VideoTrack
              trackRef={pipTile}
              style={StyleSheet.absoluteFillObject}
              objectFit="cover"
              mirror={pipTile.participant.isLocal && facing === 'user'}
            />
          ) : (
            <View style={styles.tileEmpty}>
              <CallFace
                person={{ id: pipTile.participant.identity, name: pipTile.participant.name || '', uri: photoOf(pipTile.participant.identity) }}
                size={48}
              />
            </View>
          )}
        </PictureInPicture>
      ) : null}

      <SafeAreaView style={styles.chrome} edges={['top', 'bottom']} pointerEvents="box-none">
        {showChrome ? (
          <Animated.View entering={FadeIn.duration(180)} exiting={FadeOut.duration(180)} style={styles.header}>
            <Pressable
              onPress={leaveCallScreen}
              hitSlop={10}
              style={[styles.headerBtn, { backgroundColor: look.chip, borderColor: look.line }]}
              accessibilityRole="button"
              accessibilityLabel={t('call.minimize')}
            >
              <Ionicons name="contract-outline" size={22} color={look.text} />
            </Pressable>
            <View style={styles.headerText}>
              <Text style={[styles.peerName, { color: look.text }]} numberOfLines={1}>
                {peerName}
              </Text>
              {/* Three states, not two. "Connecting" is reaching the SFU;
                  "calling" is being there alone while the other phone
                  rings. Collapsing them told the caller they were in a call
                  nobody had answered. */}
              <Text style={[styles.timer, { color: look.soft }]}>{status}</Text>
              {callSecurity === 'encrypted' && e2eeKey ? (
                // Shown, not assumed. The fingerprint comes from the same key
                // on both phones, so two people reading it to each other is a
                // check the server cannot fake.
                <Pressable
                  onPress={() => appAlert(t('call.encrypted'), callKeyFingerprint(e2eeKey))}
                  style={styles.lockRow}
                  accessibilityRole="button"
                  accessibilityLabel={t('call.encrypted')}
                >
                  <Ionicons name="lock-closed" size={11} color={look.soft} />
                  <Text style={[styles.lockText, { color: look.soft }]}>{t('call.encrypted')}</Text>
                </Pressable>
              ) : null}
            </View>
            <Pressable
              onPress={() => setAdding(true)}
              hitSlop={10}
              style={[styles.headerBtn, { backgroundColor: look.chip, borderColor: look.line }]}
              accessibilityRole="button"
              accessibilityLabel={t('call.add_people')}
            >
              <Ionicons name="person-add" size={20} color={look.text} />
            </Pressable>
          </Animated.View>
        ) : (
          <View />
        )}

        {showChrome ? securityNotice : null}

        <View style={{ flex: 1 }} pointerEvents="none" />

        {shareButton}

        {showChrome ? (
          <Animated.View entering={FadeIn.duration(180)} exiting={FadeOut.duration(180)}>
            {wearing ? <OnAirPanel onClose={filters.close} /> : null}
            <ControlDock>{controls}</ControlDock>
          </Animated.View>
        ) : null}
      </SafeAreaView>
    </View>
    </LiveGround>
    </Under>
  );
}

/**
 * The call in any of its looks, under what opens over it. The sheets keep their
 * place when the look changes, so the cloth finishes coming down over the table
 * it has just opened. Covered, the call is nothing to a screen reader.
 */
function Under({ sheets, covered, children }: { sheets: ReactNode; covered: boolean; children: ReactNode }) {
  return (
    <>
      <View style={styles.screen} accessibilityElementsHidden={covered} importantForAccessibility={covered ? 'no-hide-descendants' : 'auto'}>
        {children}
      </View>
      {sheets}
    </>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: Spacing.md },
  chrome: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.md,
    gap: Spacing.md,
  },
  headerText: { flex: 1, gap: 2, alignItems: 'center' },
  gameHeader: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, height: 48, paddingHorizontal: Spacing.md },
  gameHeaderBtn: { width: 40, height: 40, borderRadius: Radii.pill, alignItems: 'center', justifyContent: 'center' },
  gamePeer: { ...Typography.bodyStrong },
  gameStatus: { flexDirection: 'row', alignItems: 'center', gap: 5, maxWidth: '100%' },
  gameTimer: { ...Typography.micro, fontVariant: ['tabular-nums'] },
  gamePanel: { paddingVertical: Spacing.sm },
  peerName: { ...Typography.h2 },
  timer: { ...Typography.callout, fontVariant: ['tabular-nums'] },
  lockRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 2 },
  lockText: { ...Typography.micro },
  headerBtn: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: StyleSheet.hairlineWidth,
  },
  e2eeWarning: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.sm,
    marginTop: Spacing.sm,
    marginHorizontal: Spacing.lg,
    padding: Spacing.sm,
    borderRadius: Radii.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Palette.semantic.warning,
    backgroundColor: 'rgba(245,158,11,0.16)',
  },
  e2eeWarningCopy: { flex: 1, gap: 2 },
  e2eeWarningTitle: { ...Typography.caption },
  e2eeWarningBody: { ...Typography.micro },
  grid: { flex: 1, flexDirection: 'row', flexWrap: 'wrap', backgroundColor: CameraColors.stage },
  tile: { width: '50%', height: '50%', backgroundColor: CameraColors.stage, overflow: 'hidden' },
  tileEmpty: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: CameraColors.stage },
  tileName: {
    position: 'absolute',
    left: Spacing.sm,
    bottom: Spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 2,
    borderRadius: Radii.pill,
    backgroundColor: CameraColors.scrim,
  },
  tileNameText: { ...Typography.micro, color: CameraColors.onStage },
  status: { ...Typography.body },
  link: { ...Typography.bodyStrong },
});
