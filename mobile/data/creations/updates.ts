import { getCreation } from '@/data/api/creations';
import { getTesting } from '@/data/api/testing';
import { ApiError, getBaseUrl } from '@/data/api/client';
import { ageDoor } from '@/data/creations/age';
import { declaredAge } from '@/data/creations/age-store';
import { askedAge, askedMore } from '@/data/creations/asking';
import { tellStopped } from '@/data/creations/grants';
import { bringVersion, examine, versionOf } from '@/data/creations/install';
import { allInstalled, changeInstalled, installed, type Installed, type Version } from '@/data/creations/installed';
import { readCreation, type Age } from '@/data/creations/model';
import { newlyAsked, PERMISSIONS, type Permission } from '@/data/creations/permissions';
import { stopped } from '@/data/creations/running';
import { holdAccount, type Hold } from '@/data/creations/sitting';

/**
 * New versions of what is installed. The one that is in use goes on until it is
 * let go of, and one that wants more waits until the person has seen what is
 * new and said yes.
 */

/** `same`: nothing to do. `quiet`: it takes the place of this one by itself. `asks`: it wants more than was allowed. */
export type Change = 'same' | 'quiet' | 'asks';

type Asking = { build: string; permissions: readonly Permission[]; network: readonly string[] };

export function changeOf(it: Asking, now: Asking): Change {
  // Another build may have a lower number: a creator can go back to an older one.
  if (now.build === it.build) return 'same';
  const more = newlyAsked(it, now);
  return more.permissions.length || more.hosts.length ? 'asks' : 'quiet';
}

/**
 * It is for older people than the one that is here, and this person did not say
 * that they are old enough: nobody asked them, since that one was for anybody.
 */
const older = (it: Pick<Version, 'age'>, next: Pick<Version, 'age'>): boolean => next.age > it.age && ageDoor(next.age, declaredAge(), Date.now()) !== 'open';

/** Whether this other version of something waits for the person: it wants more, or it is for older people. */
export const waitsFor = (it: Installed, next: Version): boolean => changeOf(it, next) === 'asks' || (next.build !== it.build && older(it, next));
const waits = (it: Installed): boolean => !!it.next && waitsFor(it, it.next);

/** What the person is to be told of, for a version that waits for them. */
export const moreOf = (it: Installed): { permissions: Permission[]; hosts: string[]; age?: Age } | null =>
  it.next && waits(it) ? { ...newlyAsked(it, it.next), ...(older(it, it.next) ? { age: it.next.age } : {}) } : null;

/** The new one in the place of the old. What was allowed goes on, and what is new is as the person said. */
export function moved(it: Installed, allowed: readonly Permission[], at: number): Installed {
  if (!it.next) return it;
  const { news: _news, ready: _ready, ...version } = it.next;
  const { next: _next, closed: _closed, ...rest } = it;
  const more = newlyAsked(it, version);
  const asks = [...more.permissions, ...(more.hosts.length ? (['network'] as const) : [])].filter((p) => PERMISSIONS[p].when === 'first');
  const kept = Object.entries(it.grants).filter(([p]) => version.permissions.includes(p as Permission));
  return { ...rest, ...version, grants: { ...Object.fromEntries(kept), ...Object.fromEntries(asks.map((p) => [p, { yes: allowed.includes(p), at }])) } };
}

const inUse = new Map<string, number>();
const free = (id: string) => !inUse.get(id);

/** It is open: a new version waits. Returns how to let go of it. */
export function holdOpen(id: string): () => void {
  inUse.set(id, (inUse.get(id) ?? 0) + 1);
  let held = true;
  return () => {
    if (!held) return;
    held = false;
    inUse.set(id, Math.max(0, (inUse.get(id) ?? 1) - 1));
    if (free(id)) settle(id);
  };
}

const heard = new Set<(it: Installed) => void>();
/** A new version took the place of the old one: whoever draws from its files draws again. */
export const onUpdated = (listener: (it: Installed) => void): (() => void) => {
  heard.add(listener);
  return () => void heard.delete(listener);
};

export const tellUpdated = (it: Installed): void => heard.forEach((l) => l(it));

function take(id: string, allowed: readonly Permission[]): Installed | undefined {
  tellStopped(id);
  const now = changeInstalled(id, (it) => moved(it, allowed, Date.now()));
  if (now) tellUpdated(now);
  return now;
}

/** Puts the new one in its place, if it is here, wants nothing more, and nobody is using the old one. */
function settle(id: string): void {
  const it = installed(id);
  if (it?.next?.ready && free(id) && changeOf(it, it.next) === 'quiet' && !waits(it)) take(id, []);
}

