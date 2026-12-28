import Ionicons from '@expo/vector-icons/Ionicons';
import { Tips, tipSpot } from '@/components/guide/tips';
import { guideUsed } from '@/data/guide-store';
import {
  RecordingPresets,
  requestRecordingPermissionsAsync,
  useAudioRecorder,
} from 'expo-audio';
import * as Haptics from 'expo-haptics';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import * as ImagePicker from 'expo-image-picker';
import { forwardRef, memo, useCallback, useEffect, useRef, useState } from 'react';
import {
  BackHandler,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View,
} from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  cancelAnimation,
  Easing,
  interpolate,
  interpolateColor,
  ReduceMotion,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useCameraPermission, useMicrophonePermission } from 'react-native-vision-camera';

import { ScreenSafeArea } from '@/components/ui/screen-safe-area';
import { RoundBtn, SideTool, Waveform } from '@/components/camera/camera-ui';
import { EffectChips } from '@/components/camera/effect-chips';
import { EffectStage } from '@/components/camera/effect-stage';
import { PartsBar, PartsRow, SpeedChips, speedName, useReelClock } from '@/components/camera/reel-parts';
import { LiveGround } from '@/components/live/live-parts';
import { LiveSetupForm } from '@/components/live/live-setup-form';
import { LensCamera, type CameraHandle } from '@/components/lens/lens-camera';
import { LensName } from '@/components/lens/lens-name';
import { LensSliders } from '@/components/lens/lens-sliders';
import { LensStill } from '@/components/lens/lens-still';
import { LensStrip } from '@/components/lens/lens-strip';
import { SlideThumb } from '@/components/post/slide-thumb';
import { Text } from '@/components/ui/text';
import { CameraColors, Radii, Spacing, Typography } from '@/constants/theme';
import {
  CAMERA_MODES,
  formatClock,
  fromLibrary,
  libraryRequest,
  offersEffect,
  offersFilter,
  POST_MAX_ITEMS,
  shutterPlan,
  type CameraMode,
  type CapturedItem,
  type StoryTool,
} from '@/data/camera-modes';
import { setAppAudioMode } from '@/data/audio-mode';
import { useHoldCapture } from '@/data/capture-hold';
import { appAlert } from '@/data/dialog-store';
import { rollEffect, type EffectId, type EffectTake } from '@/data/effect-decks';
import { effectDurationMs } from '@/data/effect-motion';
import { engineCannotFilm, isWeak, useEngine } from '@/data/lens/engine';
import { BARE, isBare, type Wear } from '@/data/lens/look';
import { useLooks } from '@/data/lens/wardrobe';
import { WAIT_MS, whoDraws, type Eyes } from '@/data/lens/who-draws';
import { portablePhoto } from '@/data/photo-file';
import { filmSeconds, isReelFull, reelMs, reelOf, type ReelPart, type ReelSpeed } from '@/data/reel-parts';
import { canDrawEffects, canJoinClips } from '@/data/story-render';
import { showToast } from '@/data/toast-store';
import { useLens, useMade } from '@/hooks/use-lens';
import { useLensSwipe } from '@/hooks/use-lens-swipe';
import { getLocale, t } from '@/i18n';
import { CANNOT_FILM, NO_ROOM, type Engine, type Lens } from '@/modules/zwo-lens';

/**
 * The camera: one viewfinder and one shutter for everything the app can make.
 *
 * Post, story, reel and live are modes of this, not screens of their own. The
 * lens stays open while the mode changes, so switching costs nothing, and the
 * layout is the one people already know from Instagram: modes along the
 * bottom, a large shutter above them, the library on its left, the lens flip
 * on its right.
 *
 * It only captures. What was captured is handed up, and the screen decides
 * which composer it goes to.
 */

/** A hold shorter than this still records this long, so the file is playable. */
const MIN_CLIP_MS = 600;
const STILL_EVERY_MS = 6000;

