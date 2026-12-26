import { existsSync, readFileSync, realpathSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import type { Package } from '../files.ts';
import { editJson } from '../json.ts';
import type { Project } from '../project.ts';
import type { Manifest } from '../types.ts';

/** Where the file of a theme is written by its author: beside the manifest, or where the package itself is. */
function themeFile(project: Project, name: string): string | null {
  const root = realpathSync(project.root);
  for (const folder of [path.dirname(project.manifest), project.public, project.out]) {
    const file = folder && path.resolve(folder, name);
    if (!file || !existsSync(file)) continue;
    // Neither its name nor a link may lead out of the project.
    const within = path.relative(root, realpathSync(file));
    if (!within.startsWith('..') && !path.isAbsolute(within)) return file;
  }
  return null;
}

/** Writes what was changed in the panel, and leaves the rest of the file as its author wrote it. */
export function editTheme(project: Project, name: unknown, edits: unknown): boolean {
  const file = typeof name === 'string' ? themeFile(project, name) : null;
  if (!file || !Array.isArray(edits)) return false;
  const was = readFileSync(file, 'utf8');
  let text = was;
  for (const it of edits.slice(0, 200) as unknown[]) {
    const { path: at, value } = (typeof it === 'object' && it !== null ? it : {}) as { path?: unknown; value?: unknown };
    if (
      !Array.isArray(at) ||
      at.length < 2 ||
      at[0] !== 'theme' ||
      !at.every((k): k is string => typeof k === 'string' && /^[A-Za-z]{1,40}$/.test(k))
    )
      continue;
    text = editJson(text, at, value);
  }
  if (text !== was) writeFileSync(file, text);
  return true;
}

/** The pictures that a theme can use: all of the package but those that are only for its page in the gallery. */
export function picturesOf(files: Package, manifest: Manifest | null): string[] {
  const shown = new Set([manifest?.icon, manifest?.cover, ...(Array.isArray(manifest?.screenshots) ? manifest.screenshots : [])]);
  return [...files.keys()].filter((f) => /\.(png|jpe?g|webp)$/i.test(f) && !shown.has(f)).sort();
}
