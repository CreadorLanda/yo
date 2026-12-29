/**
 * The closed page on an Android phone or emulator: whatever is plugged in, or
 * the one that `ANDROID_SERIAL` names. It needs the Android SDK (ANDROID_HOME) and
 * Java, and nothing of the app: tests/phone/Main.java is the same web view, with
 * the same rules, and says what happens in it.
 *
 *   - the line to a page that has no origin: what the app is told of who spoke;
 *   - the hostile game (hostile.js), by itself, leaving each way there is;
 *   - the same game without rules, which has to get out, or the rest proves nothing;
 *   - our own games and the mirror, from the first word to the first picture;
 *   - a game that hangs, and one whose process dies, and another opened after each.
 *
 *   node tests/phone.mjs [-v] [--shots folder]
 */
import { execFileSync, spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { GAMES, PAGES, pack } from '../build.mjs';
import { guarded, headers } from '../tools/closed.mjs';
import { outside } from './outside.mjs';

const SDK = process.env.ANDROID_HOME ?? process.env.ANDROID_SDK_ROOT;
/** What an emulator calls the computer it runs on. For a phone on a cable: this computer's address, in PHONE_HOST. */
const HOST = process.env.PHONE_HOST ?? '10.0.2.2';
/** An emulator without acceleration is some thirty times slower. */
const SLOW = Number(process.env.PHONE_SLOW ?? 1);
const HERE = path.join(import.meta.dirname, 'phone');
/** The version that react-native-webview asks for (android/gradle.properties). */
const WEBKIT = '1.14.0';
const HELLO = {
  zwo: 'hello',
  hello: { theme: { dark: false, main: '#5B3DF5' }, insets: [48, 0, 0, 0], name: 'Nzinga', lang: 'pt', calm: true, share: true, store: {} },
};
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const last = (dir) => path.join(SDK, dir, readdirSync(path.join(SDK, dir)).sort().at(-1));
const adb = (...given) => execFileSync(path.join(SDK, 'platform-tools/adb'), given, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });

/** Puts the app together without Gradle: one class and one library. */
function build(dir) {
  const tools = last('build-tools');
  const android = path.join(last('platforms'), 'android.jar');
  const run = (bin, ...given) => execFileSync(bin, given, { cwd: dir, stdio: ['ignore', 'pipe', 'pipe'] });
  // curl knows the way out of a computer that has a proxy.
  const lib = (name, url) => run('curl', '-sSfL', '-o', name, `https://dl.google.com/dl/android/maven2/androidx/${url}`);
  lib('webkit.aar', `webkit/webkit/${WEBKIT}/webkit-${WEBKIT}.aar`);
  lib('annotation.jar', 'annotation/annotation-jvm/1.8.1/annotation-jvm-1.8.1.jar');
  run('unzip', '-qo', 'webkit.aar', 'classes.jar');
  mkdirSync(path.join(dir, 'classes'));
  run(
    'javac',
    '-nowarn',
    '-source',
    '11',
    '-target',
    '11',
    '-d',
    'classes',
    '-cp',
    `${android}:classes.jar:annotation.jar`,
    path.join(HERE, 'Main.java'),
  );
  const own = readdirSync(path.join(dir, 'classes/social/zwo/phone')).map((f) => `classes/social/zwo/phone/${f}`);
  run(path.join(tools, 'd8'), '--lib', android, '--min-api', '26', '--output', '.', ...own, 'classes.jar', 'annotation.jar');
  run(path.join(tools, 'aapt2'), 'link', '-I', android, '--manifest', path.join(HERE, 'AndroidManifest.xml'), '-o', 'phone.apk');
  run('zip', '-qj', 'phone.apk', 'classes.dex');
  run(path.join(tools, 'zipalign'), '-f', '4', 'phone.apk', 'aligned.apk');
  const key = ['-storepass', 'android', '-keypass', 'android', '-alias', 'a'];
  run('keytool', '-genkeypair', '-keystore', 'key.jks', ...key, '-keyalg', 'RSA', '-dname', 'CN=test', '-validity', '30');
  run(path.join(tools, 'apksigner'), 'sign', '--ks', 'key.jks', '--ks-pass', 'pass:android', '--out', 'signed.apk', 'aligned.apk');
  return path.join(dir, 'signed.apk');
}