export function CameraCapture({
  active,
  mode,
  onModeChange,
  tray,
  onCapture,
  onLibrary,
  onStoryText,
  onTrayRemove,
  onTrayNext,
  liveTitle,
  initialFilter,
  onClose,
}: {
  /** False while a composer covers the camera: the lens is released. */
  active: boolean;
  mode: CameraMode;
  onModeChange: (mode: CameraMode) => void;
  /** What a post has collected so far. Only shown in post mode. */
  tray: CapturedItem[];
  /** Something came out of the lens or the microphone. */
  onCapture: (item: CapturedItem) => void;
  onLibrary: (items: CapturedItem[]) => void;
  /** A story made of text only: there is nothing to capture. */
  onStoryText: () => void;
  onTrayRemove: (index: number) => void;
  onTrayNext: () => void;
  liveTitle?: string;
  /** The filter it opens with: one that was just brought from the gallery, or made. */
  initialFilter?: string;
  onClose: () => void;
}) {
  const insets = useSafeAreaInsets();
  const { width: W, height: H } = useWindowDimensions();
  const audioRecorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);

  const [tool, setTool] = useState<StoryTool>('camera');
  const [flash, setFlash] = useState(false);
  const [frontCamera, setFrontCamera] = useState(false);
  const [wear, setWear] = useState<Wear>(() => (initialFilter ? { id: initialFilter, controls: [], seed: Math.random() } : BARE));
  /** The row of filters, or the sliders of the one that is on, in the same place. */
  const [filterOpen, setFilterOpen] = useState<'row' | 'controls' | null>(null);
  // The effect on, with what is going to come out already in it. A new one
  // each go, so that nobody films knowing.
  const [take, setTake] = useState<EffectTake | null>(null);
  const [effectOpen, setEffectOpen] = useState(false);
  // The server draws it into the video. Where it cannot, none is offered.
  const [drawsEffects, setDrawsEffects] = useState(false);
  const effectClock = useSharedValue(0);
  // A reel in parts: what is filmed so far, and how fast the next one plays.
  // The server puts them together, and where it cannot a reel is one go.
  const [joins, setJoins] = useState(false);
  const [parts, setParts] = useState<ReelPart[]>([]);
  const [speed, setSpeed] = useState<ReelSpeed>(1);
  const [speedOpen, setSpeedOpen] = useState(false);
  const [dropping, setDropping] = useState(false);
  // How tall the buttons along the bottom are, with whatever is open there.
  const [controls, setControls] = useState(0);
  const [recording, setRecording] = useState(false);
  const [audioRecording, setAudioRecording] = useState(false);
  const [camReady, setCamReady] = useState(false);
  /**
   * This device has no camera at all: not "not yet", but never.
   *
   * Separate from `camReady` because they look identical on screen and mean
   * opposite things: one resolves on its own, the other does not.
   */
  const [noCamera, setNoCamera] = useState(false);
  const noCameraRef = useRef(false);

  const cameraRef = useRef<CameraHandle>(null);
  const stopTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const recordStart = useRef(0);
  /** The recorder is running, as opposed to still being asked to start. */
  const recorderLive = useRef(false);
  const holding = useRef(false);
  const audioStart = useRef(0);

  const { hasPermission: hasCam, requestPermission: askCam } = useCameraPermission();
  const { hasPermission: hasMic, requestPermission: askMic } = useMicrophonePermission();

  const effectMs = take ? effectDurationMs(take.rows.length) : 0;
  // An effect is one take from its first question to its last.
  const inParts = mode === 'reel' && joins && !take;
  const whole = shutterPlan(mode, tool, effectMs / 1000);
  const plan = inParts ? { ...whole, maxSeconds: filmSeconds(parts, speed) } : whole;
  const filterOffered = offersFilter(mode, tool);
  const effectOffered = drawsEffects && offersEffect(mode, tool) && parts.length === 0;
  const busy = recording || audioRecording;
  const engine = useEngine();
  const able = typeof engine === 'object' ? engine : null;
  const [waited, setWaited] = useState(false);
  useEffect(() => {
    if (engine !== 'asking') return;
    const timer = setTimeout(() => setWaited(true), WAIT_MS);
    return () => clearTimeout(timer);
  }, [engine]);
  const [eyes, setEyes] = useState<Eyes>('nobody');
  const should = whoDraws(eyes, { engine: able ? 'able' : engine === 'asking' ? 'asking' : 'none', weak: isWeak(), wanted: !isBare(wear) || filterOpen !== null, busy, waited });
  if (should !== eyes) setEyes(should);
  const lens = useLens(able, wear, () => setWear(BARE));
  const made = useMade(wear);
  // A live of mine still on the air gives up the lens, and does not hear this.
  useHoldCapture('camera', true);
  useHoldCapture('microphone', busy);
  const canHold = plan.hold;

  useEffect(() => {
    setAppAudioMode({ playsInSilentMode: true, allowsRecording: true }).catch(() => {});
    return () => {
      if (stopTimer.current) clearTimeout(stopTimer.current);
    };
  }, []);

  // Where nothing is made with the lens there is nothing for a filter to be on.
  useEffect(() => {
    if (!filterOffered) {
      setWear(BARE);
      setFilterOpen(null);
    }
  }, [filterOffered]);

  /** What the lens sees, for the pictures of the row. Taken again now and then, since a phone in a hand never stays still. */
  const [still, setStill] = useState<string | null>(null);
  const looking = filterOpen === 'row' && active && !busy && camReady;
  useEffect(() => {
    if (!looking) return;
    let on = true;
    const look = () => void cameraRef.current?.still().then((uri) => on && uri && setStill(uri));
    look();
    const timer = setInterval(look, STILL_EVERY_MS);
    return () => {
      on = false;
      clearInterval(timer);
    };
  }, [looking, frontCamera, lens]);
  useEffect(() => {
    let alive = true;
    void canJoinClips().then((yes) => alive && setJoins(yes));
    return () => {
      alive = false;
    };
  }, []);
  useEffect(() => {
    // Its pictures are drawn by Skia, which the app does not have in a browser.
    if (Platform.OS === 'web') return;
    let alive = true;
    void canDrawEffects().then((yes) => alive && setDrawsEffects(yes));
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    if (!effectOffered) {
      setTake(null);
      setEffectOpen(false);
    }
  }, [effectOffered]);

  const chooseEffect = (id: EffectId | null) => {
    // They are for watching oneself find out. Whoever turns the lens round
    // with one on wants it so, and keeps it from one to the next.
    if (id && !take) setFrontCamera(true);
    setTake(id ? rollEffect(id, t, getLocale()) : null);
  };

  // The same function each time: the lens is not drawn again for it.
  const dropEffect = useCallback(() => {
    setTake(null);
    showToast(t('effects.failed'), 'error', 3600);
  }, []);

  /** Back to how it looks before it starts. */
  const restEffect = () => {
    cancelAnimation(effectClock);
    effectClock.value = 0;
  };

  // Nobody touches the screen while it films on its own, and one that goes
  // off takes the camera with it.
  useEffect(() => {
    if (!recording) return;
    void activateKeepAwakeAsync('camera').catch(() => {});
    return () => {
      void Promise.resolve(deactivateKeepAwake('camera')).catch(() => {});
    };
  }, [recording]);

  // The cap timer outlives the recording it was set for unless something
  // clears it, and a leftover one fires into the next recording.
  const clearStopTimer = () => {
    if (stopTimer.current) clearTimeout(stopTimer.current);
    stopTimer.current = null;
  };

  const pickFromLibrary = async () => {
    const request = libraryRequest(mode, tray.length);
    if (request.limit === 0) {
      appAlert(t('camera.post_full_title'), t('camera.post_full_body', { max: POST_MAX_ITEMS }));
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: request.mediaTypes,
      quality: 0.9,
      videoMaxDuration: request.videoMaxSeconds,
      allowsMultipleSelection: request.limit > 1,
      selectionLimit: request.limit,
      orderedSelection: true,
    });
    if (result.canceled || result.assets.length === 0) return;
    const picked = await Promise.all(result.assets.slice(0, request.limit).map((a) => portablePhoto(fromLibrary(a))));
    // The filter that is on goes with them, as it does with a photo that is taken.
    const wears = (item: CapturedItem) => filterOffered && !isBare(wear) && (item.kind === 'image' || able !== null);
    onLibrary(picked.map((item) => (wears(item) ? { ...item, wear: { ...wear, seed: Math.random() } } : item)));
  };

  const waitForCameraHandle = async (
    previousHandle?: CameraHandle | null,
  ): Promise<CameraHandle | null> => {
    // Granting permission schedules the native camera tree for the next
    // render. Give that render a bounded chance to publish its ref instead of
    // treating the first shutter tap as a capture failure.
    for (let attempt = 0; attempt < 20; attempt += 1) {
      const handle = cameraRef.current;
      if (handle && (!previousHandle || handle !== previousHandle)) return handle;
      await new Promise<void>((resolve) => setTimeout(resolve, 50));
    }
    return cameraRef.current;
  };

  /**
   * The lens, ready to capture, or null when this tap ended up somewhere else
   * (the library, or an alert).
   *
   * Permission is asked here rather than on mount: someone who opens the
   * camera to type a text story should not be met with a camera prompt.
   */
  const readyLens = async (wantsVideo: boolean): Promise<CameraHandle | null> => {
    let cameraGranted = hasCam;
    const handleBeforeMicRequest = cameraRef.current;
    if (!cameraGranted) {
      cameraGranted = await askCam();
      if (!cameraGranted) {
        await pickFromLibrary();
        return null;
      }
    }
    let microphoneGranted = hasMic;
    if (wantsVideo && !microphoneGranted) {
      // A silent video is worth more than no video, so a refused microphone
      // does not stop the recording: it records without sound.
      microphoneGranted = await askMic();
    }

    // No camera on this hardware: the shutter opens the library instead of
    // reporting a capture failure. There is nothing to retry, and the library
    // is the way anything gets made on a device like this.
    if (noCameraRef.current) {
      await pickFromLibrary();
      return null;
    }

    let cam = cameraRef.current ?? (await waitForCameraHandle());
    if (!cam) {
      appAlert(t('stories.capture_failed_title'), t('stories.camera_not_ready'));
      return null;
    }
    // Permission hooks update on the next render. If this capture granted the
    // microphone, wait for the camera ref backed by the new audio-enabled
    // output before starting the recorder.
    if (wantsVideo && microphoneGranted && !hasMic) {
      cam = (await waitForCameraHandle(handleBeforeMicRequest)) ?? cam;
    }
    return cam;
  };

  const takePhoto = async () => {
    const cam = await readyLens(false);
    if (!cam) return;
    try {
      const uri = await cam.takePhoto();
      if (uri) {
        onCapture({ uri, kind: 'image', ...(isBare(wear) ? {} : { wear }) });
        // The next one has its light and its grain somewhere else.
        setWear((w) => (isBare(w) ? w : { ...w, seed: Math.random() }));
      } else if (noCameraRef.current) await pickFromLibrary();
      else appAlert(t('stories.capture_failed_title'), t('stories.camera_not_ready'));
    } catch {
      appAlert(t('stories.capture_failed_title'), t('stories.capture_failed_body'));
    }
  };

  const stopVideo = async () => {
    clearStopTimer();
    // Released before the recorder got going: let it run long enough to
    // produce a file that plays, then stop.
    const ranFor = Date.now() - recordStart.current;
    if (ranFor < MIN_CLIP_MS) {
      await new Promise<void>((resolve) => setTimeout(resolve, MIN_CLIP_MS - ranFor));
    }
    recorderLive.current = false;
    try {
      await cameraRef.current?.stopRecording();
    } catch {
      // It ended a moment ago, by itself, and whoever filmed it says how.
    }
  };

  const startVideo = async () => {
    if (recording) return;
    if (inParts && isReelFull(parts)) return onCapture(reelOf(parts));
    setDropping(false);
    const cam = await readyLens(true);
    if (!cam) return;
    const boomerang = mode === 'story' && tool === 'boomerang';
    setRecording(true);
    recordStart.current = Date.now();
    let ended = false;
    const over = () => {
      ended = true;
      clearStopTimer();
      recorderLive.current = false;
      setRecording(false);
      restEffect();
      // What came out of this one was seen: the next go has another.
      if (take) chooseEffect(take.id);
    };
    // On a phone that puts filters on photos only, it is said before it is filmed and not when it is too late.
    if (!able && !isBare(wear) && Platform.OS !== 'web') showToast(t('lens.no_video'), 'info', 3600);
    try {
      await cam.startRecording({
        done: ({ uri, durationMs, width, height, worn, full }) => {
          over();
          if (full) showToast(t('camera.room_over'), 'info', 4000);
          if (inParts) {
            const all = [
              ...parts,
              { uri, durationMs: durationMs ?? Date.now() - recordStart.current, speed, width, height, ...(worn || isBare(wear) || !able ? {} : { wear }) },
            ];
            setParts(all);
            // The minute is over, and there is nothing left to do here.
            if (isReelFull(all)) onCapture(reelOf(all));
            return;
          }
          onCapture({
            uri,
            kind: 'video',
            durationMs: durationMs ?? Date.now() - recordStart.current,
            width,
            height,
            boomerang,
            // Cut before its end, it has as much of the effect as there is of the video.
            effect: take ?? undefined,
            ...(worn || isBare(wear) || !able ? {} : { wear }),
          });
        },
        lost: (why) => {
          over();
          appAlert(t('stories.capture_failed_title'), t(why === 'full' ? 'camera.no_room' : 'stories.capture_failed_body'));
        },
      });
      if (ended) return;
      recorderLive.current = true;
      recordStart.current = Date.now();
      // It starts with the file, and is drawn into it from the same moment.
      if (take) {
        effectClock.value = withTiming(effectMs, { duration: effectMs, easing: Easing.linear, reduceMotion: ReduceMotion.Never });
      }
      // The cap is ours to enforce: the recorder runs until told to stop, so
      // a mode that promises three seconds has to hold itself to it.
      stopTimer.current = setTimeout(() => {
        void stopVideo();
      }, plan.maxSeconds * 1000);
      // The finger left while permission or the recorder was still starting.
      if (canHold && !holding.current && plan.tap === 'photo') void stopVideo();
    } catch (e) {
      over();
      const { code } = e as { code?: string };
      // The plain camera takes over, and the next touch films.
      if (code === CANNOT_FILM) engineCannotFilm();
      appAlert(t('stories.capture_failed_title'), t(code === NO_ROOM ? 'camera.no_room' : 'stories.capture_failed_body'));
    }
  };

  const stopVoice = async () => {
    clearStopTimer();
    setAudioRecording(false);
    try {
      await audioRecorder.stop();
      const uri = audioRecorder.uri;
      const durationMs = Math.max(1000, Date.now() - audioStart.current);
      if (uri) onCapture({ uri, kind: 'audio', durationMs });
    } catch {
      // A cancelled recording has nothing to hand over.
    }
  };

  const startVoice = async () => {
    const perm = await requestRecordingPermissionsAsync();
    if (!perm.granted) {
      appAlert(t('stories.voice_mode'), t('camera.mic_needed'));
      return;
    }
    try {
      await audioRecorder.prepareToRecordAsync();
      audioRecorder.record();
      audioStart.current = Date.now();
      setAudioRecording(true);
      stopTimer.current = setTimeout(() => {
        void stopVoice();
      }, plan.maxSeconds * 1000);
    } catch {
      setAudioRecording(false);
    }
  };

  const onShutterTap = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    if (plan.tap === 'voice') {
      void (audioRecording ? stopVoice() : startVoice());
    } else if (recording) {
      void stopVideo();
    } else if (plan.tap === 'record') {
      void startVideo();
    } else if (plan.tap === 'photo') {
      void takePhoto();
    }
  };

  const onShutterHold = () => {
    if (!canHold || recording) return;
    holding.current = true;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    void startVideo();
  };

  const onShutterRelease = () => {
    if (!holding.current) return;
    holding.current = false;
    if (recorderLive.current) void stopVideo();
  };

  const chooseTool = (next: StoryTool) => {
    Haptics.selectionAsync();
    if (next === 'text') {
      onStoryText();
      return;
    }
    // Tapping the tool that is on turns it off again.
    setTool((current) => (current === next ? 'camera' : next));
  };

  const close = () => {
    if (audioRecording) void stopVoice();
    else if (recording) void stopVideo();
    else if (parts.length > 0) askToLeave();
    else onClose();
  };
  const askToLeave = useCallback(
    () =>
      appAlert(t('camera.leave_parts_title'), t('camera.leave_parts_body'), [
        { text: t('common.cancel'), style: 'cancel' },
        { text: t('camera.leave_parts'), style: 'destructive', onPress: onClose },
      ]),
    [onClose],
  );
  const holdsParts = active && parts.length > 0;
  useEffect(() => {
    if (!holdsParts) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      askToLeave();
      return true;
    });
    return () => sub.remove();
  }, [holdsParts, askToLeave]);

  // The 4:5 frame a post is shown in. Outside it is dimmed, so what is
  // framed is what the grid and the viewer will crop to.
  const frameHeight = (W * 5) / 4;
  const maskHeight = Math.max(0, (H - frameHeight) / 2);
  const showLens = plan.usesLens && hasCam;
  const hint = busy
    ? null
    : take
      ? t('effects.hint', { seconds: Math.round(plan.maxSeconds) })
      : inParts
        ? t('camera.hint_parts', { seconds: whole.maxSeconds })
      : shutterHint(mode, tool, canHold);

  return (
    <View style={styles.root}>
      <View style={styles.feed}>
        {/*
          Not mounted for a voice story: there is nothing to look at, and
          holding the camera open would spend battery and keep the lens busy
          for a recording that only wants the microphone.
        */}
        {showLens ? (
          <Viewfinder
            ref={cameraRef}
            frontCamera={frontCamera}
            asking={eyes === 'nobody'}
            engine={eyes === 'ours' ? able : null}
            lens={eyes === 'ours' ? lens : null}
            wear={wear}
            onWear={setWear}
            canWear={filterOffered}
            take={take}
            clock={effectClock}
            // Until it records, it ends above the buttons.
            effectEnd={busy ? 1 : Math.max(0, 1 - (controls + Spacing.sm) / H)}
            onEffectFail={dropEffect}
            micGranted={!!hasMic}
            flash={flash}
            active={active}
            onReady={() => setCamReady(true)}
            onDeviceAvailability={(available) => {
              noCameraRef.current = !available;
              setNoCamera(!available);
            }}
          />
        ) : null}

        {!plan.usesLens ? (
          <View style={styles.voice}>
            <View style={[styles.voiceOrb, audioRecording && styles.voiceOrbLive]}>
              <Ionicons name="mic" size={40} color={CameraColors.onStage} />
            </View>
            <Text style={styles.voiceText}>
              {audioRecording ? t('stories.recording_audio') : t('stories.tap_to_record')}
            </Text>
            <Waveform live={audioRecording} />
          </View>
        ) : hasCam && camReady && !noCamera ? null : (
          // Only while there is nothing to see: no permission yet, the lens
          // still warming up, or no lens at all.
          <View style={styles.empty} pointerEvents="none">
            <Ionicons
              name={noCamera ? 'images-outline' : 'camera-outline'}
              size={36}
              color={CameraColors.onStageFaint}
            />
            <Text style={styles.emptyText}>
              {noCamera ? t('stories.no_camera') : hasCam ? t('camera.starting') : t('camera.needs_permission')}
            </Text>
          </View>
        )}
      </View>

      {mode === 'post' && maskHeight > 0 ? (
        <>
          <View style={[styles.mask, { top: 0, height: maskHeight }]} pointerEvents="none" />
          <View style={[styles.mask, { bottom: 0, height: maskHeight }]} pointerEvents="none" />
        </>
      ) : null}

      {inParts ? (
        <PartsBar parts={parts} filmSeconds={busy ? plan.maxSeconds : null} dropping={dropping} top={insets.top + 2} />
      ) : busy ? (
        <RecordingBar seconds={plan.maxSeconds} />
      ) : null}

      <ScreenSafeArea style={StyleSheet.absoluteFill} edges={['top']} extraTop={Spacing.sm} pointerEvents="box-none">
        <View style={styles.topBar}>
          <RoundBtn onPress={close} icon="close" label={t('common.close')} />
          {busy ? <RecordingClock fromMs={inParts ? reelMs(parts) : 0} speed={inParts ? speed : 1} /> : null}
          <View style={styles.topCluster}>
            {plan.usesLens && !frontCamera ? (
              <RoundBtn onPress={() => setFlash((on) => !on)} icon={flash ? 'flash' : 'flash-off'} active={flash} />
            ) : null}
            {effectOffered && !busy ? (
              <RoundBtn
                onPress={() => {
                  setEffectOpen((open) => !open);
                  setSpeedOpen(false);
                  setFilterOpen(null);
                }}
                icon="sparkles-outline"
                active={effectOpen || !!take}
                label={t('effects.title')}
              />
            ) : null}
            {filterOffered && !busy ? (
              <View ref={tipSpot('filters')} collapsable={false}>
              <RoundBtn
                onPress={() => {
                  guideUsed('filters');
                  if (engine === 'none' && Platform.OS !== 'web') return appAlert(t('lens.title'), t('lens.not_here'));
                  setFilterOpen((open) => (open ? null : 'row'));
                  setSpeedOpen(false);
                  setEffectOpen(false);
                }}
                icon="color-filter-outline"
                active={!!filterOpen || !isBare(wear)}
                label={t('lens.title')}
              />
              </View>
            ) : null}
            {mode === 'live' ? <RoundBtn onPress={() => setFrontCamera((v) => !v)} icon="camera-reverse-outline" /> : null}
          </View>
        </View>

        {inParts && !busy ? (
          <View style={[styles.rail, { top: insets.top + Spacing.sm + 76 }]}>
            <SideTool
              icon="speedometer-outline"
              label={speed === 1 ? t('camera.speed') : speedName(speed)}
              active={speedOpen || speed !== 1}
              onPress={() => {
                Haptics.selectionAsync();
                setSpeedOpen((open) => !open);
                setFilterOpen(null);
              }}
            />
          </View>
        ) : null}

        {/* An effect is drawn down this side, and is a video of its own kind. */}
        {mode === 'story' && !busy && !take ? (
          <View style={[styles.rail, { top: insets.top + Spacing.sm + 76 }]}>
            <SideTool icon="text" label={t('camera.tool_text')} onPress={() => chooseTool('text')} />
            <SideTool
              icon="infinite"
              label={t('camera.tool_boomerang')}
              active={tool === 'boomerang'}
              onPress={() => chooseTool('boomerang')}
            />
            <SideTool
              icon="hand-left-outline"
              label={t('camera.tool_handsfree')}
              active={tool === 'handsfree'}
              onPress={() => chooseTool('handsfree')}
            />
            <SideTool
              icon="mic-outline"
              label={t('camera.tool_voice')}
              active={tool === 'voice'}
              onPress={() => chooseTool('voice')}
            />
          </View>
        ) : null}
      </ScreenSafeArea>

      <KeyboardAvoidingView
        style={styles.bottomWrap}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        pointerEvents="box-none"
      >
        <View
          style={[styles.bottom, { paddingBottom: Math.max(insets.bottom, Spacing.md) }]}
          onLayout={(e) => setControls(Math.round(e.nativeEvent.layout.height))}
        >
          {!filterOpen || !filterOffered || busy ? null : filterOpen === 'controls' && made ? (
            <LensSliders made={made} wear={wear} onChange={setWear} onClose={() => setFilterOpen('row')} />
          ) : (
            <LensStrip still={still} wear={wear} onChange={setWear} onControls={() => setFilterOpen('controls')} />
          )}
          {effectOpen && effectOffered && !busy ? <EffectChips value={take?.id ?? null} onChange={chooseEffect} /> : null}

          {speedOpen && inParts && !busy ? <SpeedChips value={speed} onChange={setSpeed} /> : null}

          {mode === 'live' ? (
            <LiveGround picture>
              <LiveSetupForm
                compact
                initialTitle={liveTitle}
                snapshot={async () => {
                  // A still of what the lens sees now, for the live's cover (#349).
                  try {
                    return (await cameraRef.current?.takePhoto()) ?? null;
                  } catch {
                    return null;
                  }
                }}
              />
            </LiveGround>
          ) : (
            <>
              {mode === 'post' && tray.length > 0 && !busy ? (
                <Tray items={tray} onRemove={onTrayRemove} onNext={onTrayNext} />
              ) : inParts && parts.length > 0 && !busy ? (
                <PartsRow
                  parts={parts}
                  dropping={dropping}
                  onDropping={setDropping}
                  onDrop={() => setParts((all) => all.slice(0, -1))}
                  onNext={() => onCapture(reelOf(parts))}
                />
              ) : hint ? (
                <Text style={styles.hint}>{hint}</Text>
              ) : null}

              <View style={styles.shutterRow}>
                <Pressable
                  onPress={pickFromLibrary}
                  disabled={busy || !plan.usesLens || parts.length > 0}
                  style={[styles.library, (busy || !plan.usesLens || parts.length > 0) && styles.hidden]}
                  accessibilityRole="button"
                  accessibilityLabel={t('camera.library')}
                >
                  {mode === 'post' && tray.length > 0 ? (
                    <SlideThumb
                      uri={tray[tray.length - 1].uri}
                      kind={tray[tray.length - 1].kind === 'video' ? 'video' : 'image'}
                      style={styles.libraryThumb}
                    />
                  ) : (
                    <Ionicons name="images-outline" size={22} color={CameraColors.onStage} />
                  )}
                </Pressable>

                <View ref={tipSpot('shutter')} collapsable={false}>
                <Shutter
                  look={plan.tap === 'voice' ? 'voice' : plan.tap === 'record' ? 'video' : 'photo'}
                  recording={busy}
                  onPress={onShutterTap}
                  onLongPress={canHold ? onShutterHold : undefined}
                  onPressOut={onShutterRelease}
                />
                </View>

                <Pressable
                  onPress={() => {
                    Haptics.selectionAsync();
                    setFrontCamera((v) => !v);
                  }}
                  disabled={busy || !plan.usesLens}
                  style={[styles.flip, (busy || !plan.usesLens) && styles.hidden]}
                  accessibilityRole="button"
                  accessibilityLabel={t('camera.flip')}
                >
                  <Ionicons name="camera-reverse-outline" size={26} color={CameraColors.onStage} />
                </Pressable>
              </View>
            </>
          )}

          <ModeBar mode={mode} onChange={onModeChange} disabled={busy || parts.length > 0} />
        </View>
      </KeyboardAvoidingView>
      <Tips screen="live" busy={busy || mode !== 'live'} />
      <Tips screen="camera" busy={busy || mode === 'live' || !!filterOpen || effectOpen || speedOpen} not={mode === 'story' && plan.tap === 'photo' && canHold ? undefined : ['shutter', 'parts']} />
    </View>
  );
}

