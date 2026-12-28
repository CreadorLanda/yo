import { useSyncExternalStore } from 'react';
import { AppState } from 'react-native';

import { ApiError } from '@/data/api/client';
import { me, patchMe } from '@/data/api/users';
import { getCurrentUser } from '@/data/auth-store';
import { isLook, lookFor, writeLook } from '@/data/character/look';
import { connection } from '@/data/connection';
import { keep, readKept } from '@/data/web-games/keep';

/**
 * The character of whoever is signed in: what they look like in every 3D game
 * (docs/tech/worlds.md, 5.1). It is kept in their account, so that another
 * phone of theirs has it, and on this one, so that it is there with no network.
 * What was made without one is sent when there is one again, with the turn after
 * the last that this phone knows of. When another phone took that turn, what it
 * made stays, and this phone takes it.
 *
 * Until they make one they are the one that comes out of their id, which is
 * always the same.
 */
const FILE = 'character';
const FRESH_MS = 10 * 60_000;
/** The app came to the front: they may have been at the mirror of another phone. */
const SEEN_AGAIN_MS = 30_000;
/** A face of 128 points on each side is under this. */
const PICTURE_MOST = 40_000;

type Kept = {
  who: string;
  /** Null while they have made none. */
  look: string | null;
  /** The turn that the account had when this phone last heard of it. */
  turn?: number;
  /** The account does not have it yet. */
  waits?: boolean;
  /** Their face as the mirror last drew it, and of which look it is. */
  picture?: { of: string; is: string };
  /** They were told that they have one. */
  met?: boolean;
};

let kept: Kept | null = null;
let askedAt = 0;
const listeners = new Set<() => void>();

/** What the mirror draws, and nothing that leads anywhere. */
export const isFace = (v: unknown): v is string => typeof v === 'string' && v.length <= PICTURE_MOST && /^data:image\/(?:webp|png|jpeg);base64,[A-Za-z0-9+/=]+$/.test(v);
const picture = (v: unknown): Kept['picture'] => {
  const it = v as { of?: unknown; is?: unknown } | undefined;
  return isLook(it?.of) && isFace(it?.is) ? { of: it.of, is: it.is } : undefined;
};

const turnOf = (v: unknown): number => (typeof v === 'number' && Number.isSafeInteger(v) && v > 0 ? v : 0);
function mine(): Kept | null {
  const who = getCurrentUser()?.id;
  if (!who) return null;
  if (kept?.who === who) return kept;
  let was: Partial<Kept> = {};
  try {
    was = JSON.parse(readKept(FILE) ?? '{}') as Partial<Kept>;
  } catch {
    // Written halfway. The account has it.
  }
  if (was?.who !== who) was = {};
  kept = { who, look: isLook(was.look) ? was.look : null, turn: turnOf(was.turn), waits: was.waits === true, picture: picture(was.picture), met: was.met === true };
  askedAt = 0;
  return kept;
}
function put(next: Kept): void {
  kept = next;
  keep(FILE, JSON.stringify(next));
  listeners.forEach((l) => l());
}

/** What they look like now: what they made, or what comes out of their id. */
export function myLook(): string {
  const it = mine();
  return it?.look ?? writeLook(lookFor(it?.who ?? ''));
}
/** They made it themselves, and nothing of it is to be changed for them. */
export const madeLook = (): boolean => !!mine()?.look;
/** Their face, when the mirror has drawn this very look. */
export const myFace = (look = myLook()): string | undefined => {
  const it = mine();
  return it?.picture?.of === look ? it.picture.is : undefined;
};
/** They have made one, or were told that they have one: nothing is said of it again. */
export const hasMet = (): boolean => !!mine()?.look || !!mine()?.met;
export function meetCharacter(): void {
  const it = mine();
  if (it && !it.met) put({ ...it, met: true });
}

/** Another look, from now on and everywhere. With no network it waits here. */
export function setMyLook(look: string, face?: string): void {
  const it = mine();
  if (!it || !isLook(look)) return;
  const drawn = picture({ of: look, is: face });
  const same = it.look === look;
  if (same && (!drawn || drawn.is === it.picture?.is)) return;
  put({ ...it, look, met: true, waits: it.waits || !same, picture: drawn ?? (same ? it.picture : undefined) });
  if (!same) void send();
}
/** Only the picture: the mirror drew who they already were. */
export function setMyFace(of: string, face: string): void {
  const it = mine();
  const drawn = picture({ of, is: face });
  if (it && drawn && of === myLook() && drawn.is !== it.picture?.is) put({ ...it, picture: drawn });
}

let sending: Promise<void> | null = null;
function send(): Promise<void> {
  return (sending ??= (async () => {
    // Whatever was made last, also when it was made while another one was on its way.
    for (let it = mine(); it?.waits && it.look; it = mine()) {
      const { who, look } = it;
      const turn = turnOf(it.turn) + 1;
      let said: { look: string | null; turn: number; took: boolean };
      try {
        // A server from before there were turns says none.
        const { look_turn } = await patchMe({ look, look_turn: turn });
        said = { look, turn: turnOf(look_turn) || turn, took: true };
      } catch (e) {
        if (!(e instanceof ApiError) || e.code !== 'older') throw e;
        said = { look: isLook(e.data?.look) ? e.data.look : null, turn: turnOf(e.data?.look_turn), took: false };
      }
      const now = mine();
      if (now?.who !== who) return;
      // Made anew meanwhile, it goes with the next turn.
      if (now.look === look) put({ ...now, look: said.took ? look : said.look, turn: said.turn, waits: false });
      else put({ ...now, turn: said.turn });
    }
  })()
    .catch(() => {
      // No network, or a server from before this. It stays here, and goes when there is one again, or the next time that it is asked for.
    })
    .finally(() => {
      sending = null;
    }));
}

connection.subscribe(() => {
  if (connection.online && mine()?.waits) void send();
});

/** What another phone of theirs may have made. Asked when it matters, and not more than now and then. */
export async function freshenLook(): Promise<void> {
  const it = mine();
  if (!it) return;
  if (it.waits) return send();
  if (Date.now() - askedAt < FRESH_MS) return;
  askedAt = Date.now();
  try {
    const { id, look, look_turn } = await me();
    const now = mine();
    if (!now || now.who !== id || now.waits) return;
    const theirs = isLook(look) ? look : null;
    const turn = turnOf(look_turn);
    if (theirs !== now.look || turn !== now.turn) put({ ...now, look: theirs, turn, met: now.met || !!theirs });
  } catch {
    askedAt = 0;
  }
}

AppState.addEventListener('change', (state) => {
  if (state !== 'active' || Date.now() - askedAt < SEEN_AGAIN_MS || !getCurrentUser()) return;
  askedAt = 0;
  void freshenLook();
});

/** The files go with those of the games (`resetWebGames`). */
export function resetCharacter(): void {
  kept = null;
  askedAt = 0;
  listeners.forEach((l) => l());
}

export const onMyLook = (l: () => void) => {
  listeners.add(l);
  return () => void listeners.delete(l);
};
export const useMyLook = (): string => useSyncExternalStore(onMyLook, myLook, myLook);