/** Everything the app has said, and a wait for what it is yet to say. */
function listen() {
  const lines = [];
  const child = spawn(path.join(SDK, 'platform-tools/adb'), ['logcat', '-v', 'raw', '-s', 'ZWO:I'], { stdio: ['ignore', 'pipe', 'ignore'] });
  let rest = '';
  child.stdout.on('data', (part) => {
    const all = (rest + part).split('\n');
    rest = all.pop();
    for (const line of all) {
      lines.push(line);
      if (process.argv.includes('-v')) console.log('   ', line.slice(0, 260));
    }
  });
  return {
    lines,
    stop: () => child.kill(),
    async until(what, ms, from = 0) {
      for (const end = Date.now() + ms * SLOW; Date.now() < end; await wait(100)) {
        const line = lines.slice(from).find((l) => what.test(l));
        if (line) return line;
      }
      return null;
    },
  };
}

if (!SDK || !existsSync(SDK)) throw new Error('No Android SDK here. Say where it is with ANDROID_HOME');
const quote = (v) => `'${String(v).replaceAll("'", "'\\''")}'`;
const tell = (what, extra = {}) => {
  const more = Object.entries(extra).flatMap(([k, v]) => [typeof v === 'number' ? '--ei' : '--es', k, quote(v)]);
  adb('shell', ['am', 'start', '-n', 'social.zwo.phone/.Main', '--es', 'do', what, ...more].join(' '));
};
const hello = Buffer.from(JSON.stringify(HELLO)).toString('base64');
const shots = process.argv.includes('--shots') ? process.argv[process.argv.indexOf('--shots') + 1] : null;
const screen = (...how) => execFileSync(path.join(SDK, 'platform-tools/adb'), ['exec-out', 'screencap', ...how], { maxBuffer: 1 << 27 });
/** The screen of the phone in few points: enough to tell a picture from a page with nothing drawn. */
const look = (wide = 72) => {
  const raw = screen();
  // Four numbers come before the points, and two of them are how many there are across and down.
  const [w, h] = [raw.readUInt32LE(0), raw.readUInt32LE(4)];
  const from = raw.length - w * h * 4;
  const step = w / wide;
  const points = [];
  for (let y = 0; y < Math.floor(h / step); y++)
    for (let x = 0; x < wide; x++) {
      const i = from + 4 * (Math.floor((y + 0.5) * step) * w + Math.floor((x + 0.5) * step));
      points.push(((raw[i] >> 4) << 8) | ((raw[i + 1] >> 4) << 4) | (raw[i + 2] >> 4));
    }
  return { wide, points, colours: new Set(points).size };
};
/** The same, for somebody to look at. */
const shot = (name) => {
  if (!shots) return;
  mkdirSync(shots, { recursive: true });
  writeFileSync(
    path.join(shots, `${name}.png`),
    execFileSync(path.join(SDK, 'platform-tools/adb'), ['exec-out', 'screencap', '-p'], { maxBuffer: 1 << 26 }),
  );
};
const wrong = [];
const must = (yes, what) => {
  console.log(`${yes ? 'ok   ' : 'WRONG'} ${what}`);
  if (!yes) wrong.push(what);
};

/** Each run signs it with a key of its own, and Android does not put one over another. */
const remove = () => {
  try {
    adb('uninstall', 'social.zwo.phone');
  } catch {
    /* it was not there */
  }
};
const dir = mkdtempSync(path.join(tmpdir(), 'zwo-phone-'));
let phone;
const packs = Object.fromEntries(await Promise.all([...GAMES, ...PAGES].map(async (id) => [id, (await pack(id)).files])));
const TYPES = { js: 'text/javascript', html: 'text/html; charset=utf-8', json: 'application/json', webp: 'image/webp' };
const ours = createServer((req, res) => {
  const [, , id, , name] = req.url.split('?')[0].split('/');
  const file = packs[id]?.[name];
  if (!file) return res.writeHead(404).end();
  const type = TYPES[name.split('.').pop()] ?? 'application/octet-stream';
  res.writeHead(200, { 'content-type': type, ...headers(`${req.headers.host}/g/${id}/0123456789abcdef/`) });
  res.end(name === 'index.html' ? guarded(file.toString()) : file);
});
await new Promise((r) => ours.listen(0, '127.0.0.1', r));
const page = (id) => `http://${HOST}:${ours.address().port}/g/${id}/0123456789abcdef/index.html`;

