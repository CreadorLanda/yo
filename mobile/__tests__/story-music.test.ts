import { describe, expect, mock, test } from 'bun:test';

mock.module('expo-document-picker', () => ({ getDocumentAsync: async () => ({ canceled: true }) }));

const { clampMusicStart, formatMusicClock, musicBars, musicTitle, musicTitleFromName, musicWindowMs } = await import(
  '@/data/story-music'
);

describe('story music', () => {
  test('title is the file name without extension or underscores', () => {
    expect(musicTitleFromName('02 - Some_Song (live).mp3')).toBe('02 - Some Song (live)');
    expect(musicTitleFromName('/x/y/track.m4a')).toBe('track');
    expect(musicTitleFromName('no-extension')).toBe('no-extension');
    expect(musicTitleFromName('a'.repeat(200) + '.mp3')).toHaveLength(120);
  });

  test('a library song is named with its artist', () => {
    expect(musicTitle('Kalemba', 'Buraka')).toBe('Kalemba - Buraka');
    expect(musicTitle(' Kalemba ', '')).toBe('Kalemba');
    expect(musicTitle('', '')).toBe('');
    expect(musicTitle('a'.repeat(200), 'b')).toHaveLength(120);
  });

  test('window is the story length', () => {
    expect(musicWindowMs('image')).toBe(15_000);
    expect(musicWindowMs('text')).toBe(15_000);
    expect(musicWindowMs('video', 7_400)).toBe(7_400);
    expect(musicWindowMs('video', 90_000)).toBe(30_000);
    expect(musicWindowMs('video')).toBe(10_000);
  });

  test('start keeps the whole window inside the track', () => {
    expect(clampMusicStart(50_000, 15_000, 60_000)).toBe(45_000);
    expect(clampMusicStart(-5, 15_000, 60_000)).toBe(0);
    expect(clampMusicStart(12_345, 15_000, 60_000)).toBe(12_300);
    // A track shorter than the story plays from the top and loops.
    expect(clampMusicStart(3_000, 15_000, 9_000)).toBe(0);
    expect(clampMusicStart(3_000, 15_000, 0)).toBe(0);
    expect(clampMusicStart(Number.NaN, 15_000, 60_000)).toBe(0);
  });

  test('clock', () => {
    expect(formatMusicClock(0)).toBe('0:00');
    expect(formatMusicClock(67_900)).toBe('1:07');
  });

  test('bars are stable per track and in range', () => {
    const a = musicBars('song.mp3', 80);
    expect(a).toEqual(musicBars('song.mp3', 80));
    expect(a).not.toEqual(musicBars('other.mp3', 80));
    expect(a.every((v) => v >= 0.2 && v <= 1)).toBe(true);
  });
});
