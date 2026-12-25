/**
 * Serves a folder of a game as the server of Zwo does, closed (server/internal/modules/webgames/closed), and beside it a
 * page that plays the part of the app (app.ts), with as many phones as asked for.
 *
 *   const at = await bench({ files: { 'index.html': '…', 'game.js': '…' }, phones: 2 });
 *   await page.go(at.app);         // the phones, inside the app
 *   await page.go(at.game);        // the page of the game by itself, as it is in a web view
 *   await page.go(at.plain);       // the same files with no rules and no app, as on the computer of whoever makes it
 */
import { build } from 'esbuild';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import path from 'node:path';
import { frame, guarded, headers } from '../../../../games/tools/closed.mjs';

const here = import.meta.dirname;
const TYPES = {
  html: 'text/html; charset=utf-8',
  js: 'text/javascript; charset=utf-8',
  css: 'text/css; charset=utf-8',
  json: 'application/json; charset=utf-8',
  wasm: 'application/wasm',
  webp: 'image/webp',
  png: 'image/png',
};
const DIR = '/g/ao.exemplo.jogo/0123456789abcdef-1/';

/** Every file of a folder, by its path in it. */
export function folder(dir, under = '') {
  const files = {};
  for (const name of readdirSync(path.join(dir, under))) {
    const at = path.join(under, name);
    if (statSync(path.join(dir, at)).isDirectory()) Object.assign(files, folder(dir, at));
    else files[at.split(path.sep).join('/')] = readFileSync(path.join(dir, at));
  }
  return files;
}

export const HELLO = {
  theme: { dark: false, main: '#5B3DF5' },
  insets: [48, 0, 0, 0],
  name: 'Nzinga',
  lang: 'pt',
  calm: false,
  letters: 1,
  caps: ['player', 'share', 'invite', 'score', 'scores', 'join', 'leave'],
  store: {},
};
const NAMES = ['Nzinga', 'Kiluanji', 'Yara', 'Bento', 'Lweji', 'Zola', 'Cátia', 'Dito', 'Wanda', 'Mário'];

const listen = (server, port = 0) => new Promise((r) => server.listen(port, '127.0.0.1', () => r(server.address().port)));

/**
 * `phones`: how many, or a list of what each one is: `{ width, height, watch, hello }`. `hello` is for all of them.
 * `net`: the network between them, in ms. `gz`: hands out the compressed copy, as the server does.
 */
export async function bench({
  files,
  phones = 1,
  hello = {},
  net = {},
  seats = 8,
  scale = 1,
  entry = 'index.html',
  port = 0,
} = {}) {
  const list = typeof phones === 'number' ? Array.from({ length: phones }, () => ({})) : phones;
  const { outputFiles } = await build({
    entryPoints: [path.join(here, 'app.ts')],
    bundle: true,
    write: false,
    format: 'iife',
    target: 'chrome83',
    logLevel: 'error',
  });
  const script = outputFiles[0].text;
  let appAt = '';
  const asked = [];
  const answer = (rules) => (req, res) => {
    const url = new URL(req.url, 'http://x');
    const dir = rules ? DIR : '/';
    const name = url.pathname.startsWith(dir) ? decodeURIComponent(url.pathname.slice(dir.length)) || entry : '';
    if (url.pathname === '/favicon.ico') return res.writeHead(204).end();
    asked.push(url.pathname);
    if (!files[name]) return res.writeHead(404).end();
    const type = TYPES[name.split('.').pop()] ?? 'application/octet-stream';
    const body = files[name];
    if (!rules) return res.writeHead(200, { 'content-type': type, 'cache-control': 'no-store' }).end(body);
    const page = name.endsWith('.html') ? guarded(body.toString()) : body;
    res.writeHead(200, { 'content-type': type, ...headers(req.headers.host + DIR, [appAt]) }).end(page);
  };
  const games = createServer(answer(true));
  const plain = createServer(answer(false));
  const [gamesPort, plainPort] = [await listen(games), await listen(plain)];
  // On another host than the app, as ours is.
  const origin = `http://localhost:${gamesPort}`;
  const game = `${origin}${DIR}${entry}`;
  const given = {
    src: game,
    seats,
    scale,
    net: { delay: 40, jitter: 15, loss: 0, ...net },
    phones: list.map(({ hello: own, ...it }, i) => ({
      width: 360,
      height: 640,
      ...it,
      hello: { ...HELLO, name: NAMES[i % NAMES.length], ...hello, ...own },
    })),
  };
  const page =
    `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>The app</title>${frame(origin)}<style>body{margin:0;display:flex;gap:12px;flex-wrap:wrap;background:#7b7b86}</style><body>` +
    `<script type="application/json" id="given">${JSON.stringify(given).replace(/</g, '\\u003c')}</script><script src="app.js"></script>`;
  const app = createServer((req, res) => {
    if (req.url === '/app.js') res.writeHead(200, { 'content-type': TYPES.js }).end(script);
    else if (req.url === '/') res.writeHead(200, { 'content-type': TYPES.html }).end(page);
    else res.writeHead(req.url === '/favicon.ico' ? 204 : 404).end();
  });
  appAt = `http://127.0.0.1:${await listen(app, port)}`;
  return {
    app: `${appAt}/`,
    game,
    plain: `http://127.0.0.1:${plainPort}/`,
    asked,
    close() {
      for (const s of [games, plain, app]) {
        s.closeAllConnections();
        s.close();
      }
    },
  };
}
