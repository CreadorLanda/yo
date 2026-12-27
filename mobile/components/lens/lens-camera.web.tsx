import { createElement, forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { CameraColors } from '@/constants/theme';
import { isBare, type Wear } from '@/data/lens/look';
import { showToast } from '@/data/toast-store';
import { FILM_BPS } from '@/data/video-compress';
import { useMade } from '@/hooks/use-lens';
import { useStableCallback } from '@/hooks/use-stable-callback';
import { useWebLens } from '@/hooks/use-web-lens';
import { t } from '@/i18n';

type Clip = { uri: string; durationMs?: number; width?: number; height?: number; worn: boolean; full?: boolean };
type CameraHandle = { takePhoto: () => Promise<string | null>; startRecording: (filming: { done: (clip: Clip) => void; lost: (why: 'left' | 'full' | 'failed') => void }) => Promise<void>; stopRecording: () => Promise<void>; still: () => Promise<string | null> };
type Props = {
  front: boolean;
  wear: Wear;
  onWornOff: () => void;
  micGranted: boolean;
  isActive: boolean;
  moves?: boolean;
  onReady?: () => void;
  onDeviceAvailability?: (available: boolean) => void;
};

/** What every phone plays. A browser that films in nothing else does not film here. */
const FILM = 'video/mp4';
const STILL_WIDE = 240;

/** What the camera sees now, as a photo. `wide`: no wider than this. */
function pictureOf(video: HTMLVideoElement, quality: number, wide = Infinity): Promise<string | null> {
  const by = Math.min(1, wide / video.videoWidth);
  const canvas = Object.assign(document.createElement('canvas'), { width: Math.round(video.videoWidth * by), height: Math.round(video.videoHeight * by) });
  canvas.getContext('2d')!.drawImage(video, 0, 0, canvas.width, canvas.height);
  return new Promise((done) => canvas.toBlob((blob) => done(blob && URL.createObjectURL(blob)), 'image/jpeg', quality));
}

/** The same as `lens-camera.tsx`, with the camera of a computer and the card of its browser. */
export const LensCamera = forwardRef<CameraHandle, Props>(function LensCamera({ front, wear, onWornOff, micGranted, isActive, onReady, onDeviceAvailability }, ref) {
  const [canvas, setCanvas] = useState<HTMLCanvasElement | null>(null);
  const [video, setVideo] = useState<HTMLVideoElement | null>(null);
  const [room, setRoom] = useState({ width: 0, height: 0 });
  const made = useMade(wear);
  const { lens, turn } = useWebLens(canvas, wear, made, onWornOff);
  const [plain, setPlain] = useState<HTMLElement | null>(null);
  // With no card to draw with, what is seen is the camera itself, and no filter is on it.
  useEffect(() => {
    if (!plain || !video) return;
    Object.assign(video.style, { width: '100%', height: '100%', objectFit: 'cover' });
    plain.append(video);
    return () => video.remove();
  }, [plain, video]);
  const off = useStableCallback(onWornOff);
  const cannot = lens === 'none' && !isBare(wear);
  useEffect(() => {
    if (!cannot) return;
    showToast(t('lens.for_phone'), 'info', 3600);
    off();
  }, [cannot, off]);
  const filming = useRef<{ stop: () => void; leave: () => void } | null>(null);
  const heard = useRef({ onReady, onDeviceAvailability });
  heard.current = { onReady, onDeviceAvailability };

  useEffect(() => {
    if (!isActive) return;
    let on = true;
    let stream: MediaStream | null = null;
    void (async () => {
      stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: front ? 'user' : 'environment', width: { ideal: 1280 }, height: { ideal: 1280 } } });
      if (!on) return stream.getTracks().forEach((track) => track.stop());
      const it = Object.assign(document.createElement('video'), { muted: true, playsInline: true, srcObject: stream });
      await it.play();
      if (!on) return;
      // Taken by somebody else, or pulled out: what was filmed until then is a video.
      stream.getVideoTracks()[0]?.addEventListener('ended', () => filming.current?.stop());
      setVideo(it);
      heard.current.onDeviceAvailability?.(true);
      heard.current.onReady?.();
    })().catch(() => on && heard.current.onDeviceAvailability?.(false));
    return () => {
      on = false;
      // The page is going, and with it whoever would be given the video. The microphone must not stay.
      filming.current?.leave();
      setVideo(null);
      stream?.getTracks().forEach((track) => track.stop());
    };
  }, [front, isActive]);

  const drawn = lens === 'none' ? null : lens;
  useEffect(() => {
    const dense = Math.min(2, window.devicePixelRatio || 1);
    if (room.width) drawn?.resize({ width: room.width * dense, height: room.height * dense });
  }, [drawn, room]);
  useEffect(() => drawn?.look(video), [drawn, video]);

  useImperativeHandle(
    ref,
    () => ({
      takePhoto: async () => (video ? pictureOf(video, 0.94) : null),
      still: async () => (video ? pictureOf(video, 0.8, STILL_WIDE) : null),
      async startRecording({ done, lost }) {
        const seen = drawn ? canvas?.captureStream(30) : lens === 'none' ? (video?.srcObject as MediaStream | null) : null;
        if (!seen || typeof MediaRecorder === 'undefined' || !MediaRecorder.isTypeSupported(FILM)) throw new Error('camera_unavailable');
        const sound = micGranted ? await navigator.mediaDevices.getUserMedia({ audio: true }).catch(() => null) : null;
        const recorder = new MediaRecorder(new MediaStream([...seen.getVideoTracks(), ...(sound?.getAudioTracks() ?? [])]), { mimeType: FILM, videoBitsPerSecond: FILM_BPS });
        const parts: Blob[] = [];
        const began = performance.now();
        recorder.ondataavailable = (e) => parts.push(e.data);
        let wanted = true;
        recorder.onstop = () => {
          filming.current = null;
          sound?.getTracks().forEach((track) => track.stop());
          if (!wanted) return;
          const film = new Blob(parts, { type: FILM });
          if (film.size) done({ uri: URL.createObjectURL(film), durationMs: performance.now() - began, worn: true });
          else lost('failed');
        };
        const stop = () => {
          if (recorder.state !== 'inactive') recorder.stop();
        };
        filming.current = {
          stop,
          leave() {
            wanted = false;
            stop();
          },
        };
        // A piece each second, so that what was filmed is there also when it ends badly.
        recorder.start(1000);
      },
      async stopRecording() {
        if (!filming.current) throw new Error('nothing is being filmed');
        filming.current.stop();
      },
    }),
    [video, canvas, drawn, lens, micGranted],
  );

  return (
    <View style={styles.stage} onLayout={(e) => setRoom({ width: e.nativeEvent.layout.width, height: e.nativeEvent.layout.height })}>
      {lens === 'none'
        ? createElement('div', { ref: setPlain, 'aria-hidden': true, style: WHOLE })
        : createElement('canvas', { key: turn, ref: setCanvas, 'aria-hidden': true, style: WHOLE })}
    </View>
  );
});

const WHOLE = { position: 'absolute', inset: 0, width: '100%', height: '100%' } as const;

const styles = StyleSheet.create({ stage: { ...StyleSheet.absoluteFillObject, backgroundColor: CameraColors.stage } });
