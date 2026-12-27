/**
 * Puts each game together and hands it to the server, which carries it inside
 * its own binary (server/internal/modules/webgames).
 *
 *   node build.mjs           writes what changed
 *   node build.mjs --check   fails if what the server carries is not what is here
 */
import { build } from 'esbuild';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const here = import.meta.dirname;
const out = path.join(here, '../server/internal/modules/webgames/content');
const check = process.argv.includes('--check');
const stale = [];

export const GAMES = ['papagaio', 'trumuno', 'kalandula', 'leba', 'tombo'];
/** A page of the house that is no game: the mirror where a person makes their character. */
export const PAGES = ['espelho'];

/**
 * A game made as creators make theirs begins at `src/main.ts` and waits there for its world. The oldest phones do not know a
 * file that waits, but they know a function that does.
 */
const WAITS = {
  format: 'esm',
  target: ['chrome83', 'safari15.1'],
  supported: { 'top-level-await': true },
  banner: { js: '"use strict";(async()=>{' },
  footer: { js: '})();' },
};

/** Every file of a game, as the server will hand it out. `entry`: another beginning, for a page that only makes pictures. */
export async function pack(id, dev = false, entry = 'src/main.ts') {
  const dir = path.join(here, id);
  const manifest = JSON.parse(readFileSync(path.join(dir, 'zwo-game.json'), 'utf8'));
  if (manifest.id !== id) throw new Error(`${id}: the manifest says ${manifest.id}`);
  const how = {
    bundle: true,
    minify: !dev,
    // A page of one's own has handles for tests and pictures; what is published has none.
    define: { DEV: String(dev) },
    // What stands in for the app on a page by itself. In the app nobody asks for it.
    external: ['./alone.js'],
    // three.js is MIT: its notice goes wherever it goes.
    legalComments: 'eof',
    target: 'es2020',
    write: false,
    logLevel: 'error',
    // The kit of worlds has a three.js of its own, which is the same one. It goes in once, and is not needed there to build this.
    alias: { three: path.join(here, 'node_modules/three'), 'three/addons': path.join(here, 'node_modules/three/examples/jsm') },
    // Where the sources are on this computer must not change what comes out.
    absWorkingDir: here,
  };
  const main = path.join(dir, entry);
  const { outputFiles } = await build(existsSync(main) ? { ...how, ...WAITS, entryPoints: [main] } : { ...how, entryPoints: [path.join(dir, 'src/page.ts')] });
  const files = {
    'game.js': Buffer.from(outputFiles[0].contents),
    'index.html': readFileSync(path.join(dir, 'index.html')),
    'zwo-game.json': Buffer.from(JSON.stringify(manifest)),
  };
  if (dev) {
    const alone = await build({ ...how, entryPoints: [path.join(here, '../sdk/games/src/alone.ts')], format: 'esm' });
    files['alone.js'] = Buffer.from(alone.outputFiles[0].contents);
  }
  // Models and pictures that a game brings as they are.
  const assets = path.join(dir, 'assets');
  if (existsSync(assets)) for (const f of readdirSync(assets)) files[f] = readFileSync(path.join(assets, f));
  const covers = path.join(dir, 'covers');
  if (existsSync(covers)) for (const f of readdirSync(covers)) files[f] = readFileSync(path.join(covers, f));
  return { manifest, files };
}

if (process.argv[1] === import.meta.filename) {
  for (const id of [...GAMES, ...PAGES]) {
    const { manifest, files } = await pack(id);
    const to = path.join(out, id);
    const was = existsSync(to) ? readdirSync(to) : [];
    for (const old of was.filter((f) => !(f in files))) {
      stale.push(`${id}/${old}`);
      if (!check) rmSync(path.join(to, old));
    }
    for (const [name, bytes] of Object.entries(files)) {
      const file = path.join(to, name);
      if (existsSync(file) && readFileSync(file).equals(bytes)) continue;
      stale.push(`${id}/${name}`);
      if (!check) {
        mkdirSync(to, { recursive: true });
        writeFileSync(file, bytes);
      }
    }
    const kb = Object.values(files).reduce((n, b) => n + b.length, 0) / 1024;
    console.log(`${id} ${manifest.release}: ${kb.toFixed(0)} KB`);
  }
  if (check && stale.length) {
    console.error(`The server carries something else: ${stale.join(', ')}. Run "bun run build" in games/ and commit what it writes.`);
    process.exit(1);
  }
}
