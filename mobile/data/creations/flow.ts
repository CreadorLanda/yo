import { useSyncExternalStore } from 'react';

import { getBaseUrl } from '@/data/api/client';
import { getTesting } from '@/data/api/testing';
import { ageDoor } from '@/data/creations/age';
import { declaredAge } from '@/data/creations/age-store';
import { askedAge, askedFirst, type Consent } from '@/data/creations/asking';
import { Stopped } from '@/data/creations/files';
import { loadCreation } from '@/data/creations/gallery';
import { CannotInstall, examine, install, type Cannot } from '@/data/creations/install';
import { installed, type Installed } from '@/data/creations/installed';
import { readCreation, type Age, type Creation } from '@/data/creations/model';
import type { Channel } from '@/data/creations/seal';
import { either, holdAccount } from '@/data/creations/sitting';
import { appAlert } from '@/data/dialog-store';
import { t } from '@/i18n';

/**
 * From the first touch to something that is installed: its page, whether it may
 * be opened, what it asks, and its files. It goes on by itself, so that leaving
 * the page does not undo it, and wherever its button is seen it shows how far it
 * has got.
 */
/** One at a time for each: a second touch hears of the same one. */
type Going = { by: string; coming: Promise<Installed | null>; stop: { aborted: boolean } };
const going = new Map<string, Going>();
/** How much of its files is here, while they come. */
const bringing = new Map<string, number>();
const listeners = new Set<() => void>();
const tell = () => listeners.forEach((l) => l());

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => void listeners.delete(l);
};
/** From 0 to 1 while its files come, and null at any other time. */
export const useBringing = (id: string): number | null => useSyncExternalStore(subscribe, () => bringing.get(id) ?? null, () => null);

/** Whatever it had got to, a question or a file: nothing of it comes any more. */
export function stopBringing(id: string): void {
  const it = going.get(id);
  if (it) it.stop.aborted = true;
}

/** Why something is off, as the team wrote it. A test that its creator took back has a word of its own on the list. */
export function sayCannot(name: string, why: Cannot, reason?: string): void {
  appAlert(t(`creations.cannot_${why}_title`, { name }), [t(`creations.cannot_${why}`, { name }), reason].filter(Boolean).join('\n\n'));
}

/** After a new version did not take its place: when it is for older people than they said, that is why. */
export function sayTooYoung(id: string, name: string): void {
  const next = installed(id)?.next;
  if (next && declaredAge() && ageDoor(next.age, declaredAge(), Date.now()) === 'closed') sayCannot(name, 'age');
}

/** Whether something for this age may be opened. Somebody who never said theirs is asked now. */
export async function oldEnough(age: Age): Promise<boolean> {
  const door = () => ageDoor(age, declaredAge(), Date.now());
  if (door() === 'ask') await askedAge();
  return door() === 'open';
}

const nothingToAsk = (c: Creation) => c.kind !== 'game' && !c.permissions.length;
const NOTHING: Consent = { allowed: [], shown: { picture: true } };

async function begin(c: Creation, channels: readonly Channel[], stop: { aborted: boolean }): Promise<Installed | null> {
  const signal = either(holdAccount(), stop);
  const enough = async (age: Age) => {
    const ok = await oldEnough(age);
    // Closed without an answer, there is nothing to say: they know what they did not say.
    if (!ok && !signal.aborted && declaredAge()) sayCannot(c.name, 'age');
    return ok && !signal.aborted;
  };
  if (!(await enough(c.age))) return null;
  const seen = await examine(c, channels);
  if (signal.aborted) return null;
  if (!seen.ok) {
    sayCannot(c.name, seen.why, seen.reason);
    return null;
  }
  // The age that counts is the one that was sealed. The one on its page came with no seal.
  if (seen.seal.age !== c.age && !(await enough(seen.seal.age))) return null;
  // What it asks for is what was sealed, whatever its page says.
  const consent = nothingToAsk({ ...c, permissions: seen.manifest.permissions }) ? NOTHING : await askedFirst({ ...c, name: seen.manifest.name, permissions: seen.manifest.permissions, network: seen.manifest.network }, seen.seal.channel !== 'public');
  if (!consent || signal.aborted) return null;
  const at = (done: number) => {
    if (signal.aborted) return;
    bringing.set(c.id, done);
    tell();
  };
  at(0);
  try {
    const it = await install(c, consent, { channels, signal, onProgress: at });
    // The knot is tied before the button says something else.
    if (c.kind !== 'game') await new Promise((r) => setTimeout(r, 420));
    return signal.aborted ? null : it;
  } catch (e) {
    if (e instanceof Stopped || signal.aborted) return null;
    if (!(e instanceof CannotInstall)) throw e;
    sayCannot(c.name, e.why, e.reason);
    return null;
  } finally {
    // Asked for again after it was stopped, this is no longer the one that is on its way.
    if (!going.has(c.id) || going.get(c.id)?.stop === stop) bringing.delete(c.id);
    tell();
  }
}

/** Brings a creation to this phone, asking what there is to ask. Null when it did not come to that. */
export function bringCreation(c: Creation, channels: readonly Channel[] = ['public']): Promise<Installed | null> {
  const already = going.get(c.id);
  if (already && !already.stop.aborted) return already.coming;
  const stop = { aborted: false };
  const coming = begin(c, channels, stop).finally(() => {
    if (going.get(c.id)?.stop === stop) going.delete(c.id);
  });
  going.set(c.id, { by: c.by.handle, coming, stop });
  return coming;
}

/** Everything of one creator. */
export function stopBringingOf(handle: string): void {
  for (const it of going.values()) if (it.by === handle) it.stop.aborted = true;
}

/** Sign-out: what was on its way was for whoever is leaving. */
export function resetBringing(): void {
  for (const it of going.values()) it.stop.aborted = true;
  going.clear();
  bringing.clear();
  tell();
}

/** The version that this person tests: the one that is here, or the last one there is. It takes the place of the one from the gallery. */
export async function haveTest(id: string, name: string): Promise<Installed | null> {
  const here = installed(id);
  if (here?.channel === 'beta') return here;
  const held = holdAccount();
  const c = await getTesting(id).then((raw) => readCreation(raw, getBaseUrl())).catch(() => null);
  if (held.aborted) return null;
  if (!c) {
    sayCannot(name, 'away');
    return null;
  }
  return bringCreation(c, ['beta']);
}

/** The one from the gallery, by its id: what is already here, or what the person says yes to now. */
export async function haveCreation(id: string, name: string): Promise<Installed | null> {
  const here = installed(id);
  if (here) return here;
  const held = holdAccount();
  const c = await loadCreation(id);
  if (held.aborted) return null;
  if (!c) {
    sayCannot(name, 'away');
    return null;
  }
  return bringCreation(c);
}
