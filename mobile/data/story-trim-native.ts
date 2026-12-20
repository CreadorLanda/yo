/**
 * Writing the chosen stretch of a video to a new file (#535).
 *
 * The native module is loaded when it is needed, not at start-up: an update
 * delivered over the air to a build made before it existed must not fail on
 * import, only on the one button that needs it, with a message.
 */
import { prepareVideo } from '@/data/video-upload';

export type TrimmedVideo = { uri: string; durationMs: number };

export async function trimVideoFile(uri: string, startMs: number, endMs: number): Promise<TrimmedVideo | null> {
  try {
    // Cut and encode down in one pass, so the video is only processed once.
    const out = await prepareVideo(uri, { startMs, endMs, spanMs: endMs - startMs });
    if (out.uri === uri) return null;
    return { uri: out.uri, durationMs: out.durationMs ?? endMs - startMs };
  } catch {
    return null;
  }
}
