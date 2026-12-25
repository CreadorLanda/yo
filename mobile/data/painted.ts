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
/** How many times each was found missing. */
const missed = new Map<string, number>();
/** Missing more often than this, there is something wrong with it, and it is drawn. */
const TRIES = 2;
/** More than this and it starts again: they are made anew as they are seen. */
const MOST = 3000;
let tidied = false;

/**
 * The picture of a drawing, `w` by `h`, made now if there is none. Null when
 * there cannot be one: it is drawn as SVG then. `make` is only called for one
 * that was never painted, so what it takes to write the drawing is spent once.
 *
 * `gone` is an address given here that turned out to hold nothing: the phone
 * may throw away what is kept in this place. It is painted again, at another
 * one, since what shows it would not read the same address twice.
 */
export function paintingOf(name: string, make: () => string, w: number, h: number, gone: string | null = null): string | null {
  if (Platform.OS === 'web') return null;
  const ratio = PixelRatio.get();
  const [across, down] = [Math.round(w * ratio), Math.round(h * ratio)];
  if (!(across > 0 && down > 0)) return null;
  const key = `${name}-${across}x${down}`;
  const was = known.get(key);
  if (was !== undefined && (was === null || was !== gone)) return was;
  let uri: string | null = null;
  try {
    if (was) {
      missed.set(key, (missed.get(key) ?? 0) + 1);
      const bad = new File(was);
      if (bad.exists) bad.delete();
    }
    const times = missed.get(key) ?? 0;
    if (times <= TRIES) {
      const file = new File(dir(), times ? `${key}-${times}.png` : `${key}.png`);
      if (file.exists || keep(file, paintSvg(make(), across, down))) uri = file.uri;
    }
  } catch (error) {
    console.warn('[painted] not painted', error);
  }
  known.set(key, uri);
  return uri;
}

/** Written somewhere else first: half a picture must never be found in its place. */
function keep(file: File, bytes: Uint8Array): boolean {
  const draft = new File(`${file.uri}.new`);
  draft.create({ intermediates: true, overwrite: true });
  draft.write(bytes);
  // A phone with no room left writes what it can, and may not say so.
  if (draft.size !== bytes.length) {
    draft.delete();
    return false;
  }
  draft.move(file);
  tidyLater();
  return true;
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
  missed.clear();
  tidied = true;
}
