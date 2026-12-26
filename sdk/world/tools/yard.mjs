/**
 * The yard: a world with one of everything, on a page of its own, for a person to try and for pictures to be taken of.
 *
 *   node tools/yard.mjs 58500          http://localhost:58500/ is one phone, and /two.html two of them in the same room
 */
import { build } from 'esbuild';
import { readFileSync, existsSync } from 'node:fs';
import { createServer } from 'node:http';
import path from 'node:path';

const here = import.meta.dirname;
const TYPES = { js: 'text/javascript', html: 'text/html; charset=utf-8', json: 'application/json', glb: 'model/gltf-binary', mp3: 'audio/mpeg' };

export async function pack(entry = 'yard/main.ts', minify = false) {
  const { outputFiles, metafile } = await build({
    entryPoints: { main: path.join(here, entry), alone: path.join(here, '../../games/src/alone.ts') },
    bundle: true,
    format: 'esm',
    splitting: false,
    target: 'es2022',
    minify,
    write: false,
    outdir: here,
    sourcemap: minify ? false : 'inline',
    logLevel: 'error',
    absWorkingDir: path.join(here, '..'),
    external: ['./alone.js'],
    metafile: true,
  });
  return { files: Object.fromEntries(outputFiles.map((f) => [path.basename(f.path), f.contents])), metafile };
}

export async function serve(port = 0, entry) {
  const { files } = await pack(entry);
  for (const name of ['index.html', 'two.html']) files[name] = readFileSync(path.join(here, 'yard', name));
  const server = createServer((req, res) => {
    const name = new URL(req.url, 'http://x').pathname.slice(1) || 'index.html';
    const world = path.join(here, '../worlds', name);
    const body = files[name] ?? (/^[\w.-]+$/.test(name) && existsSync(world) ? readFileSync(world) : null);
    if (!body) return res.writeHead(404).end();
    res.writeHead(200, { 'content-type': TYPES[name.split('.').pop()] ?? 'application/octet-stream', 'cache-control': 'no-store' }).end(body);
  });
  await new Promise((up) => server.listen(port, '127.0.0.1', up));
  return { url: `http://localhost:${server.address().port}/`, close: () => server.close() };
}

if (process.argv[1] === import.meta.filename) console.log((await serve(Number(process.argv[2] ?? 58500))).url);
