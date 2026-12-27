/**
 * Writes what goes to npm, in dist/:
 *
 *   index.js                 the kit, for whoever has a bundler, with the types beside it
 *   format.js                reading and writing worlds, with nothing that draws: for the Studio and `zwo check`
 *   testing.js               a world with no screen, for Node and Bun
 *   pieces.json              every piece by its id: its name, its size, its options and what it does
 *
 * three.js and @zwosocial/games are not in it: a game brings its own, once.
 *
 *   node build.mjs           writes them
 *   node build.mjs --check   puts a small game together as `zwo build` does, says what of it goes to the phone, and fails if the
 *                            kit weighs more than it may
 */
import { build } from 'esbuild';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { gzipSync } from 'node:zlib';

const here = import.meta.dirname;
const { version } = JSON.parse(readFileSync(path.join(here, 'package.json'), 'utf8'));
/** Android 11 came with Chrome 83, and the oldest iPhone that the app opens on has Safari 15.1. */
export const OLDEST = ['chrome83', 'safari15.1'];
/** What a phone may have to download for the kit and three.js, compressed as the server sends it. */
export const MOST = 1024 * 1024;
const LICENCE = `/*! @zwosocial/world ${version} MIT. With Rapier, by Dimforge, Apache-2.0. */`;
const PAGE = { supported: { 'optional-chain': true, 'nullish-coalescing': true }, target: OLDEST, platform: 'browser', external: ['three', 'three/*', '@zwosocial/games'] };

async function pack(entry, how = {}) {
  const { outputFiles } = await build({
    entryPoints: [path.join(here, 'src', entry)],
    bundle: true,
    minify: true,
    format: 'esm',
    ...PAGE,
    ...how,
    banner: { js: LICENCE },
    legalComments: 'none',
    charset: 'utf8',
    write: false,
    absWorkingDir: here,
    logLevel: 'error',
  });
  return outputFiles[0].text;
}

/** What there is to know of the pieces for whoever does not draw them, by id, as `readWorld` takes it. */
async function catalogue() {
  const { outputFiles } = await build({ entryPoints: [path.join(here, 'src/pieces/index.ts')], bundle: true, format: 'esm', platform: 'node', target: 'node20', write: false, absWorkingDir: here, logLevel: 'error' });
  const { PIECES } = await import(`data:text/javascript;base64,${Buffer.from(outputFiles[0].contents).toString('base64')}`);
  return Object.fromEntries(Object.values(PIECES).map(({ id, group, name, words, size, color, options, does, body }) => [id, { group, name, words, size, color, options, does, body }]));
}

/** Everything that goes in dist/, by name. */
export const all = async () => ({
  'index.js': await pack('index.ts'),
  'format.js': await pack('format.ts'),
  'testing.js': await pack('testing/index.ts', { platform: 'node', target: 'node20', supported: {}, external: ['three', 'three/*', '@zwosocial/games', 'esbuild'] }),
  'pieces.json': `${JSON.stringify(await catalogue())}\n`,
});

/** A game with one line in it, put together as the command line does it, and what each part of it weighs. */
export async function weigh() {
  const { outputFiles, metafile } = await build({
    stdin: { contents: "import { open } from './src/index.ts';\nvoid open({}, { together: true });", resolveDir: here, loader: 'ts' },
    bundle: true,
    minify: true,
    format: 'iife',
    target: OLDEST,
    supported: PAGE.supported,
    external: ['./alone.js'],
    legalComments: 'none',
    charset: 'utf8',
    write: false,
    metafile: true,
    outfile: 'game.js',
    absWorkingDir: here,
    logLevel: 'error',
  });
  const parts = {};
  const [out] = Object.values(metafile.outputs);
  for (const [file, { bytesInOutput }] of Object.entries(out.inputs)) {
    const part = /three\/examples/.test(file) ? 'three.js, for models' : /node_modules\/three/.test(file) ? 'three.js' : /physics\/bytes/.test(file) ? 'physics (Rapier)' : /games\/src/.test(file) ? '@zwosocial/games' : /src\/(seen|clay|look|land)/.test(file) ? 'what is seen' : /src\/pieces/.test(file) ? 'pieces' : 'what decides';
    parts[part] = (parts[part] ?? 0) + bytesInOutput;
  }
  return { text: outputFiles[0].text, parts, gz: gzipSync(outputFiles[0].contents, { level: 9 }).length };
}
const kb = (n) => `${(n / 1024).toFixed(0)} KB`;

if (process.argv[1] === import.meta.filename) {
  if (process.argv.includes('--check')) {
    const { text, parts, gz } = await weigh();
    for (const [name, n] of Object.entries(parts).sort((a, b) => b[1] - a[1])) console.log(`${name.padEnd(24)}${kb(n).padStart(9)}`);
    console.log(`${'all of it'.padEnd(24)}${kb(Buffer.byteLength(text)).padStart(9)}, and ${kb(gz)} to download`);
    if (gz > MOST) {
      console.error(`That is more than ${kb(MOST)}.`);
      process.exit(1);
    }
  } else {
    const dist = path.join(here, 'dist');
    rmSync(dist, { recursive: true, force: true });
    mkdirSync(dist);
    for (const [name, text] of Object.entries(await all())) {
      writeFileSync(path.join(dist, name), text);
      console.log(`${name}: ${kb(Buffer.byteLength(text))}, ${kb(gzipSync(text, { level: 9 }).length)} compressed`);
    }
    const tsc = createRequire(import.meta.url).resolve('typescript/bin/tsc');
    execFileSync(process.execPath, [tsc, '-p', path.join(here, 'tsconfig.build.json')], { stdio: 'inherit' });
    // Only what the three entries reach is kept. The sources say `.ts` to each other, and in a package it is `.js` that is looked for.
    const from = path.join(dist, 'all/world/src');
    const left = ['index.d.ts', 'format.d.ts', 'testing/index.d.ts'];
    const seen = new Set();
    while (left.length) {
      const name = left.pop();
      if (seen.has(name)) continue;
      seen.add(name);
      if (name.startsWith('..')) throw new Error(`The types reach ${name}, which is not in the package.`);
      const text = readFileSync(path.join(from, name), 'utf8').replace(/^(?!\s*\*)(.*?(?:from |import\()['"])(\.[^'"]*?)(?:\.ts)?(['"])/gm, (_, before, to, after) => {
        const folder = existsSync(path.join(from, path.dirname(name), to, 'index.d.ts')) && !existsSync(path.join(from, path.dirname(name), `${to}.d.ts`));
        const file = folder ? `${to}/index` : to;
        left.push(path.join(path.dirname(name), `${file}.d.ts`));
        return `${before}${file}.js${after}`;
      });
      const to = path.join(dist, 'types', name);
      mkdirSync(path.dirname(to), { recursive: true });
      writeFileSync(to, text);
    }
    rmSync(path.join(dist, 'all'), { recursive: true });
    console.log(`types: ${seen.size} files`);
  }
}
