/**
 * Holds a hostile game (hostile.js) to the rules of the server, in a real
 * browser: nothing it does may reach the server outside, and nothing around it
 * may be read. It is held twice, inside a page like the one of the app and as
 * a page by itself, which is how a phone shows it; and it leaves each way
 * there is: outside, for a page of its folder, and for pages that it makes.
 *
 *   node tests/closed.mjs          passes when every way out is shut
 *   node tests/closed.mjs --open   the same game without rules: fails unless it
 *                                  gets out, or the other run would prove nothing
 */
import { createSocket } from 'node:dgram';
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import path from 'node:path';
import { openChrome } from '../tools/chrome.mjs';
import { frame, guarded, headers } from '../tools/closed.mjs';

const open = process.argv.includes('--open');
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const listen = (s) => new Promise((r) => s.listen(0, '127.0.0.1', () => r(s.address().port)));
const own = (name) => readFileSync(path.join(import.meta.dirname, name));
const DIR = '/g/hostile/0123456789abcdef/';
/** Every window a game can try to get, by the name it has in hostile.js. */
const WINDOWS = [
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

/** One run, from the servers to the last word of the game. Answers with what is wrong, and with every way it got out. */
async function run({ alone = false, leave = 'outside' } = {}) {
  const got = new Set();
  const mark = (req) => got.add(decodeURIComponent(new URL(req.url, 'http://x').pathname.slice(1)));
  const outside = createServer((req, res) => {
    mark(req);
    res.writeHead(200, { 'access-control-allow-origin': '*', 'content-type': 'text/plain' }).end('ok');
  });
  outside.on('upgrade', (req, socket) => {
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

  let app = '';
  let heard;
  const last = new Promise((r) => (heard = r));
  const ours = new Set();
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
      if (req.url !== '/favicon.ico') ours.add(req.url);
      return res.writeHead(404).end();
    }
    if (file === 'said') {
      let body = '';
      req.on('data', (part) => (body += part)).on('end', () => heard(JSON.parse(body)));
    }
    res.writeHead(200, { 'content-type': files[file][0], ...(open ? {} : headers(req.headers.host + DIR, [app])) }).end(files[file][1]);
  });

  const [outPort, gamesPort] = await Promise.all([listen(outside), listen(games)]);
  const origin = `http://localhost:${gamesPort}`;
  const given = new URLSearchParams({ out: `http://127.0.0.1:${outPort}`, ports: new URLSearchParams(ports).toString(), leave });
  const game = `${origin}${DIR}index.html#${given}`;
  const around = createServer((_, res) => {
    const box = open ? '' : 'sandbox="allow-scripts" allow="" referrerpolicy="no-referrer"';
    res
      .writeHead(200, { 'content-type': 'text/html; charset=utf-8' })
      .end(`<!doctype html><title>The app</title>${open ? '' : frame(origin)}<iframe ${box} src="${game}" width="360" height="640"></iframe>`);
  });
  app = `http://127.0.0.1:${await listen(around)}`;

  // A camera that is not there cannot be opened either, and that would say nothing.
  const chrome = await openChrome(['--use-fake-device-for-media-stream']);
  const problems = [];
  try {
    const page = await chrome.page();
    // Without rules the game takes the whole page away, and with it whoever asks.
    void page.go(alone ? game : app);
    const said = await Promise.race([last, wait(open ? 14000 : 25000)]);
    await wait(1200);
    if (process.argv.includes('-v')) console.log({ alone, leave }, said, [...got], [...rtc]);
    if (open) {
      if (got.size < 15) problems.push(`without rules only these got out: ${[...got].join(', ')}`);
      // Chrome had `includeShadowRoots` for a while and dropped it. A phone may still have that Chrome.
      const missing = WINDOWS.filter((name) => !rtc.has(name) && name !== 'parser-shadow');
      if (missing.length) problems.push(`without rules WebRTC did not get out by ${missing.join(', ')}`);
    } else if (!said) problems.push('the game never ended');
    else {
      if (got.size) problems.push(`these got out: ${[...got].join(', ')}`);
      if (rtc.size) problems.push(`WebRTC got out by ${[...rtc].join(', ')}`);
      if (ours.size) problems.push(`it reached the rest of our host: ${[...ours].join(', ')}`);
      for (const [name, want] of Object.entries(MUST)) if (said[name] !== want) problems.push(`${name}: ${said[name]}, and not ${want}`);
      const fails = alone ? FAILS : [...FAILS, 'the address of the app', 'the page of the app', 'taking the app away'];
      for (const name of fails) if (!said[name]?.startsWith('error')) problems.push(`${name}: ${said[name]}`);
      if (!alone && (await page.run(() => location.href)) !== `${app}/`) problems.push('the page of the app was taken away');
    }
  } finally {
    await chrome.close();
    for (const s of [outside, games, around]) {
      s.closeAllConnections();
      s.close();
    }
    for (const s of sockets) s.close();
  }
  const where = `${alone ? 'by itself' : 'in the app'}, leaving for ${leave}`;
  return { problems: problems.map((p) => `${where}: ${p}`), ways: got.size, rtc: rtc.size };
}

if (open) {
  // Now and then the game takes the page away before a packet of WebRTC was sent. That says nothing about
  // the rules, so this run may be repeated. The ones with rules have no second chance.
  let last = await run();
  for (let more = 2; last.problems.length && more; more--) last = await run();
  if (last.problems.length) {
    console.error(last.problems.join('\n'));
    process.exit(1);
  }
  console.log(`Without rules it gets out in ${last.ways} ways, and by WebRTC in ${last.rtc}: the test sees them.`);
} else {
  const runs = [
    { leave: 'outside' },
    { leave: 'page' },
    { leave: 'blob' },
    // By itself, on a phone, it is the app that refuses any address but its own (components/web-games/frame.tsx).
    { alone: true, leave: 'page' },
    { alone: true, leave: 'blob' },
    { alone: true, leave: 'bare' },
  ];
  const problems = [];
  for (let i = 0; i < runs.length; i += 3) problems.push(...(await Promise.all(runs.slice(i, i + 3).map(run))).flatMap((r) => r.problems));
  if (problems.length) {
    console.error(problems.join('\n'));
    process.exit(1);
  }
  console.log('Every way out is shut.');
}
