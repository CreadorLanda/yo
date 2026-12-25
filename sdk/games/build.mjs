/**
 * Writes what goes to npm, in dist/:
 *
 *   index.js, alone.js       for whoever has a bundler, with the types beside them
 *   zwo.js, zwo-alone.js     for a page without one: `<script src="zwo.js"></script>` makes `zwo`
 *   engine.js                for engines that bring their own page, like Godot and Unity
 *
 * What is "alone" stands in for the app on a page by itself, and is only fetched there.
 *
 *   node build.mjs           writes them
 *   node build.mjs --check   fails if a copy that lives in an engine's package is not this one
 */
import { build } from 'esbuild';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';

const here = import.meta.dirname;
const { version } = JSON.parse(readFileSync(path.join(here, 'package.json'), 'utf8'));

/** Android 11 came with Chrome 83, and the oldest iPhone that the app opens on has Safari 15.1. */
export const OLDEST = ['chrome83', 'safari15.1'];
/** What a page has to download before anything else. Minified, not compressed. */
export const MOST = 12 * 1024;
const LICENCE = `/*! @zwosocial/games ${version} MIT */`;
/** Where the engines carry a copy, because nothing but their own package reaches the game. */
const COPIES = ['../godot/addons/zwo/web/zwo-engine.js', '../unity/WebGLTemplates~/Zwo/zwo-engine.js'];

export async function pack(entry, format, name) {
  const { outputFiles } = await build({
    entryPoints: [path.join(here, 'src', entry)],
    bundle: true,
    minify: true,
    format,
    globalName: name,
    target: OLDEST,
    // Chrome knew `a?.b` from version 80 on. Until 91 it took `a?.(...b)` wrong, and nothing here is called like that.
    supported: { 'optional-chain': true, 'nullish-coalescing': true },
    // Names that only this package says to itself.
    mangleProps: /^(ask|hear|look|over|own|tell|tracks|who)$/,
    external: ['./alone.js'],
    banner: { js: LICENCE },
    legalComments: 'none',
    charset: 'utf8',
    write: false,
    absWorkingDir: here,
    logLevel: 'error',
  });
  return outputFiles[0].text;
}

/** Everything that goes in dist/, by name. */
export const all = async () => ({
  'index.js': await pack('index.ts', 'esm'),
  'alone.js': await pack('alone.ts', 'esm'),
  'zwo.js': await pack('script.ts', 'iife'),
  'zwo-alone.js': await pack('alone.ts', 'iife', 'zwoAlone'),
  ...(existsSync(path.join(here, 'src/engine.ts')) ? { 'engine.js': await pack('engine.ts', 'iife') } : {}),
});

if (process.argv[1] === import.meta.filename) {
  const files = await all();
  const engine = files['engine.js'];
  const stale = COPIES.filter((to) => {
    const file = path.join(here, to);
    return engine && existsSync(path.dirname(file)) && (!existsSync(file) || readFileSync(file, 'utf8') !== engine);
  });
  if (process.argv.includes('--check')) {
    if (stale.length) {
      console.error(`Not what is here: ${stale.join(', ')}. Run "bun run build" in sdk/games and commit what it writes.`);
      process.exit(1);
    }
  } else {
    const dist = path.join(here, 'dist');
    rmSync(dist, { recursive: true, force: true });
    mkdirSync(dist);
    for (const [name, text] of Object.entries(files)) {
      writeFileSync(path.join(dist, name), text);
      console.log(`${name}: ${(Buffer.byteLength(text) / 1024).toFixed(1)} KB`);
    }
    for (const to of stale) writeFileSync(path.join(here, to), engine);
    const tsc = createRequire(import.meta.url).resolve('typescript/bin/tsc');
    execFileSync(
      process.execPath,
      [tsc, '-p', here, '--noEmit', 'false', '--emitDeclarationOnly', '--declaration', '--outDir', dist],
      { stdio: 'inherit' },
    );
    // Only what a game sees: the rest of the types is ours.
    for (const name of readdirSync(dist))
      if (name.endsWith('.d.ts') && !['index.d.ts', 'types.d.ts'].includes(name)) rmSync(path.join(dist, name));
  }
}
