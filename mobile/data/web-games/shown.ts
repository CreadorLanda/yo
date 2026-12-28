import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';

import { getCurrentUser } from '@/data/auth-store';
import { lookFor, writeLook } from '@/data/character/look';
import { freshenLook, myLook } from '@/data/character/store';
import { ask, may, shownTo } from '@/data/creations/grants';
import { isHouse } from '@/data/creations/model';
import { ensureLocal, mediaIdFromURL } from '@/data/media-cache';
import { guiseIn, personIn } from '@/data/mods/ids';
import { NAMELESS, type Card, type Shown } from '@/data/web-games/who';

/**
 * How people are shown to a game (docs/tech/creators.md, 5.3): an id that leads to
 * nobody, a name, and a small picture in the message itself. An address would tell
 * whoever keeps it who looks, and when.
 *
 * Each phone says how its own person is to be shown, and only that. The picture is
 * made by whoever sees it, from the one that the server lets them see: somebody
 * who shows theirs to contacts alone shows it to nobody else through a game.
 */
const SIDE = 96;
const KEPT = 40;

const made = new Map<string, Promise<string | undefined>>();

async function make(url: string): Promise<string | undefined> {
  try {
    const media = mediaIdFromURL(url);
    const uri = media ? await ensureLocal(media, { mime: 'image/jpeg' }) : url;
    if (!uri) return undefined;
    const whole = await ImageManipulator.manipulate(uri).renderAsync();
    const side = Math.min(whole.width, whole.height);
    const square = await ImageManipulator.manipulate(whole)
      .crop({ originX: Math.floor((whole.width - side) / 2), originY: Math.floor((whole.height - side) / 2), width: side, height: side })
      .resize({ width: SIDE, height: SIDE })
      .renderAsync();
    const { base64 } = await square.saveAsync({ format: SaveFormat.JPEG, compress: 0.7, base64: true });
    return base64 ? `data:image/jpeg;base64,${base64.replace(/^data:[^,]*,/, '')}` : undefined;
  } catch {
    // Without a picture there is still a name.
    return undefined;
  }
}

/** Somebody's picture, small, made once for as long as it is the same one. */
export function smallPicture(url: string | null | undefined): Promise<string | undefined> {
  if (!url) return Promise.resolve(undefined);
  let it = made.get(url);
  if (!it) {
    if (made.size >= KEPT) made.delete(made.keys().next().value!);
    made.set(url, (it = make(url)));
    // The network may have been away. It is tried again the next time.
    void it.then((picture) => !picture && made.delete(url));
  }
  return it;
}

/** The games that asked who plays because they draw people. To no other does a character go. */
const draw = new Set<string>();
const hears = new Set<() => void>();
export const onDraws = (l: () => void): (() => void) => {
  hears.add(l);
  return () => void hears.delete(l);
};

/**
 * What they said that they are (`g`) is for our own games, and for no other: a game of a creator is told what to draw, and not that.
 * The rest of the text stays as it is, also what this app does not know. The colours have no small letters.
 */
const untold = (look: string): string => look.replace(/g\d{1,3}/g, '');

/** The character of this person in one game: theirs, or one that is only of that game when they do not show theirs to it. */
export const lookTo = (game: string, theirs = shownTo(game).look): string =>
  theirs ? (isHouse(game) ? myLook() : untold(myLook())) : writeLook(lookFor(guiseIn(game, getCurrentUser()?.id ?? '')));

/** What the others at a table are told of me. */
export function myCard(game: string): Card {
  if (may(game, 'profile.basic') !== 'yes') return { name: NAMELESS, picture: false };
  const { name, picture } = shownTo(game);
  return { name: name || NAMELESS, picture, ...(draw.has(game) ? { look: lookTo(game) } : {}) };
}

/** A game that draws people waits this long for what another phone of this person may have changed. */
const FRESHENS_WITHIN = 700;

/** Who plays, as the game asks it. The person may be asked whether it may know. */
export async function whoPlays(game: string, { draws = false } = {}): Promise<Shown> {
  const me = getCurrentUser();
  await ask(game, 'profile.basic');
  if (draws && !draw.has(game)) {
    draw.add(game);
    hears.forEach((l) => l());
  }
  if (draws) await Promise.race([freshenLook(), new Promise((done) => setTimeout(done, FRESHENS_WITHIN))]);
  const { name, picture, look } = myCard(game);
  const avatar = picture ? await smallPicture(me?.avatar_uri) : undefined;
  return { id: personIn(game, me?.id ?? ''), name, ...(avatar ? { avatar } : {}), ...(draws && look ? { look } : {}) };
}
