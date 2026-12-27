/**
 * Puts the package together in dist/: the command in one file, the page of the
 * Studio, and what both take from the rest of the repository, so that a creator's
 * computer holds a game to the very rules of the server and speaks to it with
 * the very code of the app.
 *
 *   node build.mjs            once
 *   node build.mjs --watch    again on each change
 *   node build.mjs --pages    only the pages of the Studio, over what is there, for whoever works on them
 *   node build.mjs --size     what each piece weighs, and fails when one is too heavy
 */
import * as esbuild from 'esbuild';
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { gzipSync } from 'node:zlib';
import { lensEngine, lensFiles } from './studio/lens/build.mjs';
import { modPhone, modPhoneFiles } from './studio/mod-phone/build.mjs';
import { typefaces } from './studio/type.mjs';

const here = import.meta.dirname;
const repo = path.join(here, '../..');
const mobile = path.join(repo, 'mobile');
const dist = path.join(here, 'dist');
const watching = process.argv.includes('--watch');

/** The kit of worlds, with three.js and whatever else it stands on, is in its own folder and is the same for whoever asks. */
const world = path.join(here, '../world');
export const kit = {
  name: 'kit',
  setup(build) {
    build.onResolve({ filter: /^three(\/|$)/ }, ({ path: at, kind, pluginData }) => (pluginData === 'kit' ? undefined : build.resolve(at, { resolveDir: world, kind, pluginData: 'kit' })));
    build.onResolve({ filter: /^@zwosocial\/games$/ }, () => ({ path: path.join(here, '../games/src/index.ts') }));
  },
};
/** In kilobytes: the command as it is, and the Studio as a browser gets it from any server, compressed. */
const MOST = { 'zwo.mjs': [900, 'plain'], 'studio/studio.js': [220, 'gzip'], 'studio/world.js': [900, 'gzip'], 'studio/studio.css': [16, 'gzip'], 'studio/world.css': [8, 'gzip'], 'within.js': [6, 'plain'], 'studio/lens/engine.js': [70, 'gzip'] };

/** The app names its files from its own root. */
const app = {
  name: 'app',
  setup(build) {
    build.onResolve({ filter: /^@\// }, async ({ path: at, resolveDir, kind }) => {
      const got = await build.resolve(`./${at.slice(2)}`, { resolveDir: mobile, kind });
      return got.errors.length ? { errors: got.errors } : { path: got.path };
    });
    build.onResolve({ filter: /^react-native$/ }, () => ({ path: path.join(here, 'studio/shims/react-native.ts') }));
  },
};
// The app's own settings of TypeScript stand on a package that only it has installed.
const common = { bundle: true, logLevel: 'info', logOverride: { 'tsconfig.json': 'silent' }, legalComments: 'none', absWorkingDir: here };
const node = {
  ...common,
  platform: 'node',
  format: 'esm',
  target: 'node20',
  external: ['esbuild'],
  minifySyntax: true,
  minifyWhitespace: !watching,
  plugins: [app],
  tsconfigRaw: { compilerOptions: { strict: true } },
};

const builds = [
  { ...node, entryPoints: { zwo: 'src/main.ts' }, outExtension: { '.js': '.mjs' }, outdir: 'dist', banner: { js: '#!/usr/bin/env node' } },
  { ...node, entryPoints: { reporter: 'src/test/reporter.ts' }, outExtension: { '.js': '.mjs' }, outdir: 'dist' },
  { ...node, entryPoints: { test: 'src/test/index.ts' }, outExtension: { '.js': '.mjs' }, outdir: 'dist' },
  { ...node, entryPoints: { bench: 'studio/bench.ts' }, outExtension: { '.js': '.mjs' }, outdir: 'dist' },
  { ...node, entryPoints: { world: 'src/world/agent.ts' }, outExtension: { '.js': '.mjs' }, outdir: 'dist', minify: !watching, plugins: [app, kit] },
  { ...node, entryPoints: { 'check-worker': 'src/check-worker.ts' }, outExtension: { '.js': '.mjs' }, outdir: 'dist' },
  { ...common, entryPoints: { within: 'studio/within.ts' }, outdir: 'dist', format: 'iife', minify: true, target: 'es2020' },
  {
    ...common,
    // The editor of worlds is asked for only where there is one. What both use is in parts that both ask for.
    entryPoints: { studio: 'studio/main.tsx', world: 'studio/world/index.tsx' },
    outdir: 'dist/studio',
    format: 'esm',
    splitting: true,
    chunkNames: 'part-[hash]',
    jsx: 'automatic',
    minify: !watching,
    sourcemap: watching ? 'inline' : false,
    target: ['chrome100', 'firefox110', 'safari16'],
    define: { 'process.env.NODE_ENV': watching ? '"development"' : '"production"' },
    external: ['/type/*'],
    plugins: [app, kit],
    // The settings of the app's own TypeScript come from a package that only it has installed.
    tsconfigRaw: { compilerOptions: { strict: true, jsx: 'react-jsx' } },
  },
  modPhone(esbuild, { outdir: 'dist/studio', minify: !watching }),
  lensEngine({ ...common, plugins: [app] }, !watching),
];