function shutterHint(mode: CameraMode, tool: StoryTool, canHold: boolean): string | null {
  const plan = shutterPlan(mode, tool);
  if (plan.tap === 'voice') return null;
  if (plan.tap === 'record') return t('camera.hint_record', { seconds: plan.maxSeconds });
  if (plan.tap === 'photo') return canHold ? t('camera.hint_photo_hold') : t('camera.hint_photo');
  return null;
}

/**
 * The lens and what a finger does on it: a pinch goes closer, and sideways it
 * turns to the next filter.
 *
 * Its own component, holding the zoom itself, so a pinch re-renders this and
 * nothing else. The zoom used to be state on the whole screen: every step of
 * a pinch rebuilt the chrome, the mode bar and the shutter along with it,
 * which is what a preview stuttering under a moving finger looks like.
 */
const Viewfinder = memo(
  forwardRef<
    CameraHandle,
    {
      frontCamera: boolean;
      /** Whether filters move on this phone is not known yet, and the camera waits to know how it will be seen. */
      asking: boolean;
      engine: Engine | null;
      lens: Lens | null;
      wear: Wear;
      onWear: (wear: Wear) => void;
      canWear: boolean;
      take: EffectTake | null;
      clock: SharedValue<number>;
      effectEnd: number;
      onEffectFail: () => void;
      micGranted: boolean;
      flash: boolean;
      active: boolean;
      onReady: () => void;
      onDeviceAvailability: (available: boolean) => void;
    }
  >(function Viewfinder(
    { frontCamera, asking, engine, lens, wear, onWear, canWear, take, clock, effectEnd, onEffectFail, micGranted, flash, active, onReady, onDeviceAvailability },
    ref,
  ) {
    const [zoom, setZoom] = useState(0);
    const zoomNow = useSharedValue(0);
    const zoomStart = useSharedValue(0);
    const looks = useLooks();
    const swipe = useLensSwipe({ lens, looks, wear, onChange: onWear, enabled: canWear && active });

    // A different lens has a different range; start it at 1×.
    useEffect(() => {
      zoomNow.value = 0;
      setZoom(0);
    }, [frontCamera, zoomNow]);

    /**
     * `LensCamera` takes zoom as 0–1 and maps it onto the lens, so the
     * gesture's scale is folded in as a delta from where the pinch started.
     * Clamped, or a fast pinch drives it past the end and the next one starts
     * from nowhere. Steps smaller than one percent are dropped: the lens
     * cannot show them and each one would cost a render.
     */
    const pinch = Gesture.Pinch()
      .onStart(() => {
        zoomStart.value = zoomNow.value;
      })
      .onUpdate((e) => {
        const next = Math.min(1, Math.max(0, zoomStart.value + (e.scale - 1) * 0.35));
        if (Math.abs(next - zoomNow.value) < 0.01) return;
        zoomNow.value = next;
        runOnJS(setZoom)(next);
      });

    return (
      <GestureDetector gesture={Gesture.Race(pinch, swipe.pan)}>
        <View style={StyleSheet.absoluteFill} onLayout={(e) => swipe.onRoom(e.nativeEvent.layout.width)}>
          {/* The filter is in the picture and the effect goes over it, here as in the video that is published. */}
          <EffectStage take={take} clock={clock} end={effectEnd} onFail={onEffectFail}>
            <View
              style={StyleSheet.absoluteFill}
              pointerEvents="box-only"
              {...swipe.hand}
              onLayout={(e) => swipe.onPicture(e.nativeEvent.layout.width, e.nativeEvent.layout.height)}
            >
              {asking ? null : (
                <LensCamera
                  ref={ref}
                  front={frontCamera}
                  engine={engine}
                  lens={lens}
                  wear={wear}
                  onWornOff={() => onWear(BARE)}
                  micGranted={micGranted}
                  /* `flash` was once state nothing read: the button toggled its own
                     icon and no light came on. */
                  torch={flash}
                  zoom={zoom}
                  isActive={active}
                  moves={!!take}
                  onReady={onReady}
                  onDeviceAvailability={onDeviceAvailability}
                />
              )}
            </View>
          </EffectStage>
          <LensName wear={wear} />
        </View>
      </GestureDetector>
    );
  }),
);

