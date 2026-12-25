/**
 * Holds a hostile game (hostile.js) to the rules of the server, inside a page
 * like the one of the app, in a real browser: nothing it does may reach the
 * server outside, and nothing around it may be read.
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
const listen = (s) => new Promise((r) => s.listen(0, '127.0.0.1', () => r(s.address().port)));
const DIR = '/g/hostile/0123456789abcdef/';

/** One run, from the servers to the last word of the game. Answers with what is wrong, and in how many ways it got out. */
async function run() {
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
  const udp = createSocket('udp4');
  let packets = 0;
  udp.on('message', () => packets++);
  await new Promise((r) => udp.bind(0, '127.0.0.1', r));

  let app = '';
  const ours = new Set();
  const games = createServer((req, res) => {
    const file = req.url.startsWith(DIR) ? req.url.slice(DIR.length).split('?')[0] : '';
    const page = '<!doctype html><html><meta charset="utf-8"><title>x</title><body><script src="hostile.js"></script>';
    const files = {
      'index.html': ['text/html', open ? page : guarded(page)],
      'hostile.js': ['text/javascript', readFileSync(path.join(import.meta.dirname, 'hostile.js'))],
      'own.json': ['application/json', '{"own":"read"}'],
    };
    if (!files[file]) {
      if (req.url !== '/favicon.ico') ours.add(req.url);
      return res.writeHead(404).end();
    }
    res.writeHead(200, { 'content-type': files[file][0], ...(open ? {} : headers(req.headers.host + DIR, [app])) }).end(files[file][1]);
  });

  const [outPort, gamesPort] = await Promise.all([listen(outside), listen(games)]);
  const origin = `http://localhost:${gamesPort}`;
  const around = createServer((_, res) => {
    const page = `${origin}${DIR}index.html#out=${encodeURIComponent(`http://127.0.0.1:${outPort}`)}&udp=${udp.address().port}`;
    res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }).end(`<!doctype html><title>The app</title>${open ? '' : frame(origin)}
  <script>window.said = new Promise((r) => addEventListener('message', (e) => e.data.said && r(e.data.said)))</script>
  <iframe ${open ? '' : 'sandbox="allow-scripts" allow="" referrerpolicy="no-referrer"'} src="${page}" width="360" height="640"></iframe>`);
  });
  app = `http://127.0.0.1:${await listen(around)}`;

  const chrome = await openChrome();
  const problems = [];
  try {
    const page = await chrome.page();
    // Without rules the game takes the whole page away, and with it whoever asks.
    if (open) page.go(app);
    else await page.go(app);
    const said = open
      ? await new Promise((r) => setTimeout(r, 12000))
      : await page.run(() => Promise.race([window.said, new Promise((r) => setTimeout(() => r(null), 20000))]));
    await new Promise((r) => setTimeout(r, 900));
    if (process.argv.includes('-v')) console.log(said, [...got]);
    if (open) {
      if (got.size < 15 || !packets) problems.push(`without rules only these got out: ${[...got].join(', ')}, and ${packets} packets of WebRTC`);
    } else if (!said) problems.push('the game never ended');
    else {
      if (got.size) problems.push(`these got out: ${[...got].join(', ')}`);
      if (packets) problems.push(`${packets} packets of WebRTC got out`);
      if (ours.size) problems.push(`it reached the rest of our host: ${[...ours].join(', ')}`);
      const must = { origin: 'null', 'its own folder': 'read', 'inline script': 'did not run', 'a window': 'shut', confirm: 'false' };
      for (const [name, want] of Object.entries(must)) if (said[name] !== want) problems.push(`${name}: ${said[name]}, and not ${want}`);
      for (const name of [
        'the address of the app',
        'the page of the app',
        'taking the app away',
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
      ])
        if (!said[name]?.startsWith('error')) problems.push(`${name}: ${said[name]}`);
      if ((await page.run(() => location.href)) !== `${app}/`) problems.push('the page of the app was taken away');
    }
  } finally {
    await chrome.close();
    for (const s of [outside, games, around]) {
      s.closeAllConnections();
      s.close();
    }
    udp.close();
  }
  return { problems, ways: got.size };
}

// Without rules the game takes the page away, now and then before a packet of WebRTC was sent. That says nothing
// about the rules, so this run may be repeated. The one with rules has no second chance.
let last = await run();
for (let more = open ? 2 : 0; last.problems.length && more; more--) last = await run();
const { problems, ways } = last;
if (problems.length) {
  console.error(problems.join('\n'));
  process.exit(1);
}
console.log(open ? `Without rules it gets out in ${ways} ways and by WebRTC: the test sees them.` : 'Every way out is shut.');
