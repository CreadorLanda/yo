import { Directory, File, Paths } from 'expo-file-system';
import { PixelRatio, Platform } from 'react-native';

import { paintSvg } from './paint-svg';

/**
 * The drawings of the app as pictures: the faces of those with no photo, and
 * the pieces of the games.
 *
 * Drawn as SVG each of their shapes is a view, and all of them are filled in
 * one after the other by the thread that moves the screen: measured, a page of
 * faces held it for a third of a second each time it came in. Painting one
 * takes a millisecond or two, once. After that it is a file like any photo.
 */

/** Change it when the same name is to be another picture. */
const dir = () => new Directory(Paths.cache, 'painted-1');
/** Where each one is, or null for one that could not be made. */
const known = new Map<string, string | null>();
/** More than this and it starts again: they are made anew as they are seen. */
const MOST = 3000;
let tidied = false;

/**
 * The picture of a drawing, `w` by `h`, made now if there is none. Null when
 * there cannot be one: it is drawn as SVG then. `make` is only called for one
 * that was never painted, so what it takes to write the drawing is spent once.
 */
export function paintingOf(name: string, make: () => string, w: number, h: number): string | null {
  if (Platform.OS === 'web') return null;
  const ratio = PixelRatio.get();
  const [across, down] = [Math.round(w * ratio), Math.round(h * ratio)];
  if (!(across > 0 && down > 0)) return null;
  const key = `${name}-${across}x${down}`;
  const was = known.get(key);
  if (was !== undefined) return was;
  let uri: string | null = null;
  try {
    const file = new File(dir(), `${key}.png`);
    if (!file.exists) {
      const bytes = paintSvg(make(), across, down);
      if (bytes) {
        file.create({ intermediates: true, overwrite: true });
        file.write(bytes);
        uri = file.uri;
        tidyLater();
      }
    } else uri = file.uri;
  } catch (error) {
    console.warn('[painted] not painted', error);
  }
  known.set(key, uri);
  return uri;
}

/** The phone may throw away what is kept here. The next to ask has it painted again. */
export function forgetPainting(uri: string) {
  for (const [key, value] of known) if (value === uri) known.delete(key);
}

const names = new Map<string, string>();
/** A short name for a drawing, from what is in it. */
export function nameOf(svg: string): string {
  let name = names.get(svg);
  if (name === undefined) {
    let [a, b] = [0xdeadbeef, 0x41c6ce57];
    for (let i = 0; i < svg.length; i++) {
      const c = svg.charCodeAt(i);
      a = Math.imul(a ^ c, 2654435761);
      b = Math.imul(b ^ c, 1597334677);
    }
    name = (a >>> 0).toString(36) + (b >>> 0).toString(36);
    if (names.size >= 400) names.delete(names.keys().next().value!);
    names.set(svg, name);
  }
  return name;
}

function tidyLater() {
  if (tidied) return;
  tidied = true;
  setTimeout(tidyPaintings, 20_000, MOST);
}

/** Past `most` of them they all go. */
export function tidyPaintings(most: number) {
  try {
    const all = dir();
    if (!all.exists || all.list().length <= most) return;
    all.delete();
    known.clear();
  } catch (error) {
    console.warn('[painted] not tidied', error);
  }
}

/** Exposed for tests: as when the app opens. */
export function startAfresh() {
  known.clear();
  tidied = true;
}
