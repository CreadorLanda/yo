/**
 * A sticker's optional sound (#462).
 *
 * The sound is a short audio file stored as media next to the sticker image.
 * Sending a sticker links both files to the message (so the people in the
 * chat, and only they, may fetch them) and puts the sound's address in the
 * message body beside the image's. A phone that does not know the extra field
 * reads the image address only and shows the sticker as it always did.
 *
 * Pure, so the rules run under the test runner.
 */
export const STICKER_AUDIO_MAX_MS = 6000;
export const STICKER_AUDIO_MAX_BYTES = 300 * 1024;

export type RecordingCheck = 'ok' | 'empty' | 'too_long' | 'too_big';

/** Whether a recorded clip may become a sticker's sound. */
export function checkRecording(clip: { durationMs: number; bytes?: number }): RecordingCheck {
  if (!(clip.durationMs > 0)) return 'empty';
  // A little slack: the recorder stops a moment after the limit is reached.
  if (clip.durationMs > STICKER_AUDIO_MAX_MS + 400) return 'too_long';
  if (clip.bytes != null && clip.bytes > STICKER_AUDIO_MAX_BYTES) return 'too_big';
  return 'ok';
}

/** The message body for a sticker: its image, and its sound when it has one. */
export function encodeStickerContent(url: string, audioUrl?: string | null): string {
  return JSON.stringify({ url, caption: '', ...(audioUrl ? { audio: audioUrl } : {}) });
}

/** The sound address in a sticker message body, or null. Anything odd is no sound. */
export function stickerAudioOf(content: string): string | null {
  const trimmed = content.trim();
  if (!trimmed.startsWith('{')) return null;
  try {
    const o = JSON.parse(trimmed) as { audio?: unknown };
    return typeof o.audio === 'string' && /\/api\/media\/[0-9a-f-]{36}\/file$/i.test(o.audio) ? o.audio : null;
  } catch {
    return null;
  }
}

/** The media a sticker message links: the image, then the sound. */
export function stickerMediaIds(sticker: { media_id: string; audio_media_id?: string | null }): string[] {
  return sticker.audio_media_id ? [sticker.media_id, sticker.audio_media_id] : [sticker.media_id];
}

/** What a button on a sticker does when pressed, from what is playing now. */
export function nextPlayState(s: { playing: boolean; finished: boolean }): 'play' | 'stop' | 'replay' {
  if (s.playing) return 'stop';
  return s.finished ? 'replay' : 'play';
}