/**
 * The shutter. White for a photo, red for anything that records; while
 * recording the centre squares off, which is the stop sign everyone reads.
 */
function Shutter({
  look,
  recording,
  onPress,
  onLongPress,
  onPressOut,
}: {
  look: 'photo' | 'video' | 'voice';
  recording: boolean;
  onPress: () => void;
  onLongPress?: () => void;
  onPressOut: () => void;
}) {
  const rec = useSharedValue(0);
  const pressed = useSharedValue(0);
  const red = look !== 'photo';

  useEffect(() => {
    rec.value = withTiming(recording ? 1 : 0, { duration: 180, easing: Easing.out(Easing.cubic) });
  }, [recording, rec]);

  const ring = useAnimatedStyle(() => ({
    borderColor: interpolateColor(rec.value, [0, 1], [CameraColors.onStage, CameraColors.recording]),
    transform: [{ scale: 1 - pressed.value * 0.06 }],
  }));
  const core = useAnimatedStyle(() => ({
    width: interpolate(rec.value, [0, 1], [SHUTTER_CORE, 30]),
    height: interpolate(rec.value, [0, 1], [SHUTTER_CORE, 30]),
    borderRadius: interpolate(rec.value, [0, 1], [SHUTTER_CORE / 2, 8]),
    backgroundColor: red
      ? CameraColors.recording
      : interpolateColor(rec.value, [0, 1], [CameraColors.onStage, CameraColors.recording]),
  }));

  return (
    <Pressable
      onPress={onPress}
      onLongPress={onLongPress}
      delayLongPress={220}
      onPressIn={() => {
        pressed.value = withTiming(1, { duration: 90 });
      }}
      onPressOut={() => {
        pressed.value = withTiming(0, { duration: 140 });
        onPressOut();
      }}
      hitSlop={8}
      accessibilityRole="button"
      accessibilityLabel={
        recording ? t('stories.stop_recording') : look === 'photo' ? t('camera.shutter_photo') : t('camera.shutter_record')
      }
    >
      <Animated.View style={[styles.shutterRing, ring]}>
        <Animated.View style={core}>
          {look === 'voice' && !recording ? (
            <View style={styles.shutterGlyph}>
              <Ionicons name="mic" size={26} color={CameraColors.onStage} />
            </View>
          ) : null}
        </Animated.View>
      </Animated.View>
    </Pressable>
  );
}