/**
 * The person sees what is new. Said yes, the new one takes its place at once. A
 * yes is for the version that was shown: when another one came meanwhile, that
 * one is asked about.
 */
export async function acceptMore(id: string): Promise<boolean> {
  const held = holdAccount();
  for (;;) {
    const it = installed(id);
    if (!it?.next || !waits(it)) return false;
    if (older(it, it.next)) {
      if (ageDoor(it.next.age, declaredAge(), Date.now()) === 'ask') await askedAge();
      if (held.aborted || ageDoor(it.next.age, declaredAge(), Date.now()) !== 'open') return false;
    }
    const allowed = changeOf(it, it.next) === 'asks' ? await askedMore(it) : [];
    if (!allowed || held.aborted) return false;
    const now = installed(id);
    if (now?.build !== it.build || !now.next) return false;
    if (now.next.build !== it.next.build) continue;
    take(id, allowed);
    return true;
  }
}

/** `asked`: whoever has it open wants to know where it is now. */
async function look(it: Installed, asked = false): Promise<void> {
  if (it.over) return;
  const held = holdAccount();
  const raw = await (it.channel === 'beta' ? getTesting(it.id).catch((e: unknown) => outOfTest(it, e, held)) : getCreation(it.id));
  const c = readCreation(raw, getBaseUrl());
  if (!c) return;
  const seen = await examine(c, [it.channel]);
  // Whatever keeps the new one from opening, the one that is here goes on.
  if (!seen.ok) return;
  const version = versionOf(c, seen);
  const now = installed(it.id);
  // Taken away, tested instead, or of somebody else by now: this answer was not about that one.
  if (held.aborted || !now || now.over || now.channel !== it.channel) return;
  if (version.build === now.build) {
    // The rules of the page changed, and with them its address. The files are the same.
    if ((asked || free(it.id)) && (version.url !== now.url || version.closed !== now.closed || now.next)) changeInstalled(it.id, ({ next: _next, closed: _closed, ...same }) => ({ ...same, url: version.url, ...(version.closed ? { closed: version.closed } : {}) }));
    return;
  }
  if (now.next?.build !== version.build || !now.next.ready) await bring(it.id, version, c.news, held);
  if (!held.aborted) settle(it.id);
}

/**
 * The server knows of no test of theirs: it is over, or they were taken out of
 * it. Any other no, and any silence, says nothing of that.
 */
async function outOfTest(it: Installed, e: unknown, held: Hold): Promise<null> {
  if (!(e instanceof ApiError) || e.status !== 404 || e.code !== 'not_found' || held.aborted) throw e;
  await Promise.all([...ends].map((l) => l(it)));
  return null;
}
const ends = new Set<(it: Installed) => Promise<void>>();
/** Somebody is no longer in the test of something that is on this phone. */
export const onOutOfTest = (listener: (it: Installed) => Promise<void>): (() => void) => {
  ends.add(listener);
  return () => void ends.delete(listener);
};

async function bring(id: string, version: Version, news: { pt: string; en: string } | undefined, held: Hold): Promise<void> {
  const it = installed(id);
  if (!it) return;
  const next = { ...version, ...(news ? { news } : {}), ready: false };
  changeInstalled(id, (was) => ({ ...was, next }));
  await bringVersion(it, version, { signal: held });
  if (held.aborted) return;
  changeInstalled(id, (was) => (was.next?.build === version.build ? { ...was, next: { ...next, ready: true } } : was));
}

let looking: { all: boolean; done: Promise<void> } | null = null;

/** Asks the server about each one, by itself and slowly: it is not what the person opened the app for. `tests`: only what is under test, where somebody can be taken out of it. */
export function lookForUpdates({ tests = false } = {}): Promise<void> {
  // Asked about all of it while only the tests are looked at, the rest is still to do.
  if (looking) return looking.all || tests ? looking.done : looking.done.then(() => lookForUpdates());
  const done = (async () => {
    for (const it of allInstalled().filter((x) => !tests || x.channel === 'beta')) {
      // One that is off stays as it is: what could turn it on again is a new version, so that one is looked at too.
      const stop = stopped(it);
      if (stop && stop.why !== 'off' && stop.why !== 'withdrawn') continue;
      await look(it).catch(() => {});
    }
  })().finally(() => {
    looking = null;
  });
  looking = { all: !tests, done };
  return done;
}

export async function lookForUpdate(id: string): Promise<void> {
  const it = installed(id);
  if (it) await look(it, true);
}
