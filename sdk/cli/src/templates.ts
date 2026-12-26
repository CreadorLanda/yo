import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { TEMPLATES } from './places.ts';
import { KINDS, type Both, type Kind } from './types.ts';

/** Something that already runs, to start from. */
export type Template = {
  name: string;
  kind: Kind;
  engine?: string;
  title: Both;
  about: Both;
  order: number;
  folder: string;
  /** Another template that has all that this one does not: only what is its own is in its folder. */
  base?: string;
  /** What of that one is not in this one. */
  without?: string[];
  /** The world that it is about. The Studio begins a new one from it. */
  world?: string;
};

export function templates(folder = TEMPLATES): Template[] {
  if (!existsSync(folder)) return [];
  const all = readdirSync(folder, { withFileTypes: true }).flatMap((it): Template[] => {
    const file = path.join(folder, it.name, 'template.json');
    if (!it.isDirectory() || !existsSync(file)) return [];
    const said = JSON.parse(readFileSync(file, 'utf8')) as Omit<Template, 'name' | 'folder'>;
    return [{ ...said, order: said.order ?? 99, name: it.name, folder: path.join(folder, it.name) }];
  });
  return all.sort((a, b) => KINDS.indexOf(a.kind) - KINDS.indexOf(b.kind) || a.order - b.order || a.name.localeCompare(b.name));
}

/** What is made out of a template: where each file goes, and where it is. */
export function filesOf(it: Template, all = templates()): Map<string, string> {
  const out = new Map<string, string>();
  const go = (dir: string, within: string) => {
    for (const f of readdirSync(dir, { withFileTypes: true })) {
      const at = within ? `${within}/${f.name}` : f.name;
      if (f.isDirectory()) {
        if (f.name !== 'node_modules' && f.name !== 'dist') go(path.join(dir, f.name), at);
      } else if (at !== 'template.json') out.set(at, path.join(dir, f.name));
    }
  };
  const base = it.base && all.find((t) => t.name === it.base);
  if (base) go(base.folder, '');
  for (const at of it.without ?? []) out.delete(at);
  go(it.folder, '');
  return out;
}

/** The name as part of a path or an id: small letters, digits and dashes. */
export const slugOf = (name: string): string =>
  name
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40)
    .replace(/-+$/, '');

/** The country the computer is set to, as the first part of an id: `ao`, `pt`. The rest of the world has `app`. */
export function countryOf(env: NodeJS.ProcessEnv = process.env, system = () => Intl.DateTimeFormat().resolvedOptions().locale): string {
  for (const tag of [env.LC_ALL, env.LANG, system()]) {
    const country = /^[a-z]{2,3}[_-]([A-Z]{2})\b/.exec(tag ?? '')?.[1];
    if (country) return country === 'GB' ? 'uk' : country.toLowerCase();
  }
  return 'app';
}

/** An id for something new: where it is from, whose it is and what it is called (contract, 1.1). */
export function idFor(name: string, whose: string, country = countryOf()): string {
  const mine = slugOf(whose).slice(0, 24) || 'eu';
  const id = `${country}.${mine}.${slugOf(name) || 'jogo'}`.slice(0, 64).replace(/[-.]+$/, '');
  return /^(app\.(zwo|yo)\b|zwo\.|com\.(zwo|zwosocial))/.test(id) ? `app.x-${mine}.${slugOf(name)}` : id;
}

type Said = { id: string; name: string; creator: string; slug: string };
/** The words of the person, safe inside the kind of file they go in. */
export function fill(text: string, file: string, given: Said): string {
  const safe = (v: string): string => {
    if (/\.(json|webmanifest)$/.test(file)) return JSON.stringify(v).slice(1, -1);
    if (/\.(html?|svg|xml)$/.test(file)) return v.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
    if (/\.([cm]?[jt]sx?|gd|cs|godot|cfg)$/.test(file)) return v.replace(/[\\'"`]/g, '\\$&').replaceAll('${', '\\${');
    return v;
  };
  return text.replace(/\{\{(id|name|creator|slug)\}\}/g, (_, key: keyof Said) => safe(given[key]));
}
