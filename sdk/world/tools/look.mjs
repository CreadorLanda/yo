/**
 * Pictures of what is seen, taken with a Chrome that has no window:
 *
 *   node tools/look.mjs sheet nature            every piece of a group, near and far away
 *   node tools/look.mjs one tree.baobab         one piece from four sides
 *   node tools/look.mjs place largo --look sunset   a world of worlds/, from where one begins
 *   node tools/look.mjs open                    the page for whoever wants to walk around in it
 *
 * What comes after goes into the address of the page: `--look sunset --dark --main FF7A59 --out /tmp/x.png`.
 */
import { build } from 'esbuild';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { openChrome } from '../../../games/tools/chrome.mjs';

const here = import.meta.dirname;
export const OUT = process.env.LOOK_OUT ?? path.join(tmpdir(), 'zwo-look');
const TYPES = { js: 'text/javascript', html: 'text/html; charset=utf-8', json: 'application/json' };

export async function serve(port = 0) {
  const { outputFiles } = await build({
    entryPoints: [path.join(here, 'page/main.ts')],
    bundle: true,
    format: 'esm',
    target: 'es2022',
    write: false,
    sourcemap: 'inline',
    logLevel: 'error',
    absWorkingDir: here,
  });
  const files = {
    'main.js': outputFiles[0].contents,
    'index.html':
      '<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Zwo</title><style>html,body{margin:0;height:100%;overflow:hidden;background:#fff;font:600 12px system-ui,sans-serif;color:#fff}canvas{position:fixed;inset:0;display:block}#words{position:fixed;inset:0;pointer-events:none}#words b{position:absolute;font-weight:600;text-shadow:0 0 3px #000,0 0 3px #000;white-space:pre}</style><link rel="icon" href="data:,"><script>onerror=(m)=>{globalThis.done="error: "+m};onunhandledrejection=(e)=>{globalThis.done="error: "+e.reason}</script><canvas></canvas><div id="words"></div><script type="module" src="main.js"></script>',
  };
  return new Promise((up) => {
    const server = createServer((req, res) => {
      const name = new URL(req.url, 'http://x').pathname.slice(1) || 'index.html';
      const world = path.join(process.env.LOOK_WORLDS ?? path.join(here, '../worlds'), path.basename(name));
      if (name.endsWith('.world.json') && existsSync(world)) return res.writeHead(200, { 'content-type': TYPES.json, 'cache-control': 'no-store' }).end(readFileSync(world));
      if (!files[name]) return res.writeHead(404).end();
      res.writeHead(200, { 'content-type': TYPES[name.split('.').pop()], 'cache-control': 'no-store' }).end(files[name]);
    });
    server.listen(port, '127.0.0.1', () => up({ url: `http://127.0.0.1:${server.address().port}/`, close: () => server.close() }));
  });
}

/** `--a b --c` as an address: `a=b&c=`. */
export function options(args) {
  const [rest, given] = [[], {}];
  for (let i = 0; i < args.length; i++) {
    if (!args[i].startsWith('--')) rest.push(args[i]);
    else given[args[i].slice(2)] = args[i + 1] && !args[i + 1].startsWith('--') ? args[++i] : '';
  }
  return { rest, given };
}

/** Opens the page as many times as there are pictures to take, and one Chrome for all of them. */
export async function take(shots) {
  const site = await serve(Number(process.env.LOOK_PORT ?? 58600));
  const chrome = await openChrome();
  const said = [];
  try {
    for (const { width = 1170, height = 1100, scale = 1, out, ...q } of shots) {
      const page = await chrome.page({ width, height, scale, touch: false });
      page.on('Runtime.consoleAPICalled', (e) => console.log(...e.args.map((a) => a.value ?? a.description)));
      const from = Date.now();
      await page.go(`${site.url}?${new URLSearchParams(q)}`);
      const answer = await page.run(async () => {
        const until = Date.now() + 240000;
        while (!globalThis.done && Date.now() < until) await new Promise((r) => setTimeout(r, 40));
        return globalThis.done ?? 'never done';
      });
      const file = path.isAbsolute(out) ? out : path.join(OUT, out);
      mkdirSync(path.dirname(file), { recursive: true });
      writeFileSync(file, await page.shot('png'));
      if (page.errors.length) console.error(page.errors.slice(0, 6).join('\n').slice(0, 4000));
      console.log(`${file} (${((Date.now() - from) / 1000).toFixed(1)} s) ${typeof answer === 'string' ? answer : JSON.stringify(answer)}`);
      said.push(answer);
      await page.close();
    }
  } finally {
    await chrome.close();
    site.close();
  }
  return said;
}

if (process.argv[1] === import.meta.filename) {
  const { rest, given } = options(process.argv.slice(2));
  const [what = 'sheet', which = ''] = rest;
  if (what === 'open') {
    const site = await serve(Number(given.port ?? 58601));
    console.log(site.url);
  } else {
    const { out = `${what}-${which || 'all'}${'dark' in given ? '-dark' : ''}${given.look ? `-${given.look}` : ''}.png`, width, height, scale, ...q } = given;
    await take([{ what, which, ...q, out, width: Number(width ?? 1170), height: Number(height ?? 1100), scale: Number(scale ?? 1) }]);
  }
}