function copyWhatIsNotOurs() {
  // Go makes the check that the server runs, and the page as it hands it out. Whoever has no Go keeps the one that is there.
  const made = spawnSync('sh', [path.join(repo, 'server/cmd/creations-wasm/build.sh')], { stdio: ['ignore', 'ignore', 'inherit'] });
  if (made.status && !existsSync(path.join(here, 'vendor/check.wasm')))
    throw new Error('The check of the server could not be built: it takes Go (https://go.dev/dl)');
  cpSync(path.join(here, 'test.d.ts'), path.join(dist, 'test.d.ts'));
  modPhoneFiles(path.join(dist, 'studio'));
  lensFiles(path.join(dist, 'studio'));
  cpSync(path.join(here, 'studio/index.html'), path.join(dist, 'studio/index.html'));
  cpSync(path.join(here, 'studio/world/pieces.webp'), path.join(dist, 'studio/pieces.webp'));
  cpSync(path.join(here, 'studio/world/begins'), path.join(dist, 'studio/begins'), { recursive: true });
  return typefaces(path.join(dist, 'studio'));
}

/** The SDKs go along, so that a game that was just made runs before anything is downloaded (src/carried.ts). */
function carrySdks() {
  for (const name of ['games', 'mod', 'world']) {
    const from = path.join(here, '..', name);
    if (!existsSync(path.join(from, 'package.json'))) continue;
    const { scripts, files = ['dist'] } = JSON.parse(readFileSync(path.join(from, 'package.json'), 'utf8'));
    if (!existsSync(path.join(from, 'node_modules'))) throw new Error(`Run "bun install" in sdk/${name} first`);
    const made = scripts?.build ? spawnSync(process.execPath, ['build.mjs'], { cwd: from, stdio: ['ignore', 'ignore', 'inherit'] }) : { status: 0 };
    if (made.status) throw new Error(`sdk/${name} does not build`);
    const to = path.join(dist, 'packages', name);
    for (const it of ['package.json', ...files])
      if (existsSync(path.join(from, it))) cpSync(path.join(from, it), path.join(to, it), { recursive: true });
  }
}

/** What an engine needs to know of us is part of its project. In the repository it is kept once, in the folder of the engine. */
function carryPlugins() {
  for (const [from, to] of [
    ['godot/addons/zwo', 'godot/addons/zwo'],
    ['unity', 'unity/Packages/com.zwosocial.games'],
  ]) {
    const [there, into] = [path.join(here, '..', from), path.join(here, 'templates', to)];
    if (!existsSync(there) || !existsSync(path.join(here, 'templates', to.split('/')[0]))) continue;
    rmSync(into, { recursive: true, force: true });
    // Without what an editor or a test leaves there. The names that end in ~ are for whoever has the package in their editor.
    cpSync(there, into, { recursive: true, filter: (file) => !/(\.import|\.uid|Tests~)$|[\\/](bin|obj)$/.test(file) });
  }
}

/** A script, and the parts that it asks for before it begins. */
function together(file, all = new Set()) {
  if (all.has(file)) return [];
  all.add(file);
  if (/studio[\\/][^\\/]+\.js$/.test(file))
    for (const [, part] of readFileSync(file, 'utf8').matchAll(/(?:from|import)\s*"\.\/(part-\w+\.js)"/g)) together(path.join(path.dirname(file), part), all);
  return [...all];
}
if (process.argv.includes('--size')) {
  let heavy = false;
  for (const [name, [most, how]] of Object.entries(MOST)) {
    const file = path.join(dist, name);
    if (!existsSync(file)) continue;
    const kb = together(file).reduce((n, f) => n + (how === 'gzip' ? gzipSync(readFileSync(f)).length : statSync(f).size), 0) / 1024;
    const over = kb > most;
    heavy ||= over;
    console.log(`${over ? '✕' : ' '} ${name.padEnd(18)} ${kb.toFixed(0).padStart(5)} KB of ${most} ${how === 'gzip' ? 'compressed' : ''}`);
  }
  process.exit(heavy ? 1 : 0);
}

if (process.argv.includes('--pages')) {
  const pages = builds.filter((b) => b.outdir === 'dist/studio' && 'studio' in b.entryPoints);
  await Promise.all(pages.map((b) => esbuild.build({ ...b, logLevel: 'warning' })));
  cpSync(path.join(here, 'studio/world/pieces.webp'), path.join(dist, 'studio/pieces.webp'));
  cpSync(path.join(here, 'studio/world/begins'), path.join(dist, 'studio/begins'), { recursive: true });
  process.exit(0);
}

rmSync(dist, { recursive: true, force: true });
mkdirSync(dist, { recursive: true });
writeFileSync(path.join(dist, 'package.json'), '{ "type": "module" }\n');
await copyWhatIsNotOurs();
carrySdks();
carryPlugins();
if (watching) for (const b of builds) await (await esbuild.context(b)).watch();
else await Promise.all(builds.map((b) => esbuild.build({ ...b, logLevel: 'warning' })));
