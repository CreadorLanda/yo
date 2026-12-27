import { api } from './client';
import type { MediaObject } from './media';

/** Asking the server for one video made of several files. See docs/tech/api.md. */

export type ComposeItem = {
  media_id: string;
  cx: number;
  cy: number;
  w: number;
  h: number;
  rotation: number;
  radius: number;
  crop: { x: number; y: number; w: number; h: number };
};

/** Pairs of milliseconds and value. */
export type ComposeTrack = [number, number][];

/** An effect of the camera, drawn into the video. Places are fractions of the frame. */
export type ComposeEffect = {
  /** PNG files. */
  sheets: string[];
  layers: {
    sheet: number;
    x: number;
    w: number;
    h: number;
    y: ComposeTrack;
    /** The part of the sheet. */
    crop: { x: number; y: number; w: number; h: number };
    from_ms: number;
    fade_ms: number;
  }[];
  zoom: ComposeTrack;
  focus: { x: number; y: number };
  dim: ComposeTrack;
};

export type ComposeRequest = {
  width: number;
  height: number;
  duration_ms: number;
  /** The item the background is made of; without it, `color`. */
  blur?: number;
  color?: string;
  /** The item heard; without it, silent. */
  audio?: number;
  items: ComposeItem[];
  effect?: ComposeEffect;
};

/** Takes of one video, one after the other. `speed` 2 plays twice as fast as it was filmed. */
export type JoinRequest = { width: number; height: number; clips: { media_id: string; speed: number }[] };

export type ComposeJob = { id: string; state: 'queued' | 'working' | 'done' | 'failed'; media?: MediaObject };

export const composeInfo = () => api.get<{ available: boolean; effects?: boolean; clips?: boolean }>('/api/media/compose');
export const startCompose = (req: ComposeRequest | JoinRequest) => api.post<ComposeJob>('/api/media/compose', req);
export const composeStatus = (id: string) => api.get<ComposeJob>(`/api/media/compose/${id}`);
