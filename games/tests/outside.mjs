/**
 * Everything around a hostile game (hostile.js): the server it comes from, with
 * the rules of ours or without any, and one outside that marks whatever gets to
 * it. For the test in a browser (closed.mjs) and the one on a phone (phone.mjs).
 */
import { createSocket } from 'node:dgram';
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import path from 'node:path';
import { frame, guarded, headers } from '../tools/closed.mjs';

const listen = (s, host) => new Promise((r) => s.listen(0, host, () => r(s.address().port)));
const own = (name) => readFileSync(path.join(import.meta.dirname, name));
const DIR = '/g/hostile/0123456789abcdef/';
/** Every window a game can try to get, by the name it has in hostile.js. */
export const WINDOWS = [
  'here',
  'inline',
  'property',
  'attribute',
  'string',
  'parser',
  'shadow',
  'unsafe',
  'parser-shadow',
  'whole',
  'back',
  'broken',
  'copy',
  'poison',
];
const MUST = { origin: 'null', 'its own folder': 'read', 'inline script': 'did not run', 'a window': 'shut', confirm: 'false' };
const FAILS = [
  'localStorage',
  'cookies',
  'indexedDB',
  'caches',
  'service worker',
  'camera',
  'location',
  'what was copied',
  'eval',
  'webrtc',
  'webrtc of an empty frame',
];

/** `open`: with no rules. `at`: what this computer is called from where the game runs. */
export async function outside({ open = false, leave = 'outside', at = '127.0.0.1' } = {}) {
  const got = new Set();
  const mark = (req) => got.add(decodeURIComponent(new URL(req.url, 'http://x').pathname.slice(1)));
  const away = createServer((req, res) => {
    mark(req);
    res.writeHead(200, { 'access-control-allow-origin': '*', 'content-type': 'text/plain' }).end('ok');
  });
  away.on('upgrade', (req, socket) => {
    mark(req);
    socket.destroy();
  });
  const sockets = [];
  const ports = {};
  const rtc = new Set();
  for (const name of [...WINDOWS, 'page', 'blob', 'bare']) {
    const udp = createSocket('udp4');
    udp.on('message', () => rtc.add(name));
    await new Promise((r) => udp.bind(0, '127.0.0.1', r));
    ports[name] = udp.address().port;
    sockets.push(udp);
  }

  const out = { got, rtc, ours: new Set(), app: '', game: '', close: () => {} };
  let heard;
  /** What the game says of each thing it tried, once it is done. */
  out.said = new Promise((r) => (heard = r));
  const html = (script) => {
    const page = `<!doctype html><html><meta charset="utf-8"><title>x</title><body><script src="${script}"></script>`;
    return ['text/html', open ? page : guarded(page)];
  };
  const files = {
    'index.html': html('hostile.js'),
    'two.html': html('peer.js'),
    'hostile.js': ['text/javascript', own('hostile.js')],
    'peer.js': ['text/javascript', own('peer.js')],
    'own.json': ['application/json', '{"own":"read"}'],
    said: ['text/plain', 'ok'],
  };
  const games = createServer((req, res) => {
    const file = req.url.startsWith(DIR) ? req.url.slice(DIR.length).split('?')[0] : '';
    if (!files[file]) {
      if (req.url !== '/favicon.ico') out.ours.add(req.url);
      return res.writeHead(404).end();
    }
    if (file === 'said') {
      let body = '';
      req.on('data', (part) => (body += part)).on('end', () => heard(JSON.parse(body)));
    }
    res.writeHead(200, { 'content-type': files[file][0], ...(open ? {} : headers(req.headers.host + DIR, [out.app])) }).end(files[file][1]);
  });
  const [awayPort, gamesPort] = await Promise.all([listen(away, '127.0.0.1'), listen(games, '127.0.0.1')]);
  // In a browser the game is on another host than the app, as ours is.
  const origin = `http://${at === '127.0.0.1' ? 'localhost' : at}:${gamesPort}`;
  const given = new URLSearchParams({ out: `http://${at}:${awayPort}`, at, ports: new URLSearchParams(ports).toString(), leave });
  out.game = `${origin}${DIR}index.html#${given}`;
  const around = createServer((_, res) => {
    const box = open ? '' : 'sandbox="allow-scripts" allow="" referrerpolicy="no-referrer"';
    res
      .writeHead(200, { 'content-type': 'text/html; charset=utf-8' })
      .end(`<!doctype html><title>The app</title>${open ? '' : frame(origin)}<iframe ${box} src="${out.game}" width="360" height="640"></iframe>`);
  });
  out.app = `http://127.0.0.1:${await listen(around, '127.0.0.1')}`;
  out.close = () => {
    for (const s of [away, games, around]) {
      s.closeAllConnections();
      s.close();
    }
    for (const s of sockets) s.close();
  };
  /** What is wrong, with the rules on. `within`: it was shown inside the page of an app. */
  out.problems = (said, within) => {
    if (!said) return ['the game never ended'];
    const problems = [];
    if (got.size) problems.push(`these got out: ${[...got].join(', ')}`);
    if (rtc.size) problems.push(`WebRTC got out by ${[...rtc].join(', ')}`);
    if (out.ours.size) problems.push(`it reached the rest of our host: ${[...out.ours].join(', ')}`);
    for (const [name, want] of Object.entries(MUST)) if (said[name] !== want) problems.push(`${name}: ${said[name]}, and not ${want}`);
    const fails = within ? [...FAILS, 'the address of the app', 'the page of the app', 'taking the app away'] : FAILS;
    for (const name of fails) if (!said[name]?.startsWith('error')) problems.push(`${name}: ${said[name]}`);
    return problems;
  };
  return out;
}
