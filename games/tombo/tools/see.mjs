/** A picture of what the kandengues do: node tombo/tools/see.mjs OUT.png "do=stand,run,dive&cols=3" [wide] [high] */
import { build } from 'esbuild';
import { createServer } from 'node:http';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { openChrome } from '../../tools/chrome.mjs';

const here = import.meta.dirname;
const games = path.join(here, '../..');
const [out, query = '', wide = 1200, high = 800] = process.argv.slice(2);
const { outputFiles } = await build({ entryPoints: [path.join(here, 'see.ts')], bundle: true, format: 'esm', target: 'es2022', write: false, logLevel: 'error', absWorkingDir: games, alias: { three: path.join(games, 'node_modules/three'), 'three/addons': path.join(games, 'node_modules/three/examples/jsm') } });
const server = createServer((req, res) => {
  const name = new URL(req.url, 'http://x').pathname.slice(1);
  if (!name) return res.setHeader('content-type', 'text/html').end('<!doctype html><style>body{margin:0}canvas{width:100vw;height:100vh;display:block}</style><canvas></canvas><script type="module" src="see.js"></script>');
  if (name === 'see.js') return res.setHeader('content-type', 'text/javascript').end(outputFiles[0].contents);
  const file = path.join(here, '../assets', path.basename(name));
  return existsSync(file) ? res.end(readFileSync(file)) : res.writeHead(404).end();
}).listen(0, '127.0.0.1');
await new Promise((r) => server.once('listening', r));
const chrome = await openChrome();
const page = await chrome.page({ width: +wide, height: +high, scale: 1 });
await page.go(`http://127.0.0.1:${server.address().port}/?${query}`);
let done = 0;
for (const end = Date.now() + 60000; !done && Date.now() < end && !page.errors.some((e) => !/404/.test(e)); ) done = await new Promise((r) => setTimeout(r, 200)).then(() => page.run(() => window.done ?? 0));
writeFileSync(out, await page.shot());
console.log(done ? 'done' : 'never done', await page.run(() => window.done), page.errors.filter((e) => !/404/.test(e)).slice(0, 4).join('\n').slice(0, 1800));
await chrome.close();
server.close();
process.exit(done ? 0 : 1);
