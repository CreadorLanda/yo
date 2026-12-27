import { Image, type ImageRef } from 'expo-image';
import { Dimensions, Platform } from 'react-native';
import { captureScreen, releaseCapture } from 'react-native-view-shot';

import type { Spot } from '@/components/motion/zoom';

/**
 * What a page that opens in place needs to know about the one it opens over:
 * where the thing touched is, and what is seen behind while it moves.
 *
 * On Android the page behind stays where it is and is seen through. An iPhone
 * takes it away as soon as a page covers it, and the way round that (a page
 * presented over another) would leave the app's own dialogs and banners with
 * nowhere to come up. So there a still picture of it is taken first.
 */

type Holder = {
  key: string;
  /** The page it is on: another one can have the same story in the same place. */
  screen: string;
  r: number;
  node: () => Measurable | null;
};
type Measurable = {
  measure: (done: (x: number, y: number, w: number, h: number, pageX: number, pageY: number) => void) => void;
  measureInWindow?: (done: (x: number, y: number, w: number, h: number) => void) => void;
};
type Door = {
  screen: string;
  from: Spot | null;
  behind: ImageRef | null;
  file: string | null;
  /** Only where the page behind is gone: where everything on it was. */
  were: Map<string, Spot> | null;
};

/** Longer than this and the finger notices that nothing has happened. */
const WAIT_MS = 220;

const holders = new Set<Holder>();
const doors = new Map<string, Door>();
let made = 0;

/** Says where a story or a photo is on the page. Returns how to take it back. */
export function holdSpot(holder: Holder): () => void {
  holders.add(holder);
  return () => {
    holders.delete(holder);
  };
}

function spotOf(holder: Holder): Promise<Spot | null> {
  return new Promise((done) => {
    const node = holder.node();
    if (!node) return done(null);
    // It never answers for something already taken down.
    const late = setTimeout(() => done(null), 80);
    const found = (x: number, y: number, w: number, h: number) => {
      clearTimeout(late);
      const glass = Dimensions.get('window');
      const midX = x + w / 2;
      const midY = y + h / 2;
      const seen = w > 0 && h > 0 && midX > 0 && midX < glass.width && midY > 0 && midY < glass.height;
      done(seen ? { x, y, w, h, r: Math.min(holder.r, w / 2, h / 2) } : null);
    };
    // In a browser `measure` adds up where the parents are, and is wrong about
    // a list that is drawn upside down, as the messages of a chat are.
    if (Platform.OS === 'web' && node.measureInWindow) node.measureInWindow(found);
    else node.measure((_x, _y, w, h, x, y) => found(x, y, w, h));
  });
}

/** A picture of the page as it is now, or null when it takes too long or cannot be had. */
function picture(): Promise<{ behind: ImageRef; file: string } | null> {
  return new Promise((done) => {
    let late = false;
    const timer = setTimeout(() => {
      late = true;
      done(null);
    }, WAIT_MS);
    captureScreen({ format: 'jpg', quality: 0.85, result: 'tmpfile' })
      .then(async (file) => {
        const behind = late ? null : await Image.loadAsync(file.startsWith('/') ? `file://${file}` : file).catch(() => null);
        clearTimeout(timer);
        if (late || !behind) {
          releaseCapture(file);
          done(null);
        } else done({ behind, file });
      })
      .catch(() => done(null));
  });
}

/**
 * Call it on the touch, before going to the page. Undefined: open it the plain
 * way. A browser does that with every page that does not ask for more: there,
 * as on Android, the page behind stays where it is.
 */
export async function openDoor(touched: Holder, { web = false }: { web?: boolean } = {}): Promise<string | undefined> {
  if (Platform.OS === 'web' && !web) return undefined;
  const from = await spotOf(touched);
  const door: Door = { screen: touched.screen, from, behind: null, file: null, were: null };
  if (Platform.OS === 'ios') {
    const others = [...holders].filter((h) => h.screen === touched.screen);
    const [shot, spots] = await Promise.all([picture(), Promise.all(others.map(spotOf))]);
    if (!shot) return undefined;
    door.behind = shot.behind;
    door.file = shot.file;
    door.were = new Map();
    others.forEach((h, i) => {
      const spot = spots[i];
      if (spot) door.were?.set(h.key, spot);
    });
    if (from) door.were.set(touched.key, from);
  }
  const id = String(++made);
  doors.set(id, door);
  return id;
}

/**
 * The same out of something that is on this page and is not what was touched: a
 * picture, from the button under it.
 */
export function openDoorAt(screen: string, key: string, how?: { web?: boolean }): Promise<string | undefined> {
  const holder = [...holders].find((h) => h.screen === screen && h.key === key);
  return holder ? openDoor(holder, how) : Promise.resolve(undefined);
}

export const doorOf = (id: string | undefined): Door | undefined => (id ? doors.get(id) : undefined);

/** Where something is right now on a page that is still there, if it can be seen. */
export async function spotOn(screen: string, key: string): Promise<Spot | null> {
  const spots = await Promise.all([...holders].filter((h) => h.key === key && h.screen === screen).map(spotOf));
  return spots.find((s) => s != null) ?? null;
}

/**
 * Where to go back to for what is on screen now, which may not be what was
 * touched. The first of `keys` that can be seen.
 */
export async function findSpot(id: string | undefined, keys: readonly string[]): Promise<Spot | null> {
  const door = doorOf(id);
  if (!door) return null;
  for (const key of keys) {
    const spot = door.were ? door.were.get(key) : await spotOn(door.screen, key);
    if (spot) return spot;
  }
  return null;
}

export function closeDoor(id: string | undefined) {
  const file = doorOf(id)?.file;
  if (file) releaseCapture(file);
  if (id) doors.delete(id);
}
