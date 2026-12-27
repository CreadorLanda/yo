/**
 * Writing the chosen stretch of a video to a new file (#535).
 *
 * The native module is loaded when it is needed, not at start-up: an update
 * delivered over the air to a build made before it existed must not fail on
 * import, only on the one button that needs it, with a message.
 */
import type { Wear } from '@/data/lens/look';
import { prepareVideo } from '@/data/video-upload';

export type TrimmedVideo = { uri: string; durationMs: number };

/** `wear`: a filter that goes on it in the same pass. */
export async function trimVideoFile(uri: string, startMs: number, endMs: number, wear?: Wear): Promise<TrimmedVideo | null> {
  try {
    // Cut and encode down in one pass, so the video is only processed once.
    const out = await prepareVideo(uri, { startMs, endMs, spanMs: endMs - startMs, wear });
    if (out.uri === uri) return null;
    return { uri: out.uri, durationMs: out.durationMs ?? endMs - startMs };
  } catch {
    return null;
  }
}
