/**
 * Makes a project out of a template (sdk/cli/templates) and puts it together, as `zwo new` and `zwo dev` do. The
 * command line has tests of its own: these are for what is in the templates.
 */
import { build } from 'esbuild';
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { all, OLDEST } from '../../build.mjs';
import { folder } from './bench.mjs';

const here = import.meta.dirname;
export const TEMPLATES = path.join(here, '../../../cli/templates');
export const names = readdirSync(TEMPLATES).filter((name) => {
  const about = path.join(TEMPLATES, name, 'template.json');
  return existsSync(about) && JSON.parse(readFileSync(about, 'utf8')).kind === 'game';
});
const TEXT = /\.(ts|js|json|html|css|md|gd|tscn|tres|cfg|godot|cs|asmdef)$/;

/** Writes the project in `to`, as somebody would who called it like this. */
export function make(name, to, { id = 'ao.exemplo.jogo', title = 'O Jogo "D’Ela" & Companhia', creator = 'exemplo' } = {}) {
  rmSync(to, { recursive: true, force: true });
  mkdirSync(to, { recursive: true });
  cpSync(path.join(TEMPLATES, name), to, { recursive: true });
  rmSync(path.join(to, 'template.json'));
  if (existsSync(path.join(to, '_gitignore'))) renameSync(path.join(to, '_gitignore'), path.join(to, '.gitignore'));
  const html = (text) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
  const quoted = (text) => text.replace(/[\\'"`]/g, '\\$&');
  const as = {
    '.json': (text) => JSON.stringify(text).slice(1, -1),
    '.html': html,
    '.godot': quoted,
    '.cfg': quoted,
    '.cs': quoted,
    '.gd': quoted,
  };
  const walk = (dir) => {
    for (const file of readdirSync(dir)) {
      const at = path.join(dir, file);
      if (statSync(at).isDirectory()) walk(at);
      else if (TEXT.test(file)) {
        const say = as[path.extname(file)] ?? ((text) => text);
        const was = readFileSync(at, 'utf8');
        const now = was.replaceAll('{{id}}', id).replaceAll('{{name}}', say(title)).replaceAll('{{creator}}', say(creator));
        if (now !== was) writeFileSync(at, now);
      }
    }
  };
  walk(to);
  return to;
}

/** The files of the package of a project in `dir`. Packages that it needs are looked for in `modules` too. */
export async function put(dir, { minify = true, modules = [] } = {}) {
  const config = JSON.parse(readFileSync(path.join(dir, 'zwo.config.json'), 'utf8'));
  const files = folder(path.join(dir, config.build?.public ?? config.public));
  if (!config.build) return { ...folder(path.join(dir, config.out)), ...files };
  const sdk = path.join(dir, 'node_modules/@zwosocial/games');
  if (!existsSync(sdk)) {
    mkdirSync(path.join(sdk, 'dist'), { recursive: true });
    cpSync(path.join(here, '../../package.json'), path.join(sdk, 'package.json'));
    for (const [name, text] of Object.entries(await all())) writeFileSync(path.join(sdk, 'dist', name), text);
  }
  const { outputFiles } = await build({
    absWorkingDir: dir,
    entryPoints: [{ in: config.build.entry, out: path.basename(config.build.entry).replace(/\.ts$/, '') }],
    outdir: config.build.out,
    bundle: true,
    write: false,
    minify,
    legalComments: 'eof',
    target: OLDEST,
    nodePaths: modules,
    logLevel: 'error',
    // `await` at the top of a file came to phones in 2021. Inside a function every one of them takes it.
    format: 'esm',
    supported: { 'top-level-await': true },
    banner: { js: '"use strict";(async()=>{' },
    footer: { js: '})();' },
  });
  for (const f of outputFiles) files[path.relative(path.join(dir, config.build.out), f.path)] = Buffer.from(f.contents);
  return files;
}
