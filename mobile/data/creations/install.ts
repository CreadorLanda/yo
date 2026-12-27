import { bytesToUtf8 } from '@noble/hashes/utils';

import { countInstall } from '@/data/api/creations';
import { ageDoor } from '@/data/creations/age';
import { declaredAge } from '@/data/creations/age-store';
import type { Consent } from '@/data/creations/asking';
import { bringPackage, readSealed, Stopped, Tampered, Unreachable } from '@/data/creations/files';
import { tellStopped } from '@/data/creations/grants';
import { forgetInstalled, installed, installedUnder, putInstalled, type Installed, type Version } from '@/data/creations/installed';
import { dropKept } from '@/data/creations/kept';
import { fitsApp, manifestName, readManifest, type Manifest } from '@/data/creations/manifest';
import type { Creation } from '@/data/creations/model';
import { creationKeys, offList } from '@/data/creations/off-list';
import { PERMISSIONS, type Permission } from '@/data/creations/permissions';
import { isFolderOf, offReason, openSeal, sealFiles, TAKEN_BACK, type Channel, type Refusal, type Seal } from '@/data/creations/seal';
import { dropShelves, shelfOf } from '@/data/creations/shelf';
import { either, holdAccount } from '@/data/creations/sitting';
import { thisApp } from '@/data/creations/this-app';

/**
 * Looking at a version before anything of it opens, and bringing it to the
 * phone (docs/tech/creators.md, section 3). There is no other way in: the
 * gallery, a link, a test and the computer of a creator all come through here.
 */

/**
 * Why something cannot be opened. `manifest`: it was sealed, and says nothing
 * this app can open. `app`: it was made for a newer app. `away`: there is no
 * network to ask.
 */
export type Cannot = Refusal | 'manifest' | 'app' | 'off' | 'withdrawn' | 'age' | 'away';
export type Examined = { ok: true; seal: Seal; manifest: Manifest; text: string } | { ok: false; why: Cannot; reason?: string };

/** All that the answer depends on. A cache that forgot one of these would let in what it never looked at. */
type Looked = { of: Creation; channels: string; found: Promise<Examined> };
let looked: Looked[] = [];
const LOOKED_MOST = 60;

const sameVersion = (a: Creation, b: Creation) =>
  a.id === b.id && a.kind === b.kind && a.url === b.url && a.closed === b.closed && a.sealed?.key === b.sealed?.key && a.sealed?.signature === b.sealed?.signature && a.sealed?.seal === b.sealed?.seal;

async function look(c: Creation, channels: readonly Channel[]): Promise<Examined> {
  if (!c.sealed) return { ok: false, why: 'shape' };
  const opened = openSeal(c.sealed, { id: c.id, channels, keys: await creationKeys(), now: Date.now() });
  if (!opened.ok) return opened;
  const { seal } = opened;
  // The address is where the files come from, and for a game it is the only thing the phone can hold it to.
  if (seal.kind !== c.kind || !isFolderOf(c.url, seal) || (c.closed && !isFolderOf(c.closed, seal))) return { ok: false, why: 'other' };
  const name = manifestName(seal.kind);
  const shelf = shelfOf(seal.id, seal.hash, c.url);
  let bytes: Uint8Array | null = null;
  try {
    if (!(await shelf.has(name)) && seal.files.has(name)) await bringPackage({ shelf, files: new Map([[name, seal.files.get(name)!]]) });
    bytes = await readSealed(shelf, name, seal.files);
  } catch (e) {
    return { ok: false, why: e instanceof Tampered ? 'tree' : 'away' };
  }
  const text = bytes ? bytesToUtf8(bytes) : '';
  const manifest = readManifest(text, seal);
  if (!manifest) return { ok: false, why: 'manifest' };
  return fitsApp(manifest, thisApp()) ? { ok: true, seal, manifest, text } : { ok: false, why: 'app' };
}

/** Looked at once while the app is open, but for what was only a bad network. */
export async function examine(c: Creation, channels: readonly Channel[] = ['public']): Promise<Examined> {
  const known = looked.find((l) => l.channels === channels.join() && sameVersion(l.of, c));
  const found = known?.found ?? look(c, channels);
  if (!known) {
    looked = [...looked.slice(1 - LOOKED_MOST), { of: c, channels: channels.join(), found }];
    void found.then((r) => {
      if (!r.ok && (r.why === 'away' || r.why === 'key')) looked = looked.filter((l) => l.found !== found);
    });
  }
  const r = await found;
  if (!r.ok) return r;
  // These can change from one minute to the next, so they are looked at each time.
  const off = offReason(offList(), r.seal.id, r.seal.build);
  if (off !== null) return off === TAKEN_BACK ? { ok: false, why: 'withdrawn' } : { ok: false, why: 'off', reason: off };
  if (r.seal.expiresAt !== null && Date.now() >= r.seal.expiresAt) return { ok: false, why: 'expired' };
  return ageDoor(r.seal.age, declaredAge(), Date.now()) === 'closed' ? { ok: false, why: 'age' } : r;
}

