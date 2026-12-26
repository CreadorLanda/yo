import { createElement, forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { CameraColors } from '@/constants/theme';
import type { Wear } from '@/data/lens/look';
import { FILM_BPS } from '@/data/video-compress';
import { useMade } from '@/hooks/use-lens';
import { useWebLens } from '@/hooks/use-web-lens';

type Clip = { uri: string; durationMs?: number; worn: boolean };
type CameraHandle = { takePhoto: () => Promise<string | null>; startRecording: (onDone: (clip: Clip) => void) => Promise<void>; stopRecording: () => Promise<void>; still: () => Promise<string | null> };
type Props = {
  front: boolean;
  wear: Wear;
  onWornOff: () => void;
  micGranted: boolean;
  isActive: boolean;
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
  const lens = useWebLens(canvas, wear, made, onWornOff);
  const filming = useRef<{ recorder: MediaRecorder; sound: MediaStream | null } | null>(null);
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
      setVideo(it);
      heard.current.onDeviceAvailability?.(true);
      heard.current.onReady?.();
    })().catch(() => on && heard.current.onDeviceAvailability?.(false));
    return () => {
      on = false;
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
      async startRecording(onDone) {
        if (!video || !canvas || !drawn || typeof MediaRecorder === 'undefined' || !MediaRecorder.isTypeSupported(FILM)) throw new Error('camera_unavailable');
        const sound = micGranted ? await navigator.mediaDevices.getUserMedia({ audio: true }).catch(() => null) : null;
        const recorder = new MediaRecorder(new MediaStream([...canvas.captureStream(30).getVideoTracks(), ...(sound?.getAudioTracks() ?? [])]), { mimeType: FILM, videoBitsPerSecond: FILM_BPS });
        const parts: Blob[] = [];
        const began = performance.now();
        recorder.ondataavailable = (e) => parts.push(e.data);
        recorder.onstop = () => {
          sound?.getTracks().forEach((track) => track.stop());
          onDone({ uri: URL.createObjectURL(new Blob(parts, { type: FILM })), durationMs: performance.now() - began, worn: true });
        };
        recorder.start();
        filming.current = { recorder, sound };
      },
      async stopRecording() {
        filming.current?.recorder.stop();
        filming.current = null;
      },
    }),
    [video, canvas, drawn, micGranted],
  );

  return (
    <View style={styles.stage} onLayout={(e) => setRoom({ width: e.nativeEvent.layout.width, height: e.nativeEvent.layout.height })}>
      {createElement('canvas', { ref: setCanvas, 'aria-hidden': true, style: { position: 'absolute', inset: 0, width: '100%', height: '100%' } })}
    </View>
  );
});

const styles = StyleSheet.create({ stage: { ...StyleSheet.absoluteFillObject, backgroundColor: CameraColors.stage } });