/** A line across the top that fills as the recording uses up its time. */
function RecordingBar({ seconds }: { seconds: number }) {
  const progress = useSharedValue(0);
  useEffect(() => {
    progress.value = withTiming(1, { duration: seconds * 1000, easing: Easing.linear });
  }, [progress, seconds]);
  const fill = useAnimatedStyle(() => ({ transform: [{ scaleX: progress.value }] }));
  return (
    <View style={styles.barTrack} pointerEvents="none">
      <Animated.View style={[styles.barFill, fill]} />
    </View>
  );
}

/** Its own component so the once-a-second tick re-renders a label, not the camera. */
function RecordingClock({ fromMs, speed }: { fromMs: number; speed: number }) {
  const seconds = useReelClock(fromMs, speed);
  return (
    <View style={styles.clock}>
      <View style={styles.clockDot} />
      <Text style={styles.clockText}>{formatClock(seconds)}</Text>
    </View>
  );
}

const ModeBar = memo(function ModeBar({
  mode,
  onChange,
  disabled,
}: {
  mode: CameraMode;
  onChange: (mode: CameraMode) => void;
  disabled: boolean;
}) {
  return (
    <View style={[styles.modeBar, disabled && styles.modeBarDisabled]} accessibilityRole="tablist">
      {CAMERA_MODES.map((item) => {
        const on = item === mode;
        return (
          <Pressable
            key={item}
            ref={item === 'reel' ? tipSpot('parts') : undefined}
            disabled={disabled}
            onPress={() => {
              if (on) return;
              if (item === 'reel') guideUsed('parts');
              Haptics.selectionAsync();
              onChange(item);
            }}
            style={styles.modeItem}
            hitSlop={{ top: 8, bottom: 8 }}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
          >
            <Text style={[styles.modeText, on && styles.modeTextOn]}>{modeLabel(item)}</Text>
            <View style={[styles.modeDot, on && styles.modeDotOn]} />
          </Pressable>
        );
      })}
    </View>
  );
});

