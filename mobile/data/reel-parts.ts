import { REEL_SECONDS, type CapturedItem } from '@/data/camera-modes';
import type { Wear } from '@/data/lens/look';

/**
 * A reel filmed in parts (#719): film, stop, film again, each part as fast as
 * the person likes. The parts stay as they were filmed. The server puts them
 * together when the reel is shared, and the composer plays them in a row.
 *
 * Pure, so what fits in a reel is tested without a camera.
 */
export type ReelPart = {
  uri: string;
  /** As it was filmed. */
  durationMs: number;
  speed: ReelSpeed;
  width?: number;
  height?: number;
  /** The filter that is not in the file yet. */
  wear?: Wear;
};

/** Slow motion on one side, a hurry on the other. */
export const REEL_SPEEDS = [0.3, 0.5, 1, 2, 3] as const;
export type ReelSpeed = (typeof REEL_SPEEDS)[number];

/** Mirrors `MaxClips` in the server's videoprep package. */
export const MAX_PARTS = 30;
/** With less than this left there is nothing to film for. */
const LEAST_MS = 300;

const REEL_MS = REEL_SECONDS * 1000;

/** How long a part is in the reel. */
export const playedMs = (part: Pick<ReelPart, 'durationMs' | 'speed'>): number => part.durationMs / part.speed;

export const reelMs = (parts: readonly ReelPart[]): number => parts.reduce((sum, part) => sum + playedMs(part), 0);

export const isReelFull = (parts: readonly ReelPart[]): boolean => parts.length >= MAX_PARTS || REEL_MS - reelMs(parts) < LEAST_MS;

/** For how long the next part can be filmed, in seconds: at 3x it takes three to fill one. */
export const filmSeconds = (parts: readonly ReelPart[], speed: ReelSpeed): number => (Math.max(0, REEL_MS - reelMs(parts)) / 1000) * speed;

/** What is handed to the composer. One part, as it was filmed, is a video like any other. */
export function reelOf(parts: readonly ReelPart[]): CapturedItem {
  const [first] = parts;
  return {
    uri: first.uri,
    kind: 'video',
    durationMs: Math.round(Math.min(REEL_MS, reelMs(parts))),
    width: first.width,
    height: first.height,
    ...(parts.length === 1 && first.speed === 1 ? { wear: first.wear } : { parts: [...parts] }),
  };
}
