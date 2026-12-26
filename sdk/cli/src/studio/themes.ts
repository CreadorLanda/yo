import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import type { Package } from '../files.ts';
import { editJson } from '../json.ts';
import type { Project } from '../project.ts';
import type { Manifest } from '../types.ts';

/** Where the file of a theme is written by its author: beside the manifest, or where the package itself is. */
export function themeFile(project: Project, name: string): string | null {
  for (const folder of [path.dirname(project.manifest), project.public, project.out]) {
    if (!folder) continue;
    const file = path.resolve(folder, name);
    // The name comes from a page: it must not lead out of the project.
    if (!path.relative(project.root, file).startsWith('..') && existsSync(file)) return file;
  }
  return null;
}

/** Writes what was changed in the panel, and leaves the rest of the file as its author wrote it. */
export function editTheme(project: Project, name: string, edits: unknown): boolean {
  const file = themeFile(project, name);
  if (!file || !Array.isArray(edits)) return false;
  const was = readFileSync(file, 'utf8');
  let text = was;
  for (const it of edits.slice(0, 200) as { path?: unknown; value?: unknown }[]) {
    const at = Array.isArray(it.path) ? it.path.filter((k): k is string => typeof k === 'string' && /^[A-Za-z]{1,40}$/.test(k)) : [];
    if (at.length < 2 || at[0] !== 'theme') continue;
    text = editJson(text, at, it.value);
  }
  if (text !== was) writeFileSync(file, text);
  return true;
}

/** The pictures that a theme can use: all of the package but those that are only for its page in the gallery. */
export function picturesOf(files: Package, manifest: Manifest | null): string[] {
  const shown = new Set([manifest?.icon, manifest?.cover, ...(Array.isArray(manifest?.screenshots) ? manifest.screenshots : [])]);
  return [...files.keys()].filter((f) => /\.(png|jpe?g|webp)$/i.test(f) && !shown.has(f)).sort();
}
