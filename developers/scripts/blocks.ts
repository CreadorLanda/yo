/**
 * The blocks of code of the pages, for whoever builds them (test-code.ts), takes
 * pictures of them (pictures.ts) or gives them to a machine to read (gen-llms.ts).
 *
 * What is written after the language of a block says what it is part of:
 *
 *   ```tsx title="src/main.tsx" project="poll"     a file of a project of this page
 *   ```json title="public/zwo-mod.json" project="poll"
 *                                                  the same. Only the fields that are there
 *                                                  change, so a page shows one line of it
 *                                                  `called="…"` is the name that people see
 *                                                  `of="creations/…"` goes on with the one of another page
 *   ```ts                                          a piece, that has to build by itself
 *   ```ts none="why"                               not looked at, and why
 *
 * A piece may use names that the page explained in words. They are declared in a
 * comment over the block, which nobody reads on the page:
 *
 *   {/* with: declare const music: HTMLAudioElement; *\/}
 *
 * and `with everywhere:`, at the top, is for all the pieces of a page.
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

export const ROOT = join(import.meta.dir, '..');
export const REPO = join(ROOT, '..');
export const LANGS = ['en', 'pt'] as const;
export type Lang = (typeof LANGS)[number];
/** Where the pages of a language are. */
export const PAGES: Record<Lang, string> = { en: join(ROOT, 'docs'), pt: join(ROOT, 'i18n/pt/docusaurus-plugin-content-docs/current') };

export type Block = {
  lang: Lang;
  /** `creations/mods/message`. */
  page: string;
  /** From the root of the repository, and the line of the first one of the code. */
  file: string;
  line: number;
  language: string;
  title?: string;
  project?: string;
  none?: string;
  /** The page that the project is of, when it is another one. */
  of?: string;
  /** The name of the project, as people see it. */
  called?: string;
  /** Declared over the block. */
  before: string;
  text: string;
};

export function pagesIn(folder: string): string[] {
  return readdirSync(folder)
    .flatMap((name) => {
      const at = join(folder, name);
      return statSync(at).isDirectory() ? pagesIn(at) : /\.mdx?$/.test(name) ? [at] : [];
    })
    .sort();
}

const FENCE = /^(\s*)(`{3,})\s*(\w*)\s*(.*)$/;
const WITH = /(?:\{\/\*|<!--)\s*with:\s*([\s\S]*?)\s*(?:\*\/\}|-->)\s*$/;
const WITH_ALL = /(?:\{\/\*|<!--)\s*with everywhere:\s*([\s\S]*?)\s*(?:\*\/\}|-->)/;

export function blocksOf(file: string, lang: Lang): Block[] {
  const lines = readFileSync(file, 'utf8').split('\n');
  const page = file.startsWith(PAGES[lang]) ? relative(PAGES[lang], file).replace(/\.mdx?$/, '') : relative(REPO, file);
  const found: Block[] = [];
  const everywhere = WITH_ALL.exec(lines.join('\n'))?.[1] ?? '';
  for (let i = 0; i < lines.length; i++) {
    const open = FENCE.exec(lines[i]);
    if (!open) continue;
    const [, indent, ticks, language, meta] = open;
    let end = i + 1;
    while (end < lines.length && lines[end].trim() !== ticks) end++;
    if (end === lines.length) throw new Error(`${relative(REPO, file)}:${i + 1}: this block is never closed`);
    const said = Object.fromEntries([...meta.matchAll(/(\w+)="([^"]*)"/g)].map((m) => [m[1], m[2]]));
    found.push({
      lang, page, language, title: said.title, project: said.project, none: said.none, called: said.called, of: said.of,
      file: relative(REPO, file),
      line: i + 2,
      before: [everywhere, WITH.exec(lines.slice(Math.max(0, i - 40), i).join('\n').trimEnd())?.[1]].filter(Boolean).join('\n'),
      text: lines.slice(i + 1, end).map((l) => (l.startsWith(indent) ? l.slice(indent.length) : l.trimStart())).join('\n'),
    });
    i = end;
  }
  return found;
}

/** What an agent reads instead of the portal. It is in English, and its code is held to the same. */
const FOR_AGENTS = [join(REPO, 'sdk/CREATORS.md'), ...pagesIn(join(REPO, 'sdk/skills'))];
/**
 * Every block of the half of the portal that is about creations. The reference is made from the types,
 * by gen-reference.ts, and is not something that anybody would build.
 */
export const creationBlocks = (lang: Lang): Block[] =>
  [...pagesIn(join(PAGES[lang], 'creations')), ...(lang === 'en' ? FOR_AGENTS : [])].flatMap((file) => blocksOf(file, lang)).filter((b) => !b.page.startsWith('creations/reference/'));
