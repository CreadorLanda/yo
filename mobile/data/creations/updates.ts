import { getCreation } from '@/data/api/creations';
import { getTesting } from '@/data/api/testing';
import { getBaseUrl } from '@/data/api/client';
import { askedMore } from '@/data/creations/asking';
import { tellStopped } from '@/data/creations/grants';
import { bringVersion, examine, versionOf } from '@/data/creations/install';
import { allInstalled, changeInstalled, installed, type Installed, type Version } from '@/data/creations/installed';
import { readCreation } from '@/data/creations/model';
import { newlyAsked, PERMISSIONS, type Permission } from '@/data/creations/permissions';
import { stopped } from '@/data/creations/running';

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

/** What the person is to be told of, for a version that waits for them. */
export const moreOf = (it: Installed): { permissions: Permission[]; hosts: string[] } | null => (it.next && changeOf(it, it.next) === 'asks' ? newlyAsked(it, it.next) : null);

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
  if (it?.next?.ready && free(id) && changeOf(it, it.next) === 'quiet') take(id, []);
}

/** The person saw what is new. Said yes, the new one takes its place at once. */
export async function acceptMore(id: string): Promise<boolean> {
  const it = installed(id);
  if (!it?.next || changeOf(it, it.next) !== 'asks') return false;
  const allowed = await askedMore(id);
  if (!allowed) return false;
  take(id, allowed);
  return true;
}

/** `asked`: whoever has it open wants to know where it is now. */
async function look(it: Installed, asked = false): Promise<void> {
  if (it.channel === 'dev') return;
  const raw = await (it.channel === 'beta' ? getTesting(it.id) : getCreation(it.id));
  const c = readCreation(raw, getBaseUrl());
  if (!c) return;
  const seen = await examine(c, [it.channel]);
  // Whatever keeps the new one from opening, the one that is here goes on.
  if (!seen.ok) return;
  const version = versionOf(c, seen);
  const now = installed(it.id);
  if (!now) return;
  if (version.build === now.build) {
    // The rules of the page changed, and with them its address. The files are the same.
    if ((asked || free(it.id)) && (version.url !== now.url || version.closed !== now.closed || now.next)) changeInstalled(it.id, ({ next: _next, closed: _closed, ...same }) => ({ ...same, url: version.url, ...(version.closed ? { closed: version.closed } : {}) }));
    return;
  }
  if (now.next?.build !== version.build || !now.next.ready) await bring(it.id, version, c.news);
  settle(it.id);
}

async function bring(id: string, version: Version, news: { pt: string; en: string } | undefined): Promise<void> {
  const it = installed(id);
  if (!it) return;
  const next = { ...version, ...(news ? { news } : {}), ready: false };
  changeInstalled(id, (was) => ({ ...was, next }));
  await bringVersion(it, version);
  changeInstalled(id, (was) => (was.next?.build === version.build ? { ...was, next: { ...next, ready: true } } : was));
}

let looking: Promise<void> | null = null;

/** Asks the server about each one, by itself and slowly: it is not what the person opened the app for. */
export function lookForUpdates(): Promise<void> {
  looking ??= (async () => {
    for (const it of [...allInstalled()]) {
      // One that is off stays as it is: what could turn it on again is a new version, so that one is looked at too.
      const stop = stopped(it);
      if (stop && stop.why !== 'off') continue;
      await look(it).catch(() => {});
    }
  })().finally(() => {
    looking = null;
  });
  return looking;
}

export async function lookForUpdate(id: string): Promise<void> {
  const it = installed(id);
  if (it) await look(it, true);
}