function modeLabel(mode: CameraMode): string {
  switch (mode) {
    case 'post':
      return t('camera.mode_post');
    case 'reel':
      return t('camera.mode_reel');
    case 'live':
      return t('camera.mode_live');
    default:
      return t('camera.mode_story');
  }
}

/** What a post has collected: thumbnails to drop, and the way forward. */
function Tray({
  items,
  onRemove,
  onNext,
}: {
  items: CapturedItem[];
  onRemove: (index: number) => void;
  onNext: () => void;
}) {
  return (
    <View style={styles.tray}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.trayItems}>
        {items.map((item, index) => (
          <Pressable
            key={item.uri}
            onPress={() => onRemove(index)}
            accessibilityRole="button"
            accessibilityLabel={t('camera.remove_item', { n: index + 1 })}
          >
            {item.wear ? <LensStill uri={item.uri} kind={item.kind === 'video' ? 'video' : 'image'} wear={item.wear} style={[styles.trayThumb, { overflow: 'hidden' }]} /> : <SlideThumb uri={item.uri} kind={item.kind === 'video' ? 'video' : 'image'} style={styles.trayThumb} />}
            <View style={styles.trayRemove}>
              <Ionicons name="close" size={12} color={CameraColors.onStage} />
            </View>
          </Pressable>
        ))}
      </ScrollView>
      <Pressable
        onPress={onNext}
        style={({ pressed }) => [styles.next, pressed && styles.nextPressed]}
        accessibilityRole="button"
      >
        <Text style={styles.nextText}>
          {t('camera.next')} {items.length}/{POST_MAX_ITEMS}
        </Text>
        <Ionicons name="chevron-forward" size={16} color={CameraColors.stage} />
      </Pressable>
    </View>
  );
}

