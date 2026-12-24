/**
 * Music under a story: a track from the person's own device, and the window
 * of it — as long as the story — that plays under it.
 *
 * The track travels as its own upload next to the story's picture or video,
 * never mixed into it: the viewer plays it from `startMs` and loops the
 * window for as long as the story is on screen.
 */
import * as DocumentPicker from 'expo-document-picker';

/** The track chosen in the composer, still on this device. */
export type StoryMusicDraft = {
  /** Local file URI. */
  uri: string;
  /** File name, for the upload. */
  name: string;
  mimeType: string;
  /** What the viewer reads on the story. */
  title: string;
  /** Where the window starts in the track. */
  startMs: number;
};

/** The track a published story carries. */
export type StoryMusic = {
  url: string;
  title: string;
  startMs: number;
};

/** The server's upload cap; a bigger file is refused before it is sent. */
export const MUSIC_MAX_BYTES = 25 * 1024 * 1024;
/** How long a photo or text story with music stays on screen. */
export const MUSIC_STILL_SEC = 15;
const TITLE_MAX = 120;

/** "02 - Some_Song (live).mp3" reads as "02 - Some Song (live)". */
export function musicTitleFromName(name: string): string {
  const base = name.split('/').pop() ?? '';
  const bare = base.replace(/\.[a-z0-9]{1,5}$/i, '');
  return bare.replace(/[_]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, TITLE_MAX);
}

/** The library knows both: "Song - Artist". */
export function musicTitle(song: string, artist: string): string {
  return [song, artist]
    .map((s) => s.replace(/\s+/g, ' ').trim())
    .filter(Boolean)
    .join(' - ')
    .slice(0, TITLE_MAX);
}

/**
 * How much of the track plays: the length of the story. A video sets its own
 * (stories stop at 30 s); a photo or text story with music lasts 15 s.
 */
export function musicWindowMs(kind: string, videoMs?: number): number {
  if (kind === 'video') return Math.min(30_000, Math.max(1_000, videoMs || 10_000));
  return MUSIC_STILL_SEC * 1000;
}

/** A start that keeps the whole window inside the track, to the tenth of a second. */
export function clampMusicStart(startMs: number, windowMs: number, trackMs: number): number {
  if (!(trackMs > windowMs)) return 0;
  const max = trackMs - windowMs;
  const s = Math.min(max, Math.max(0, Number.isFinite(startMs) ? startMs : 0));
  return Math.round(s / 100) * 100;
}

/** `1:07` */
export function formatMusicClock(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
}

/**
 * A waveform's bar heights, 0.2..1, the same every time for the same track.
 * Decoding the file for its real levels is work the picker does not need to
 * do: the bars are there to scroll against, not to be read.
 */
export function musicBars(seed: string, count: number): number[] {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  const out: number[] = [];
  let prev = 0.5;
  for (let i = 0; i < count; i++) {
    h ^= h << 13;
    h ^= h >>> 17;
    h ^= h << 5;
    const r = ((h >>> 0) % 1000) / 1000;
    // A slow swell under the noise, so it reads as phrases rather than static.
    const swell = 0.55 + 0.35 * Math.sin(i / 9 + (seed.length % 7));
    prev = prev * 0.45 + r * swell * 0.55 + 0.12;
    out.push(Math.min(1, Math.max(0.2, prev)));
  }
  return out;
}

export type MusicProblem = 'cancelled' | 'too_big' | 'failed' | 'no_sound' | 'denied' | 'protected';
export type PickedMusic = { ok: true; music: StoryMusicDraft } | { ok: false; reason: MusicProblem };

/** The system file picker, audio files only. */
export async function pickDeviceMusic(): Promise<PickedMusic> {
  try {
    const res = await DocumentPicker.getDocumentAsync({
      type: 'audio/*',
      multiple: false,
      copyToCacheDirectory: true,
    });
    const asset = res.canceled ? undefined : res.assets?.[0];
    if (!asset) return { ok: false, reason: 'cancelled' };
    if (asset.size != null && asset.size > MUSIC_MAX_BYTES) return { ok: false, reason: 'too_big' };
    const name = asset.name || asset.uri.split('/').pop() || 'track.m4a';
    return {
      ok: true,
      music: {
        uri: asset.uri,
        name,
        mimeType: asset.mimeType?.startsWith('audio/') ? asset.mimeType : 'audio/mpeg',
        title: musicTitleFromName(name),
        startMs: 0,
      },
    };
  } catch {
    return { ok: false, reason: 'failed' };
  }
}