export function versionOf(c: Creation, { seal, manifest, text }: Extract<Examined, { ok: true }>): Version {
  return {
    release: seal.release,
    build: seal.build,
    hash: seal.hash,
    channel: seal.channel,
    sealed: c.sealed!,
    manifest: text,
    url: c.url,
    ...(c.closed ? { closed: c.closed } : {}),
    // The names are the ones in the package: what is around them came with no seal.
    name: manifest.name,
    about: manifest.about,
    age: seal.age,
    ...(manifest.icon ? { icon: c.url + manifest.icon } : {}),
    ...(manifest.game?.cover ? { cover: c.url + manifest.game.cover } : c.cover ? { cover: c.cover } : {}),
    permissions: manifest.permissions,
    network: manifest.network,
    size: seal.size,
    ends: seal.expiresAt,
  };
}

/** What was allowed on the sheet, and what was not, as answers with a date. */
export function grantsFrom(permissions: readonly Permission[], allowed: readonly Permission[], at: number): Installed['grants'] {
  // What is asked later has no answer yet.
  const first = permissions.filter((p) => PERMISSIONS[p].when === 'first');
  return Object.fromEntries(first.map((p) => [p, { yes: allowed.includes(p), at }]));
}

/** The files of a version of something that is installed: to read them, checked, and to show its pictures. */
export function packageOf(it: Installed, version: Version = it) {
  const shelf = shelfOf(it.id, version.hash, version.url);
  const files = sealFiles(version.sealed);
  return {
    files,
    shelf,
    has: (path: string) => files.has(path),
    /** An address for a picture, a sound or a font that is in the package. */
    address: (path: string): string | null => (files.has(path) ? shelf.address(path) : null),
    /** Throws `Tampered` when it is no longer what was sealed. */
    bytes: (path: string): Promise<Uint8Array | null> => readSealed(shelf, path, files),
    text: async (path: string): Promise<string | null> => {
      const bytes = await readSealed(shelf, path, files);
      return bytes ? bytesToUtf8(bytes) : null;
    },
  };
}

type Bring = { onProgress?: (done: number) => void; signal?: { aborted: boolean } };

/** The files of a version. A game brings its own as it opens. */
export async function bringVersion(it: Pick<Installed, 'id' | 'kind'>, version: Version, how: Bring = {}): Promise<void> {
  if (it.kind === 'game') return;
  const was = installed(it.id);
  const files = sealFiles(version.sealed);
  const had = was && was.hash !== version.hash ? { shelf: shelfOf(was.id, was.hash, was.url), files: sealFiles(was.sealed) } : undefined;
  await bringPackage({ shelf: shelfOf(it.id, version.hash, version.url), files, ...(had ? { had } : {}), ...how });
}

export class CannotInstall extends Error {
  constructor(public why: Cannot, public reason?: string) {
    super(why);
  }
}

/** The person said yes. Throws `CannotInstall` when it is not to be opened, or `Stopped`, also when it is another person by the time it is here. */
export async function install(c: Creation, consent: Consent, { channels, over, ...how }: Bring & { channels?: readonly Channel[]; /** Only for as long as its page is open. */ over?: boolean } = {}): Promise<Installed> {
  const signal = either(holdAccount(), how.signal);
  const still = () => {
    if (signal.aborted) throw new Stopped();
  };
  const seen = await examine(c, channels);
  still();
  if (!seen.ok) throw new CannotInstall(seen.why, seen.reason);
  const version = versionOf(c, seen);
  try {
    await bringVersion(c, version, { ...how, signal });
  } catch (e) {
    if (e instanceof Tampered) throw new CannotInstall('tree');
    if (e instanceof Unreachable) throw new CannotInstall('away');
    throw e;
  }
  still();
  const now = Date.now();
  // Something that only lies over it is no yes to it.
  const was = over ? installed(c.id) : installedUnder(c.id);
  const it: Installed = {
    ...version,
    id: c.id,
    kind: seen.seal.kind,
    category: c.category,
    // Who made it is in the seal. The name they go by is only how it is said.
    by: { ...c.by, handle: seen.seal.creator },
    since: was?.since ?? now,
    used: was?.used ?? now,
    grants: grantsFrom(version.permissions, consent.allowed, now),
    shown: consent.shown,
    ...(over ? { over } : {}),
  };
  putInstalled(it);
  if (!was && it.channel === 'public') void countInstall(it.id).catch(() => {});
  return it;
}

/** It stops, and nothing of it stays: what it kept, its files, and what it was allowed. */
export async function uninstall(id: string): Promise<void> {
  const it = installedUnder(id);
  if (!it) return;
  const held = holdAccount();
  tellStopped(id);
  // First, or something could start it again while what it kept is wiped.
  forgetInstalled(id);
  await dropKept(it.kind, id, it.channel).catch(() => {});
  // Somebody else by now may have the same one, and brought again meanwhile, its files are of the new one.
  if (!held.aborted && !installedUnder(id)) dropShelves(id);
}
