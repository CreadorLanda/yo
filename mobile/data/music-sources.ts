/**
 * Where a story's music can come from: the iPhone's own library, the sound of
 * a video, or a file.
 */
import { File } from 'expo-file-system';
import * as ImagePicker from 'expo-image-picker';
import { Platform } from 'react-native';
import { NitroModules } from 'react-native-nitro-modules';

import { MUSIC_MAX_BYTES, musicTitle, pickDeviceMusic, type PickedMusic } from '@/data/story-music';
import { untag } from '@/data/untag-media';
import { t } from '@/i18n';
import { musicLibraryAvailable, pickFromMusicLibrary } from '@/modules/music-library';

export type MusicSource = 'library' | 'video' | 'files';

/** Only what this phone's build can do: asking for a missing native piece closes the app. */
export function musicSources(): MusicSource[] {
  const sources: MusicSource[] = [];
  if (musicLibraryAvailable) sources.push('library');
  if (canTakeSound()) sources.push('video');
  return [...sources, 'files'];
}

function canTakeSound(): boolean {
  if (Platform.OS === 'web') return false;
  try {
    return NitroModules.hasHybridObject('MediaToolkit');
  } catch {
    return false;
  }
}

/** `onWorking` is called once something was chosen and there is a wait ahead. */
export async function pickMusic(source: MusicSource, onWorking?: () => void): Promise<PickedMusic> {
  const picked =
    source === 'library' ? await fromLibrary() : source === 'video' ? await fromVideo(onWorking) : await pickDeviceMusic();
  // Whatever it came from, the file is our own copy.
  if (picked.ok) untag(picked.music.uri);
  return picked;
}

async function fromLibrary(): Promise<PickedMusic> {
  try {
    const song = await pickFromMusicLibrary();
    if (!song) return { ok: false, reason: 'cancelled' };
    return sound(song.uri, musicTitle(song.title, song.artist));
  } catch (e) {
    const code = e && typeof e === 'object' && 'code' in e ? String((e as { code: unknown }).code) : '';
    return { ok: false, reason: code === 'ERR_MUSIC_DENIED' ? 'denied' : code === 'ERR_MUSIC_PROTECTED' ? 'protected' : 'failed' };
  }
}

async function fromVideo(onWorking?: () => void): Promise<PickedMusic> {
  let uri: string;
  try {
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['videos'],
      allowsMultipleSelection: false,
      // Only its sound is wanted: the picture is not worth converting.
      preferredAssetRepresentationMode: ImagePicker.UIImagePickerPreferredAssetRepresentationMode.Current,
    });
    const asset = res.canceled ? undefined : res.assets?.[0];
    if (!asset) return { ok: false, reason: 'cancelled' };
    uri = asset.uri;
  } catch {
    return { ok: false, reason: 'failed' };
  }
  onWorking?.();
  try {
    const { MediaToolkit } = await import('react-native-media-toolkit');
    const out = await MediaToolkit.extractAudio(uri, {});
    return sound(out.uri, t('stories.music_video_sound'));
  } catch {
    // Neither system says which it was, and a video without sound is the usual one.
    return { ok: false, reason: 'no_sound' };
  }
}

function sound(uri: string, title: string): PickedMusic {
  const size = new File(uri).size;
  if (!size) return { ok: false, reason: 'failed' };
  if (size > MUSIC_MAX_BYTES) return { ok: false, reason: 'too_big' };
  return { ok: true, music: { uri, name: uri.split('/').pop() || 'music.m4a', mimeType: 'audio/mp4', title, startMs: 0 } };
}
