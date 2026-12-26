import { Component, forwardRef, useEffect, useImperativeHandle, useMemo, useRef, useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { Camera, useCamera, useCameraDevice, usePhotoOutput, useVideoOutput, type CameraDevice, type CameraPhotoOutput, type CameraVideoOutput } from 'react-native-vision-camera';

import { CameraColors } from '@/constants/theme';
import type { Wear } from '@/data/lens/look';
import { fileUri } from '@/data/photo-file';
import { FILM_BPS } from '@/data/video-compress';
import type { Ended, Engine, Filmed, Lens } from '@/modules/zwo-lens';

/** `worn`: the filter is in the file already, and must not be put on it again. `full`: it ended because the phone has no more room. */
export type Clip = { uri: string; durationMs?: number; worn: boolean; full?: boolean };
/** Exactly one of the two is called, once, whoever ended it: the person, another app, or the phone. */
export type Filming = { done: (clip: Clip) => void; lost: (why: Ended) => void };

export type CameraHandle = {
  takePhoto: () => Promise<string | null>;
  startRecording: (filming: Filming) => Promise<void>;
  stopRecording: () => Promise<void>;
  /** A small picture of what is seen now, as it is without a filter. */
  still: () => Promise<string | null>;
};

type Recorder = Awaited<ReturnType<CameraVideoOutput['createRecorder']>>;

/**
 * How far the pinch reaches past 1×.
 *
 * Digital zoom beyond this is mush, and some sensors report a max of 100×.
 */
const MAX_ZOOM_FACTOR = 8;

/**
 * The composer's 0–1 pinch position, as a lens factor this device accepts.
 *
 * 0 is 1× rather than `minZoom`, because on a phone with an ultra-wide the
 * minimum is 0.5×, and nobody expects the camera to open ultra-wide.
 */
function lensZoom(device: CameraDevice, zoom: number): number {
  const base = Math.max(device.minZoom, Math.min(1, device.maxZoom));
  const top = Math.min(device.maxZoom, base * MAX_ZOOM_FACTOR);
  const t = Math.min(1, Math.max(0, zoom));
  return base + t * (top - base);
}

/** A video ends in more than one way, and sometimes in two at once. */
function once({ done, lost }: Filming): Filming {
  let over = false;
  const first = <T,>(then: (what: T) => void) => (what: T) => {
    if (over) return;
    over = true;
    then(what);
  };
  return { done: first(done), lost: first(lost) };
}

/** A file is whole a moment after its video ended by itself, and whoever stops it just then is not told that it is lost. */
const WHOLE_MS = 6000;

/** With the module, which also ends a video by itself before anything of it is lost. */
async function filmWith({ engine, lens }: { engine: Engine; lens: Lens }, sound: boolean, told: Filming): Promise<{ end: () => Promise<void> } | null> {
  let over = false;
  const settle = (film: Filmed | null, why: Ended | null) => {
    if (over) return;
    over = true;
    hearing.remove();
    if (film) told.done({ uri: film.uri, durationMs: film.durationMs, worn: true, ...(why === 'full' ? { full: true } : {}) });
    else told.lost(why ?? 'failed');
  };
  const hearing = engine.onEnded(lens, (why, film) => settle(film, why));
  try {
    await engine.startRecording(lens, { bitRate: FILM_BPS, sound });
  } catch (e) {
    over = true;
    hearing.remove();
    throw e;
  }
  if (over) return null;
  return {
    end: async () => {
      try {
        settle(await engine.stopRecording(lens), null);
      } catch {
        setTimeout(() => settle(null, 'failed'), WHOLE_MS);
      }
    },
  };
}

/** The picture of a tile, twice over for a sharp screen. */
const STILL = { width: 180, height: 240 };

/**
 * The lens of the phone, with a filter on what it sees.
 *
 * `lens` is what wears the filter (hooks/use-lens.ts). With it, frames go from
 * the camera to the card, and from there to the screen and to the video, so what
 * is filmed is what was seen, also when the filter changed on the way. Without
 * it, on a phone whose card cannot do that, this is the plain camera, and takes
 * photos and videos all the same.
 */
export const LensCamera = forwardRef<
  CameraHandle,
  {
    front: boolean;
    engine: Engine | null;
    lens: Lens | null;
    /** For the browser, which has no lens of ours and draws by itself (lens-camera.web.tsx). */
    wear?: Wear;
    onWornOff?: () => void;
    micGranted: boolean;
    torch: boolean;
    /** Pinch position, 0–1. Mapped to this lens's own range here. */
    zoom: number;
    isActive: boolean;
    onReady?: () => void;
    /**
     * Whether this device has a camera at all.
     *
     * Reported rather than swallowed. `useCameraDevice` returns undefined on
     * hardware with no camera — an emulator, a container like Waydroid, some
     * tablets — and the component below then has nothing to render. Left
     * unsaid, that is indistinguishable from a lens still warming up, and it
     * never stops looking that way.
     *
     * Also reported false when the camera tree throws — see `CameraGuard`.
     */
    onDeviceAvailability?: (available: boolean) => void;
  }
>(function LensCamera({ front, engine, lens, torch, zoom, isActive, micGranted, onReady, onDeviceAvailability }, ref) {
  const device = useCameraDevice(front ? 'front' : 'back');
  const seen = engine && lens ? { engine, lens } : null;

  // A flipped lens is a different camera tree, and so is one that is drawn by us:
  // it has its own chance rather than keeping the blank from the last one.
  const treeKey = `${front}:${seen ? seen.lens.key : 'plain'}`;

  /**
   * The camera tree that threw, if any. State, not a one-off call to the
   * callback: `useCameraDevice` hands back a fresh object whenever the device
   * list refreshes, and the effect below would report "available" again.
   */
  const [failedKey, setFailedKey] = useState<string | null>(null);
  const failed = failedKey === treeKey;

  // Kept in a ref so a caller that passes an inline arrow does not re-run
  // this on every render of the composer.
  const availabilityRef = useRef(onDeviceAvailability);
  availabilityRef.current = onDeviceAvailability;
  useEffect(() => {
    availabilityRef.current?.(!!device && !failed);
  }, [device, failed]);

  // A JPEG, also on an iPhone: what goes from here is opened by every phone and
  // browser, and by whatever puts a filter on it.
  const photoOutput = usePhotoOutput({ qualityPrioritization: 'balanced', containerFormat: 'jpeg' });

  /** What is being filmed, and how to end it. A ref: whoever ends it may hold a handle from before it began. */
  const filming = useRef<{ end: () => Promise<void> } | null>(null);
  const videoRef = useRef<CameraVideoOutput | null>(null);

  // Leaving the screen mid-recording tears the session down under a live
  // recorder. Stop it first; the file it produces is simply not used.
  useEffect(
    () => () => {
      filming.current?.end().catch(() => {});
      filming.current = null;
    },
    [],
  );

  useImperativeHandle(
    ref,
    () => ({
      async takePhoto() {
        if (!device || failed) return null;
        const photo = await photoOutput.capturePhoto({}, {});
        try {
          // A bare path, which neither a picture nor an upload can open.
          return fileUri(await photo.saveToTemporaryFileAsync());
        } finally {
          photo.dispose();
        }
      },
      async startRecording(told) {
        if (!device || failed) throw new Error('camera_unavailable');
        const { done, lost } = once(told);
        if (seen) {
          filming.current = await filmWith(seen, micGranted, {
            done: (clip) => {
              filming.current = null;
              done(clip);
            },
            lost: (why) => {
              filming.current = null;
              lost(why);
            },
          });
          return;
        }
        const output = videoRef.current;
        if (!output) throw new Error('camera_unavailable');
        const rec: Recorder = await output.createRecorder({});
        filming.current = { end: () => rec.stopRecording() };
        await rec.startRecording(
          (path) => {
            filming.current = null;
            done({ uri: fileUri(path), worn: false });
          },
          () => {
            filming.current = null;
            lost('failed');
          },
        );
      },
      async stopRecording() {
        const now = filming.current;
        filming.current = null;
        if (!now) throw new Error('nothing is being filmed');
        await now.end();
      },
      still: async () => (seen && !failed ? seen.engine.still(seen.lens, STILL.width, STILL.height).catch(() => null) : null),
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [device, failed, photoOutput, micGranted, seen?.engine, seen?.lens],
  );

  // Still just a blank here: what to say about a missing camera is the
  // composer's decision, not this component's — it owns the chrome, and it
  // is the one that can offer the gallery instead.
  if (!device) return <View style={styles.blank} />;

  const common: Seen = {
    device,
    isActive,
    photoOutput,
    zoom: lensZoom(device, zoom),
    // Not a mirror: the right cheek shows as the right cheek, and writing
    // reads, in the preview, the photo and the video alike.
    mirrorMode: 'off',
    torchMode: torch && !front ? 'on' : 'off',
    onReady,
  };

  return (
    <CameraGuard resetKey={treeKey} onFail={() => setFailedKey(treeKey)}>
      {seen ? <DrawnCamera key={seen.lens.key} {...common} {...seen} /> : <PlainCamera {...common} micGranted={micGranted} videoRef={videoRef} />}
    </CameraGuard>
  );
});

type Seen = {
  device: CameraDevice;
  isActive: boolean;
  photoOutput: CameraPhotoOutput;
  zoom: number;
  torchMode: 'on' | 'off';
  mirrorMode: 'off';
  onReady?: () => void;
};

/** Seen through our module: its output is the viewfinder, and films as well, so the camera has one stream less to feed. */
function DrawnCamera({ engine, lens, photoOutput, onReady, ...props }: Seen & { engine: Engine; lens: Lens }) {
  const outputs = useMemo(() => [engine.cameraOutput(lens), photoOutput], [engine, lens, photoOutput]);
  useCamera({ ...props, outputs });
  return <engine.View lens={lens.key} style={StyleSheet.absoluteFill} onFirstFrame={onReady} />;
}

/** The camera with nothing of ours: its own preview, its own photo, its own recorder. */
function PlainCamera({ photoOutput, micGranted, videoRef, onReady, ...props }: Seen & { micGranted: boolean; videoRef: { current: CameraVideoOutput | null } }) {
  // Audio only once the microphone is actually granted. Configuring a video
  // output with audio the app has no permission for makes the whole camera
  // session fail to configure — the preview never appears, and on some devices
  // it takes the app with it. A silent recording is the graceful loss.
  const videoOutput = useVideoOutput({ enableAudio: micGranted });
  useEffect(() => {
    videoRef.current = videoOutput;
    return () => {
      videoRef.current = null;
    };
  }, [videoOutput, videoRef]);
  const outputs = useMemo(() => [photoOutput, videoOutput], [photoOutput, videoOutput]);
  return <Camera style={StyleSheet.absoluteFill} {...props} outputs={outputs} onPreviewStarted={onReady} resizeMode="cover" />;
}

/**
 * A throw anywhere in the camera tree becomes a blank viewfinder, not a dead
 * screen.
 *
 * Native camera setup reaches JS through hooks — a missing native module, an
 * output that cannot be made — and a hook that throws takes down everything
 * above it that does not catch. The composer is worth keeping without a camera:
 * text, voice and the gallery all still work. So the failure is reported as "no
 * camera", which already sends the shutter to the gallery.
 */
class CameraGuard extends Component<{ resetKey: string; onFail: () => void; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error: unknown) {
    console.warn('[camera] preview failed, falling back to no camera:', error);
    this.props.onFail();
  }

  componentDidUpdate(prev: { resetKey: string }) {
    if (this.state.failed && prev.resetKey !== this.props.resetKey) {
      this.setState({ failed: false });
    }
  }

  render() {
    return this.state.failed ? <View style={styles.blank} /> : this.props.children;
  }
}

const styles = StyleSheet.create({
  blank: { ...StyleSheet.absoluteFillObject, backgroundColor: CameraColors.stage },
});
