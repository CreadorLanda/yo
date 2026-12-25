import { drawnFrom, readDesign } from '@/data/creations/design';
import { onDevMode, devMode } from '@/data/creations/dev-mode';
import { Tampered } from '@/data/creations/files';
import { tellStopped } from '@/data/creations/grants';
import { CannotInstall, examine, install, packageOf, type Cannot } from '@/data/creations/install';
import { allInstalled, changeInstalled, forgetWork, installed, type Installed } from '@/data/creations/installed';
import type { Manifest } from '@/data/creations/manifest';
import { isRaw, readCreation, said, type Creation, type Kind } from '@/data/creations/model';
import { readFinding, readSession, type Finding, type Session } from '@/data/creations/studio-model';
import { tellUpdated } from '@/data/creations/updates';
import type { ThemePack } from '@/data/theme-model';
import { endThemeTrial } from '@/data/theme-store';

/**
 * A folder on a computer, open on the phone of whoever makes it
 * (docs/tech/creators.md, section 4.6). It comes in by the same door as
 * everything else: with a seal, held to what the seal says, and asking for
 * what it does. What is different is who it is for, that it changes at each
 * save, and that nothing of it stays once it is closed.
 */
export type Work = Session & { findings: Finding[]; creation: Creation | null };

/** What the server says of a session. What it is of is read from its seal, which is only believed once it was opened. */
export function readWork(raw: unknown, api: string): Work | null {
  const session = readSession(raw);
  if (!session || !isRaw(raw)) return null;
  const findings = Array.isArray(raw.findings) ? raw.findings.slice(0, 200).flatMap((f) => readFinding(f) ?? []) : [];
  let creation: Creation | null = null;
  try {
    const seal: unknown = typeof raw.seal === 'string' ? JSON.parse(raw.seal) : null;
    if (isRaw(seal)) {
      const name = session.name || String(seal.id);
      creation = readCreation({ ...raw, id: seal.id, kind: seal.kind, release: seal.release, name, about: { pt: name, en: name }, age_rating: seal.age_rating, size: seal.size, creator: { handle: seal.creator, name: seal.creator }, permissions: seal.permissions, network: seal.network }, api);
    }
  } catch {
    // With no seal that can be read there is nothing to open, and the page says so.
  }
  return { ...session, findings, creation: creation?.kind === session.kind ? creation : null };
}

export type OpenWork = { turn: number; kind: Kind; it: Installed; manifest: Manifest; /** What a theme looks like. */ design?: ThemePack };
export type Opened = { ok: true; open: OpenWork } | { ok: false; why: Cannot; reason?: string };

/** Looks at the last save and puts it in the place of the one before. What was allowed, and refused, stays as it was. */
export async function openWork(work: Work): Promise<Opened> {
  const { creation } = work;
  if (!creation) return { ok: false, why: 'shape' };
  const seen = await examine(creation, ['dev']);
  if (!seen.ok) return seen;
  const before = installed(creation.id);
  const was = before?.channel === 'dev' ? before : null;
  try {
    // Whoever made it is the one who is trying it: all of it is on, and each thing can be turned off.
    const allowed = seen.manifest.permissions.filter((p) => was?.grants[p]?.yes ?? true);
    await install(creation, { allowed, shown: was?.shown ?? { picture: true } }, { channels: ['dev'] });
  } catch (e) {
    if (e instanceof CannotInstall) return { ok: false, why: e.why, reason: e.reason };
    throw e;
  }
  const it = changeInstalled(creation.id, (now) => ({ ...now, grants: { ...was?.grants, ...now.grants } }))!;
  if (was && was.build !== it.build) {
    tellStopped(it.id);
    tellUpdated(it);
  }
  const open: OpenWork = { turn: work.turn, kind: it.kind, it, manifest: seen.manifest };
  if (it.kind !== 'theme') return { ok: true, open };
  const design = await designOf(it, seen.manifest).catch((e: unknown) => {
    if (e instanceof Tampered) return null;
    throw e;
  });
  return design ? { ok: true, open: { ...open, design } } : { ok: false, why: 'manifest' };
}

async function designOf(it: Installed, manifest: Manifest): Promise<ThemePack | null> {
  const files = packageOf(it);
  const text = manifest.mod?.theme ? await files.text(manifest.mod.theme) : null;
  const read = text ? readDesign(text, { id: it.id, name: it.name, by: it.by.name, about: said(it.about, 'en') }) : null;
  return read && drawnFrom({ ...read, pictures: Object.fromEntries(Object.entries(read.pictures).filter(([, path]) => files.has(path))) }, (path) => files.address(path)!);
}

/** It stops, and what it lay over is there again. */
export function closeWork(id: string): void {
  if (installed(id)?.channel !== 'dev') return;
  tellStopped(id);
  if (installed(id)?.kind === 'theme') endThemeTrial();
  forgetWork(id);
}

/** With developer mode off nothing from a computer goes on. */
export const watchWork = (): (() => void) =>
  onDevMode(() => {
    if (!devMode().mode) for (const it of [...allInstalled()]) if (it.channel === 'dev') closeWork(it.id);
  });
