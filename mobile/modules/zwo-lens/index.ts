import { requireNativeModule, requireNativeViewManager } from 'expo-modules-core';
import type { ComponentType } from 'react';
import type { NativeSyntheticEvent, ViewProps } from 'react-native';
import { NitroModules } from 'react-native-nitro-modules';
import type { CameraOutput } from 'react-native-vision-camera';

import type { Lens } from './specs/Lens.nitro';
import type { LensCamera } from './specs/LensCamera.nitro';

export type { Lens } from './specs/Lens.nitro';

/** What is worn, for something that is drawn once: a program (data/lens/program.ts), the files of its pictures and where its controls are. */
export type Dress = { program: string; pictures: string[]; controls: number[]; seed: number };

/** `silent`: there was a sound, and it could not be taken. */
export type Filmed = { uri: string; durationMs: number; width: number; height: number; silent: boolean };

/**
 * Why a video ended by itself: the camera or the app went away, the phone is
 * nearly full, or the file could not be written.
 */
export type Ended = 'left' | 'full' | 'failed';
/** The codes of what `startRecording` fails with that somebody can do something about. */
export const NO_ROOM = 'ERR_LENS_ROOM';
export const CANNOT_FILM = 'ERR_LENS_FILM';

/** `wrong`: empty when filters are drawn here, and drawn rightly. `weak`: they are, and with nothing worn the phone is better off with its own camera. */
export type Found = { wrong: string; weak: boolean };

export type ExportAsked = {
  uri: string;
  dress: Dress;
  /** The end is 0 when it is all of it. */
  startMs: number;
  endMs: number;
  /** No larger than this on its shorter side. */
  short: number;
  bitRate: number;
  muted: boolean;
};

export type LensViewProps = ViewProps & {
  /** The key of a lens. Without a photo or a video, it shows the camera that has the same one. */
  lens: string;
  photo?: string | null;
  /** It goes round and round, or the stretch of it between the two. */
  video?: string | null;
  startMs?: number;
  endMs?: number;
  playing?: boolean;
  muted?: boolean;
  /** All of the picture with nothing cut, instead of all of the view covered. */
  whole?: boolean;
  /** Whoever draws over the video is told of its time by `onTime`: a few times a second, and when it stops or goes on. */
  timed?: boolean;
  /** Something is on the screen. */
  onFirstFrame?: () => void;
  onFailed?: (event: NativeSyntheticEvent<{ why: string }>) => void;
  /** In milliseconds. `end`: where it starts over. */
  onTime?: (event: NativeSyntheticEvent<{ at: number; end: number; playing: boolean }>) => void;
};

type Native = {
  addListener(name: 'progress', heard: (e: { id: string; at: number }) => void): { remove(): void };
  addListener(name: 'ended', heard: (e: { lens: string; why: Ended; film: Filmed | null }) => void): { remove(): void };
  tryOut(): Promise<Found>;
  startRecording(lens: string, bitRate: number, sound: boolean): Promise<void>;
  stopRecording(lens: string): Promise<Filmed>;
  still(lens: string, width: number, height: number): Promise<string | null>;
  exportVideo(id: string, asked: ExportAsked): Promise<Filmed>;
  stopExport(id: string): void;
  bakePhoto(uri: string, dress: Dress, quality: number): Promise<{ uri: string; width: number; height: number }>;
  beginLive(lens: string): void;
  endLive(lens: string): void;
};

/** What draws filters on whatever moves. */
export type Engine = {
  /** It is found out once for each version of the app. */
  tryOut: () => Promise<Found>;
  makeLens: () => Lens;
  /** An output for VisionCamera, seen by a `View` with the same lens. */
  cameraOutput: (lens: Lens) => CameraOutput;
  /** What the lens sees, with what it wears, even if that changes on the way. */
  startRecording: (lens: Lens, how: { bitRate: number; sound: boolean }) => Promise<void>;
  /** One that ended by itself a moment ago is given all the same. */
  stopRecording: (lens: Lens) => Promise<Filmed>;
  /** Hears of a video of this lens that ends by itself, with what there is of it. Whoever films listens from before it begins. */
  onEnded: (lens: Lens, heard: (why: Ended, film: Filmed | null) => void) => { remove: () => void };
  /** A small picture of what the lens sees, as it is without a filter. */
  still: (lens: Lens, width: number, height: number) => Promise<string | null>;
  /** A video written once, with the filter on every frame. `stop` makes the promise fail, and leaves nothing behind. */
  exportVideo: (asked: ExportAsked, progress?: (at: number) => void) => { done: Promise<Filmed>; stop: () => void };
  bakePhoto: (uri: string, dress: Dress, quality: number) => Promise<{ uri: string; width: number; height: number }>;
  /** From now on, a track that asks for the video effect named `lens.key` is given what the lens wears. */
  beginLive: (lens: Lens) => void;
  /** Once no track asks for it. */
  endLive: (lens: Lens) => void;
  View: ComponentType<LensViewProps>;
};

let engine: Engine | null | undefined;
let exports = 0;

function open(): Engine | null {
  let native: Native;
  let camera: LensCamera;
  let View: ComponentType<LensViewProps>;
  try {
    native = requireNativeModule<Native>('ZwoLens');
    camera = NitroModules.createHybridObject<LensCamera>('LensCamera');
    View = requireNativeViewManager<LensViewProps>('ZwoLens', 'LensView');
  } catch {
    return null;
  }
  return {
    tryOut: () => native.tryOut(),
    makeLens: () => NitroModules.createHybridObject<Lens>('Lens'),
    cameraOutput: (lens) => camera.output(lens.key),
    startRecording: (lens, { bitRate, sound }) => native.startRecording(lens.key, Math.round(bitRate), sound),
    stopRecording: (lens) => native.stopRecording(lens.key),
    onEnded: (lens, heard) => native.addListener('ended', (e) => (e.lens === lens.key ? heard(e.why, e.film) : undefined)),
    still: (lens, width, height) => native.still(lens.key, Math.round(width), Math.round(height)),
    exportVideo(asked, progress) {
      const id = `export-${++exports}`;
      const hearing = native.addListener('progress', (e) => {
        if (e.id === id) progress?.(e.at);
      });
      return { done: native.exportVideo(id, asked).finally(() => hearing.remove()), stop: () => native.stopExport(id) };
    },
    bakePhoto: (uri, dress, quality) => native.bakePhoto(uri, dress, quality),
    beginLive: (lens) => native.beginLive(lens.key),
    endLive: (lens) => native.endLive(lens.key),
    View,
  };
}

/**
 * Null in a build from before it, in a browser and in the tests: the app then
 * has no filter on what moves, and says so where it would offer one.
 *
 * What JavaScript makes of it is in data/lens, and not here: whatever changes in
 * this folder asks for a new build in the stores.
 */
export function lensEngine(): Engine | null {
  if (engine === undefined) engine = open();
  return engine;
}
