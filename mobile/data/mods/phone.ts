import { createAudioPlayer, type AudioPlayer } from 'expo-audio';
import * as Haptics from 'expo-haptics';
import * as ImagePicker from 'expo-image-picker';
import * as Location from 'expo-location';
import { router } from 'expo-router';
import { fetch } from 'expo/fetch';

import { appAlert } from '@/data/dialog-store';
import type { Answered, Asked } from '@/data/mods/host';
import { askNet, type Get } from '@/data/mods/net';
import { askRecording } from '@/data/mods/recording';
import { showToast } from '@/data/toast-store';
import { t } from '@/i18n';

/** What the phone does when a mod asks and the person said yes. The mod gets the result, and never the thing itself. */

/** The name goes first, so that nobody takes the words of a mod for the app's. */
export const toast = (name: string, words: string, kind: 'info' | 'success' | 'error'): void => void showToast(`${name}: ${words}`, kind);
/** Something that was touched in a mod went back to how it was, because it could not be told to the others. */
export const notSent = (name: string): void => toast(name, t('mods.not_sent'), 'error');

export const confirm = (name: string, q: { title: string; text?: string; yes?: string; no?: string; danger: boolean }): Promise<boolean> =>
  new Promise((done) => {
    appAlert(q.title, [q.text, t('mods.asks', { name })].filter(Boolean).join('\n\n'), [
      { text: q.no ?? t('mods.no'), style: 'cancel', onPress: () => done(false) },
      { text: q.yes ?? t('mods.yes'), style: q.danger ? 'destructive' : 'default', onPress: () => done(true) },
    ]);
  });

export function haptic(kind: 'light' | 'firm' | 'win'): void {
  const it =
    kind === 'win' ? Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success) : Haptics.impactAsync(kind === 'firm' ? Haptics.ImpactFeedbackStyle.Medium : Haptics.ImpactFeedbackStyle.Light);
  void it.catch(() => {});
}

const PLAYERS_MOST = 8;
const players = new Map<string, Map<string, AudioPlayer>>();
export function sound(id: string, what: 'play' | 'stop', uri: string | undefined, { volume, rate, loop }: { volume: number; rate: number; loop: boolean }): void {
  if (!uri) return;
  let own = players.get(id);
  if (!own) players.set(id, (own = new Map()));
  try {
    let player = own.get(uri);
    if (what === 'stop') return void player?.pause();
    if (!player) {
      if (own.size >= PLAYERS_MOST) {
        const [first, old] = own.entries().next().value!;
        old.remove();
        own.delete(first);
      }
      own.set(uri, (player = createAudioPlayer({ uri })));
    }
    player.volume = volume;
    player.loop = loop;
    player.setPlaybackRate(rate);
    void player.seekTo(0);
    player.play();
  } catch {
    // A file that this phone cannot play is only a sound that is not heard.
  }
}
/** It rests: nothing of it goes on playing. */
export function quiet(id: string): void {
  for (const player of players.get(id)?.values() ?? []) player.remove();
  players.delete(id);
}

let n = 0;
/** Under a name of this app, so that a mod learns nothing of where things are. */
function give(given: Map<string, string>, uri: string): string {
  const name = `kept:${(++n).toString(36)}${Math.random().toString(36).slice(2, 8)}`;
  given.set(name, uri);
  return name;
}

export async function photo(given: Map<string, string>): Promise<{ src: string; width: number; height: number } | null> {
  const { granted } = await ImagePicker.requestCameraPermissionsAsync();
  if (!granted) return null;
  const got = await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 0.8, exif: false });
  const it = got.canceled ? null : got.assets[0];
  return it ? { src: give(given, it.uri), width: it.width, height: it.height } : null;
}

export async function record(name: string, seconds: number, given: Map<string, string>): Promise<{ src: string; seconds: number } | null> {
  const got = await askRecording(name, seconds);
  return got ? { src: give(given, got.uri), seconds: got.seconds } : null;
}

export async function place(): Promise<{ latitude: number; longitude: number; accuracy: number } | null> {
  const { granted } = await Location.requestForegroundPermissionsAsync();
  if (!granted) return null;
  const { coords } = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
  return { latitude: coords.latitude, longitude: coords.longitude, accuracy: Math.round(coords.accuracy ?? 0) };
}

export const net = (request: Asked, hosts: readonly string[]): Promise<Answered> => askNet(request, hosts, fetch as unknown as Get);

export const openPage = (key: number): void => router.push(`/mods/page?key=${key}` as never);
