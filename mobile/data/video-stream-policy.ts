/**
 * How a story video is played (#535).
 *
 * Server files need a login, so a player cannot just be handed a URL. It used
 * to download the whole file into the cache first and only then play, which
 * for a long video meant a long black wait. Now it plays straight from the
 * server with the login in the request headers, and the server answers
 * range requests, so playback starts at once and seeking works.
 *
 *  - `local`: already in the cache, play that file;
 *  - `stream`: play from the server, with the login;
 *  - `cache`: streaming failed (for instance the login expired mid-session),
 *    so fall back to downloading, which refreshes the login by itself.
 *
 * A video that is streaming stays on the stream. A copy that lands in the cache
 * halfway through used to take over, and the picture stopped and began again.
 *
 * Pure, so the choice is tested without a device.
 */
export type VideoMode = 'local' | 'stream' | 'cache' | 'wait';

export function chooseVideoMode(s: {
  cacheReady: boolean;
  hasToken: boolean;
  streamFailed: boolean;
  /** This video already started from the server. */
  streaming?: boolean;
}): VideoMode {
  if (s.streaming && s.hasToken && !s.streamFailed) return 'stream';
  if (s.cacheReady) return 'local';
  if (s.streamFailed) return 'cache';
  return s.hasToken ? 'stream' : 'wait';
}

export function streamHeaders(token: string): Record<string, string> {
  return { Authorization: `Bearer ${token}` };
}

/** Where the still of a video lives, from the video's own URL; null for anything else. */
export function posterPath(url: string): string | null {
  const id = url.match(/media\/([0-9a-f-]{36})\/file/i)?.[1];
  return id ? `/api/media/${id}/poster` : null;
}
