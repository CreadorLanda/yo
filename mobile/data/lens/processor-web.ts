import type { Track, TrackProcessor, VideoProcessorOptions } from 'livekit-client';

import { canvasKit } from '@/data/lens/canvas-kit';
import { SENT_MS } from '@/data/lens/gauge';
import { openWebLens, type Heard, type WebLens } from '@/data/lens/run-web';

const FRAMES = 30;

/** The camera of a browser with a filter on, as LiveKit takes it: a canvas that is filmed. */
export type LensProcessor = TrackProcessor<Track.Kind.Video, VideoProcessorOptions> & { lens: () => WebLens | null };

export function lensProcessor(ready: (lens: WebLens) => void, heard: (what: Heard | 'none') => void): LensProcessor {
  let lens: WebLens | null = null;
  let video: HTMLVideoElement | null = null;
  const close = () => {
    lens?.drop();
    lens = null;
    if (video) video.srcObject = null;
    video = null;
  };
  const it: LensProcessor = {
    name: 'zwo-lens',
    lens: () => lens,
    async init({ track }) {
      close();
      const canvas = document.createElement('canvas');
      video = Object.assign(document.createElement('video'), { muted: true, playsInline: true, srcObject: new MediaStream([track]) });
      await video.play();
      const { width = video.videoWidth, height = video.videoHeight } = track.getSettings();
      lens = openWebLens(await canvasKit(), canvas, { budget: SENT_MS });
      if (!lens) {
        heard('none');
        throw new Error('no card to draw with');
      }
      lens.hear(heard);
      lens.resize({ width, height });
      lens.look(video);
      it.processedTrack = canvas.captureStream(FRAMES).getVideoTracks()[0];
      ready(lens);
    },
    async restart(opts) {
      it.processedTrack?.stop();
      await it.init(opts);
    },
    async destroy() {
      it.processedTrack?.stop();
      it.processedTrack = undefined;
      close();
    },
  };
  return it;
}