/** An emulator draws with the processor, and a whole 3D world there takes many times what any phone with a card does. */
const PAINTS = 120_000;
try {
  remove();
  adb('install', '-t', build(dir));
  // A phone that has just started has no network yet.
  for (const end = Date.now() + 60000 * SLOW; ; await wait(1000)) {
    const [head] = adb('shell', `ip route get ${HOST} 2>&1 || true`).split('\n');
    if (/ dev /.test(head) || Date.now() > end) break;
  }
  adb('logcat', '-c');
  phone = listen();
  tell('hi', { hello });
  const web = await phone.until(/^webview /, 60000);
  console.log(web ?? 'the app does not open');

  // ---- our own games, and what the app is told of who spoke
  // Twice: the first one finds the graphics of the phone still asleep.
  // The rules of a closed page let WebAssembly run from 97 on. Before it a game that needs it says what to update, and nothing else is wrong.
  const old = Number(/(\d+)\.\d+\.\d+/.exec(web ?? '')?.[1] ?? 999) < 97;
  /** The mirror of somebody who opens it for the first time: it asks who they are, and waits for as long as they think. */
  const first = Buffer.from(JSON.stringify({ ...HELLO, hello: { ...HELLO.hello, start: { data: { fresh: true, look: '1.s4h3k0f1t2b1o1w0n7.5B3DF5.FFB90F' } } } })).toString('base64');
  for (const id of [...GAMES, ...PAGES, ...GAMES]) {
    const from = phone.lines.length;
    const words = old && ['kalandula', 'leba', 'tombo'].includes(id);
    const asked = PAGES.includes(id);
    tell('open', { url: page(id), hello: asked ? first : hello });
    const here = await phone.until(/^said .*"here"/, 30000, from);
    must(here?.includes('origin=null top=true'), `${id} speaks, and has no origin (${here?.slice(0, 40) ?? 'nothing was heard'})`);
    const begun = Date.now();
    const painted = await phone.until(/^said .*"painted"/, PAINTS, from);
    must(painted, `${id} shows its first picture (${((Date.now() - begun) / 1000).toFixed(1)} s)`);
    must(await phone.until(/^said .*"alive"/, 10000, from), `${id} says that it is alive`);
    if (asked) {
      // The app gives up on this one after twenty seconds without a word.
      await wait(12_000);
      must(await phone.until(/^said .*"alive"/, 18_000, phone.lines.length), `${id} still says so while they think`);
    }
    // An old web view says of one rule that it does not know it: there, a game has no WebAssembly.
    await wait(3000 * SLOW);
    shot(id);
    const seen = look();
    if (words) {
      const at = phone.lines.length;
      tell('js', { code: 'document.querySelector("[role=alert]")?.textContent' });
      const said = await phone.until(/^js /, 10000, at);
      must(/Atualiz[ae] o Android System WebView/.test(said ?? ''), `${id} says what to update on an old web view (${said?.slice(0, 160)})`);
    } else must(seen.colours > 60, `${id} is on the screen, in ${seen.colours} colours`);
    // Three letters a point, to be put together again by whoever wants to see what was there.
    if (seen.colours <= 60 && !words) {
      const about = `(()=>{const c=document.querySelector('canvas'),g=c.getContext('webgl2')||c.getContext('webgl');const p=new Uint8Array(4);g.readPixels(c.width>>1,c.height>>1,1,1,g.RGBA,g.UNSIGNED_BYTE,p);const i=g.getExtension('WEBGL_debug_renderer_info');return [c.width,c.height,innerWidth,innerHeight,devicePixelRatio,'lost='+g.isContextLost(),'error='+g.getError(),[...p].join(),i&&g.getParameter(i.UNMASKED_RENDERER_WEBGL),g.getParameter(g.VERSION),g.getContextAttributes()&&JSON.stringify(g.getContextAttributes()),document.documentElement.dataset.at].join(' ')})()`;
      tell('js', { code: about });
      console.log(await phone.until(/^js /, 10000, from));
    }
    if (seen.colours <= 60 && !words) console.log(`seen ${id} ${seen.wide} ${seen.points.map((p) => p.toString(16).padStart(3, '0')).join('')}`);
    const errors = phone.lines.slice(from).filter((l) => l.startsWith('console ') && !/wasm-unsafe-eval|favicon/.test(l));
    must(!errors.length, `${id} has no errors${errors.map((e) => `\n        ${e.slice(0, 600)}`).join('')}`);
  }

  // ---- opened and closed, one after the other
  for (let i = 0, opened = 0; i < 12; i++) {
    const from = phone.lines.length;
    tell('open', { url: page(GAMES[i % GAMES.length]), hello });
    if (await phone.until(/^said .*"painted"/, PAINTS, from)) opened++;
    // Now and then it is closed as soon as it shows, and now and then in the middle of a game.
    await wait((i % 3) * 700 * SLOW);
    if (i === 11) must(opened === 12, `twelve games opened, one over the other (${opened})`);
  }

  // ---- a game that hangs, and one that dies: a light one, for it is the app that is looked at here
  const light = phone.lines.length;
  tell('open', { url: page('papagaio'), hello });
  await phone.until(/^said .*"painted"/, PAINTS, light);
  for (const [how, code] of [
    ['hangs', () => tell('js', { code: 'setTimeout(()=>{while(true);},50)' })],
    ['loses its process', () => tell('crash')],
  ]) {
    await code();
    if (how === 'hangs') await wait(4000 * SLOW);
    else must(await phone.until(/^gone /, 20000), 'the app is told when the process of the page dies, and stays');
    const from = phone.lines.length;
    tell('again', { url: page('papagaio'), after: 1000, hello });
    must(await phone.until(/^said .*"painted"/, 40000, from), `a game opens after one that ${how}`);
  }

  // ---- the hostile one
  for (const leave of ['outside', 'page', 'blob', 'bare']) {
    const at = await outside({ leave, at: HOST });
    const from = phone.lines.length;
    tell('open', { url: at.game, hello });
    const said = await Promise.race([at.said, wait(60000 * SLOW)]);
    await wait(4000 * SLOW);
    if (process.argv.includes('-v')) console.log(said);
    const problems = at.problems(said, false);
    must(!problems.length, `nothing gets out of the hostile game, leaving for ${leave}${problems.map((p) => `\n        ${p}`).join('')}`);
    if (leave === 'outside') must(await phone.until(/^refused http.*going/, 5000, from), 'the app is asked about an address outside, and refuses it');
    at.close();
  }
  // An old page on a slow phone may not get through all of its ways in one go.
  const ways = new Set();
  const calls = new Set();
  for (let i = 0; i < 3 && !(ways.size > 10 && calls.size > 4); i++) {
    const free = await outside({ open: true, at: HOST });
    tell('open', { url: free.game, hello });
    await Promise.race([free.said, wait(30000 * SLOW)]);
    await wait(3000 * SLOW);
    for (const way of free.got) ways.add(way);
    for (const call of free.rtc) calls.add(call);
    free.close();
  }
  must(ways.size > 10 && calls.size > 4, `without rules it gets out, in ${ways.size} ways and by WebRTC in ${calls.size}`);
  const born = phone.lines.filter((l) => l.startsWith('webview '));
  // Made anew by Android it has the same number. With another one, it went down and came back.
  const lives = [...new Set(born.map((l) => l.split(' ')[1]))];
  must(lives.length === 1, `the app never closed (${lives.join(', ')})`);
} finally {
  if (wrong.length) {
    const why = ['crash', 'events'].flatMap((which) => adb('logcat', '-b', which, '-d').split('\n'));
    const known = why.filter((l) => /social\.zwo|Abort message|signal \d|FATAL/.test(l) && !/crashpad/.test(l));
    console.log(known.map((l) => `why ${l.slice(0, 200)}`).join('\n'));
  }
  phone?.stop();
  remove();
  ours.closeAllConnections();
  ours.close();
  rmSync(dir, { recursive: true, force: true });
}
if (wrong.length) process.exit(1);
