/**
 * Writing the chosen stretch of a video to a new file (#535).
 *
 * The native module is loaded when it is needed, not at start-up: an update
 * delivered over the air to a build made before it existed must not fail on
 * import, only on the one button that needs it, with a message.
 */
export type TrimmedVideo = { uri: string; durationMs: number };

export async function trimVideoFile(uri: string, startMs: number, endMs: number): Promise<TrimmedVideo | null> {
  try {
    const { MediaToolkit } = await import('react-native-media-toolkit');
    const out = await MediaToolkit.trimVideo(uri, { startTime: Math.round(startMs), endTime: Math.round(endMs) });
    if (!out?.uri) return null;
    return { uri: out.uri, durationMs: out.duration > 0 ? out.duration : endMs - startMs };
  } catch {
    return null;
  }
}