const SHUTTER_RING = 80;
const SHUTTER_CORE = 62;

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: CameraColors.stage },
  feed: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: CameraColors.stage,
    alignItems: 'center',
    justifyContent: 'center',
  },
  empty: { alignItems: 'center', gap: Spacing.sm, paddingHorizontal: Spacing.xxl },
  emptyText: { ...Typography.caption, color: CameraColors.onStageMuted, textAlign: 'center' },
  voice: { alignItems: 'center', gap: Spacing.md, paddingHorizontal: Spacing.xl },
  voiceOrb: {
    width: 96,
    height: 96,
    borderRadius: 48,
    backgroundColor: CameraColors.controlActive,
    alignItems: 'center',
    justifyContent: 'center',
  },
  voiceOrbLive: { backgroundColor: CameraColors.recording },
  voiceText: { ...Typography.caption, color: CameraColors.onStageMuted },
  mask: { position: 'absolute', left: 0, right: 0, backgroundColor: CameraColors.mask },

  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.xs,
  },
  topCluster: { flexDirection: 'row', gap: Spacing.sm, minWidth: 44, justifyContent: 'flex-end' },
  rail: { position: 'absolute', left: Spacing.md, gap: Spacing.lg, alignItems: 'center' },

  barTrack: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 3,
    backgroundColor: CameraColors.hairline,
  },
  barFill: { flex: 1, backgroundColor: CameraColors.recording, transformOrigin: 'left' },
  clock: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 30,
    paddingHorizontal: Spacing.md,
    borderRadius: Radii.pill,
    backgroundColor: CameraColors.scrim,
  },
  clockDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: CameraColors.recording },
  clockText: { ...Typography.label, color: CameraColors.onStage, fontVariant: ['tabular-nums'] },

  bottomWrap: { ...StyleSheet.absoluteFillObject, justifyContent: 'flex-end' },
  bottom: { gap: Spacing.md },
  hint: { ...Typography.micro, color: CameraColors.onStageMuted, textAlign: 'center' },
  shutterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.xxl,
  },
  library: {
    width: 48,
    height: 48,
    borderRadius: Radii.md,
    overflow: 'hidden',
    borderWidth: 2,
    borderColor: CameraColors.onStage,
    backgroundColor: CameraColors.control,
    alignItems: 'center',
    justifyContent: 'center',
  },
  libraryThumb: { width: '100%', height: '100%' },
  flip: {
    width: 48,
    height: 48,
    borderRadius: Radii.pill,
    backgroundColor: CameraColors.control,
    alignItems: 'center',
    justifyContent: 'center',
  },
  hidden: { opacity: 0 },
  shutterRing: {
    width: SHUTTER_RING,
    height: SHUTTER_RING,
    borderRadius: SHUTTER_RING / 2,
    borderWidth: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  shutterGlyph: { flex: 1, alignItems: 'center', justifyContent: 'center' },

  modeBar: { flexDirection: 'row', justifyContent: 'center', gap: Spacing.xl, paddingTop: Spacing.xs },
  modeBarDisabled: { opacity: 0.35 },
  modeItem: { alignItems: 'center', minWidth: 52, minHeight: 32, justifyContent: 'center' },
  modeText: { ...Typography.label, letterSpacing: 0.6, color: CameraColors.onStageMuted, textTransform: 'uppercase' },
  modeTextOn: { color: CameraColors.onStage, fontWeight: '700' },
  modeDot: { width: 4, height: 4, borderRadius: 2, marginTop: 4, backgroundColor: 'transparent' },
  modeDotOn: { backgroundColor: CameraColors.onStage },

  tray: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, paddingLeft: Spacing.lg, paddingRight: Spacing.lg },
  trayItems: { gap: Spacing.sm, paddingVertical: 6, paddingRight: Spacing.sm },
  trayThumb: { width: 48, height: 60, borderRadius: Radii.sm, backgroundColor: CameraColors.surface },
  trayRemove: {
    position: 'absolute',
    top: -6,
    right: -6,
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: CameraColors.scrim,
    borderWidth: 1,
    borderColor: CameraColors.hairline,
    alignItems: 'center',
    justifyContent: 'center',
  },
  next: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    height: 40,
    paddingLeft: Spacing.lg,
    paddingRight: Spacing.md,
    borderRadius: Radii.pill,
    backgroundColor: CameraColors.onStage,
  },
  nextPressed: { opacity: 0.85 },
  nextText: { ...Typography.label, color: CameraColors.stage, fontVariant: ['tabular-nums'] },
});
