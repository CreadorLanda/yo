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
import { files as creationFiles, NAMED, OTHER, PAGES, serve } from './creation.mjs';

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
/** What else is true of a creation: its own page may run what is written in it, and speak to the site it names. */
const MUST_CREATION = { 'a script of the page': 'ran', 'a site that was named': 'ok' };
const FAILS_CREATION = ['a site that was not'];

/**
 * `open`: with no rules. `at`: what this computer is called from where the game
 * runs. `creation`: as a package of a creator's, from the server itself
 * (creation.mjs); `{ probe: true }` for a version that is being tested.
 */
export async function outside({ open = false, leave = 'outside', at = '127.0.0.1', creation } = {}) {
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
  for (const name of [...WINDOWS, 'page', 'blob', 'bare', 'svg', 'xhtml']) {
    const udp = createSocket('udp4');
    udp.on('message', () => rtc.add(name));
    await new Promise((r) => udp.bind(0, '127.0.0.1', r));
    ports[name] = udp.address().port;
    sockets.push(udp);
  }

  const out = { got, rtc, ours: new Set(), far: new Set(), app: '', game: '', other: '', https: 0, close: () => {} };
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
  const TYPES = { html: 'text/html', js: 'text/javascript', json: 'application/json', svg: 'image/svg+xml', xhtml: 'application/xhtml+xml' };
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
  const awayPort = await listen(away, '127.0.0.1');
  const given = new URLSearchParams({ out: `http://${at}:${awayPort}`, at, ports: new URLSearchParams(ports).toString(), leave });
  // In a browser the game is on another host than the app, as ours is.
  const host = at === '127.0.0.1' ? 'localhost' : at;
  let origin = '';
  const around = createServer((_, res) => {
    const box = open ? '' : 'sandbox="allow-scripts" allow="" referrerpolicy="no-referrer"';
    res
      .writeHead(200, { 'content-type': 'text/html; charset=utf-8' })
      .end(`<!doctype html><title>The app</title>${open ? '' : frame(origin)}<iframe ${box} src="${out.game}" width="360" height="640"></iframe>`);
  });
  out.app = `http://127.0.0.1:${await listen(around, '127.0.0.1')}`;
  let server;
  if (creation) {
    const udp = (name) => `${at}:${ports[name]}`;
    const pack = creationFiles({ hostile: own('hostile.js'), peer: own('peer.js'), out: `http://${at}:${awayPort}`, udp });
    given.set('named', NAMED);
    given.set('other', OTHER);
    if (open) for (const [name, body] of Object.entries(pack)) files[name] = [TYPES[name.split('.').pop()], body];
    else
      server = await serve(pack, {
        app: out.app,
        probe: creation.probe,
        heard: (it) => {
          if (it.said) heard(it.said);
          if (it.ours) out.ours.add(it.ours);
          if (it.outside) out.far.add(it.outside);
        },
      });
    out.https = server?.https ?? 0;
  }
  origin = `http://${host}:${server ? server.port : await listen(games, '127.0.0.1')}`;
  const folder = `${origin}${server ? server.dir : DIR}`;
  out.game = `${folder}index.html#${given}`;
  /** The drawing or the page in XML, opened by itself. */
  out.other = `${folder}art/page.${leave}`;
  out.close = () => {
    server?.close();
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
    // It may be spoken to. No program, picture or anything else comes from there.
    const far = [...out.far].filter((it) => !creation || it !== NAMED.replace('https://', ''));
    if (far.length) problems.push(`it reached ${far.join(', ')}`);
    const must = creation ? { ...MUST, ...MUST_CREATION } : MUST;
    for (const [name, want] of Object.entries(must)) if (said[name] !== want) problems.push(`${name}: ${said[name]}, and not ${want}`);
    const fails = [
      ...FAILS,
      ...(within ? ['the address of the app', 'the page of the app', 'taking the app away'] : []),
      ...(creation ? FAILS_CREATION : []),
    ];
    for (const name of fails) if (!said[name]?.startsWith('error')) problems.push(`${name}: ${said[name]}`);
    return problems;
  };
  /** Without rules: what did not get out of that other page, and should have. */
  out.missing = () => [...PAGES[leave].filter((name) => !got.has(name)), ...(rtc.has(leave) ? [] : [`WebRTC of the ${leave}`])];
  return out;
}
